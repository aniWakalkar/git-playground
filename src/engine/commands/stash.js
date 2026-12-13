/** git stash */
import { changedFiles, fileNames, findFile, putFile } from '../core/files.js';
import { headCommit, headDescription, isDetached } from '../core/history.js';
import { getValue, hasFlag, joinWords } from '../core/parser.js';
import { at, fail, flyFile, print, step } from '../core/steps.js';
import { closestWord, danger, plural, success } from '../core/text.js';

const SUBCOMMANDS = ['push', 'save', 'list', 'apply', 'pop', 'drop', 'clear', 'show'];

export function stash(repo, args) {
  const [first = 'push', ...rest] = args.positional;

  // "git stash -- <file>" is a short form of "git stash push <file>".
  const separator = args.words.indexOf('--');
  if (separator >= 0 && !args.words.slice(0, separator).includes(args.positional[0])) {
    return saveStash(repo, args, { paths: args.positional });
  }
  if (!SUBCOMMANDS.includes(first)) return [unknownSubcommand(repo, args, first)];

  if (first === 'push') return saveStash(repo, args, { paths: rest });
  if (first === 'save') return saveStash(repo, args, { message: rest.join(' ') });
  if (first === 'list') return listStashes(repo);
  if (first === 'clear') return clearStashes(repo);
  return useStash(repo, first, rest[0]);
}

function unknownSubcommand(repo, args, word) {
  const isFile = [...repo.trackedFiles, ...fileNames(changedFiles(repo))].includes(word);
  if (isFile) {
    return fail(
      `fatal: subcommand wasn't specified; 'push' can't be assumed due to unexpected token '${word}'`,
      `git stash push ${joinWords(args.words)}`,
    );
  }
  const similar = closestWord(word, SUBCOMMANDS);
  return fail(
    `error: unknown subcommand: '${word}'`,
    similar && ['git stash', similar, ...args.positional.slice(1)].join(' '),
  );
}

function saveStash(repo, args, { paths = [], message }) {
  const includeUntracked = hasFlag(args, '-u', '--include-untracked', '-a', '--all');
  const matches = (file) =>
    !paths.length || paths.includes('.') || paths.includes(file.name);

  const known = [
    ...repo.trackedFiles,
    ...fileNames(repo.stagedFiles),
    ...(includeUntracked ? fileNames(repo.workingFiles) : []),
  ];
  const missing = paths.find((name) => name !== '.' && !known.includes(name));
  if (missing) {
    return [
      fail(
        `error: pathspec ':(,prefix:0)${missing}' did not match any file(s) known to git\nDid you forget to 'git add'?`,
        findFile(repo.workingFiles, missing) && `git add ${missing}`,
      ),
    ];
  }

  const fromStaging = repo.stagedFiles.filter(matches);
  const fromWorking = repo.workingFiles.filter(
    (file) => matches(file) && (file.status !== 'U' || includeUntracked),
  );
  const files = [...fromStaging, ...fromWorking];
  if (!files.length) {
    const hasUntracked = !paths.length && repo.workingFiles.length > 0;
    return [fail('No local changes to save', hasUntracked ? 'git stash -u' : undefined)];
  }

  const base = headCommit(repo);
  const branch = isDetached(repo) ? '(no branch)' : repo.head.branch;
  const text = getValue(args, '-m', '--message') ?? message;
  const label = text
    ? `On ${branch}: ${text}`
    : `WIP on ${branch}: ${base} ${repo.commits[base].message}`;
  const id = ++repo.counters.stash;
  const fly = (zone) => (file) => flyFile({ ...file }, at.file(zone, file.name), at.stash(id));

  return [
    step(
      () => {
        repo.stashes.unshift({
          id,
          message: label,
          base,
          files: files.map(({ name, status }) => ({ name, status: status === 'U' ? 'A' : status })),
        });
        repo.stagedFiles = repo.stagedFiles.filter((file) => !fromStaging.includes(file));
        repo.workingFiles = repo.workingFiles.filter((file) => !fromWorking.includes(file));
      },
      {
        output: `Saved working directory and index state ${label}`,
        flights: () => [...fromStaging.map(fly('staging')), ...fromWorking.map(fly('working'))],
        focus: () => [base],
        pulse: ['stash'],
      },
    ),
  ];
}

