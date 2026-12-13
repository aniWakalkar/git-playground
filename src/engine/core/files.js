/** Helpers for the working folder and the staging area. */

export const findFile = (list, name) => list.find((file) => file.name === name);

export const fileNames = (list) => list.map((file) => file.name);

export const changedFiles = (repo) => [...repo.workingFiles, ...repo.stagedFiles];

/** Adds the file, or updates its status when it is already in the list. */
export function putFile(list, name, status) {
  const file = findFile(list, name);
  if (file) file.status = status;
  else list.push({ name, status });
}

/** True when there are changes that a rebase would overwrite. */
export const hasUncommittedChanges = (repo) =>
  repo.stagedFiles.length > 0 || repo.workingFiles.some((file) => file.status === 'M');

/** Files that are changed locally and also by the given commits. */
export function conflictingFiles(repo, commitIds) {
  const incoming = new Set(commitIds.flatMap((id) => repo.commits[id].files));
  const local = [
    ...repo.workingFiles.filter((file) => file.status !== 'U'),
    ...repo.stagedFiles,
  ];
  return [...new Set(fileNames(local))].filter((name) => incoming.has(name));
}

/** Moves staged files back to the working folder. */
export function unstage(repo, files) {
  repo.stagedFiles = repo.stagedFiles.filter((file) => !files.includes(file));
  for (const { name, status } of files) {
    putFile(repo.workingFiles, name, status === 'A' ? 'U' : 'M');
  }
}