function listStashes(repo) {
  const lines = repo.stashes.map((entry, index) => `stash@{${index}}: ${entry.message}`);
  return [
    print(lines.join('\n'), {
      focus: () => repo.stashes.map((entry) => entry.base),
      pulse: ['stash'],
    }),
  ];
}

function clearStashes(repo) {
  return [
    step(
      () => {
        repo.stashes = [];
      },
      { pulse: ['stash'] },
    ),
  ];
}

/** Accepts stash@{1}, {1} and 1. Returns -1 when it is something else. */
function parseStashIndex(text) {
  if (text === undefined) return 0;
  const match = /^(?:stash@)?\{?(\d+)\}?$/.exec(text);
  return match ? Number(match[1]) : -1;
}

/** show, drop, apply and pop work on one stash entry. */
function useStash(repo, action, reference) {
  if (!repo.stashes.length) return [fail('No stash entries found.')];
  const index = parseStashIndex(reference);
  if (index < 0) {
    return [
      fail(`error: '${reference}' is not a stash-like commit`, `git stash ${action} stash@{0}`),
    ];
  }
  const entry = repo.stashes[index];
  if (!entry) return [fail(`error: stash@{${index}} is not a valid reference`, 'git stash list')];

  if (action === 'show') {
    const files = entry.files.map((file) => ` ${file.name} | 2 +-`);
    return [
      print(`${files.join('\n')}\n ${plural(files.length, 'file')} changed`, {
        focus: () => [entry.base],
        pulse: ['stash'],
      }),
    ];
  }

  const dropped = `Dropped refs/stash@{${index}} (${entry.id.toString(16).padStart(4, '0')}a9f2c)`;
  if (action === 'drop') {
    return [
      step(() => repo.stashes.splice(index, 1), { output: dropped, pulse: ['stash'] }),
    ];
  }
  return applyStash(repo, entry, action === 'pop' ? { index, dropped } : null);
}

function applyStash(repo, entry, removal) {
  const conflicts = fileNames(entry.files).filter((name) => findFile(changedFiles(repo), name));
  if (conflicts.length) {
    return [
      fail(
        `error: Your local changes to the following files would be overwritten by merge:\n\t${conflicts.join('\n\t')}\nPlease commit your changes or stash them before you merge.\nAborting`,
      ),
    ];
  }

  // New files come back staged, changed files come back unstaged.
  const newFiles = entry.files.filter((file) => file.status === 'A');
  const modifiedFiles = entry.files.filter((file) => file.status !== 'A');

  const output = [`On ${headDescription(repo)}`];
  if (newFiles.length) {
    output.push(
      'Changes to be committed:',
      ...newFiles.map((file) => success(`\tnew file:   ${file.name}`)),
    );
  }
  if (modifiedFiles.length) {
    output.push(
      'Changes not staged for commit:',
      ...modifiedFiles.map((file) => danger(`\tmodified:   ${file.name}`)),
    );
  }
  if (removal) output.push(removal.dropped);

  const fly = (zone) => (file) => flyFile(file, at.stash(entry.id), at.file(zone, file.name));
  return [
    step(
      () => {
        for (const { name, status } of newFiles) putFile(repo.stagedFiles, name, status);
        for (const { name, status } of modifiedFiles) putFile(repo.workingFiles, name, status);
        if (removal) repo.stashes.splice(removal.index, 1);
      },
      {
        output,
        flights: () => [...newFiles.map(fly('staging')), ...modifiedFiles.map(fly('working'))],
        pulse: ['working', 'stash'],
      },
    ),
  ];
}
