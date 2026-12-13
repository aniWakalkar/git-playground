import { useState } from 'react';
import { REBASE_ACTIONS } from '../../engine/index.js';
import { Button } from '../shared/Button.jsx';
import { Select, TextField } from '../shared/fields.jsx';
import { Modal } from '../shared/Modal.jsx';

const ACTION_STYLES = {
  pick: 'border-l-accent',
  reword: 'border-l-warning',
  squash: 'border-l-violet',
  fixup: 'border-l-violet',
  drop: 'border-l-danger opacity-60',
};

const EXPLANATIONS = {
  pick: 'keep',
  reword: 'keep, edit message',
  squash: 'melt into commit above, join messages',
  fixup: 'melt into commit above, keep its message',
  drop: 'delete',
};

/** The editor of "git rebase -i". Answers with [{ id, action, message }]. */
export function RebaseDialog({ target, base, commits, onClose }) {
  const [items, setItems] = useState(() =>
    commits.map((commit) => ({ ...commit, action: 'pick', original: commit.message })),
  );

  const update = (index, changes) =>
    setItems(items.map((item, i) => (i === index ? { ...item, ...changes } : item)));

  const swap = (index, other) => {
    const next = [...items];
    [next[index], next[other]] = [next[other], next[index]];
    setItems(next);
  };

  return (
    <Modal
      title={
        <>
          <code className="text-[13px] text-accent">git rebase -i {target}</code>
          <span className="text-[12px] font-normal text-muted">
            onto {base} · oldest commit on top
          </span>
        </>
      }
      cancelLabel="Abort"
      submitLabel="Start rebase"
      onCancel={() => onClose()}
      onSubmit={() => onClose(items.map(({ id, action, message }) => ({ id, action, message })))}
    >
      <ul className="grid gap-1.5 px-4 py-2.5">
        {items.map((item, index) => {
          const canEdit = item.action === 'reword';
          return (
            <li
              key={item.id}
              className={`grid grid-cols-[92px_54px_minmax(0,1fr)_30px_30px] items-center gap-1.5 rounded-[9px] border border-l-4 border-line px-[7px] py-[5px] ${ACTION_STYLES[item.action]}`}
            >
              <Select
                aria-label={`Action for ${item.id}`}
                options={REBASE_ACTIONS}
                value={item.action}
                onChange={(event) => update(index, { action: event.target.value })}
              />
              <b className="font-mono text-[12px]">{item.id}</b>
              <TextField
                aria-label={`Message of ${item.id}`}
                disabled={!canEdit}
                value={canEdit ? item.message : item.original}
                onChange={(event) => update(index, { message: event.target.value })}
              />
              <Button
                className="px-0!"
                aria-label={`Move ${item.id} up`}
                disabled={index === 0}
                onClick={() => swap(index, index - 1)}
              >
                ↑
              </Button>
              <Button
                className="px-0!"
                aria-label={`Move ${item.id} down`}
                disabled={index === items.length - 1}
                onClick={() => swap(index, index + 1)}
              >
                ↓
              </Button>
            </li>
          );
        })}
      </ul>
      <p className="border-b border-line px-4 pb-2.5 text-[11.5px] text-muted">
        {REBASE_ACTIONS.map((action, index) => (
          <span key={action}>
            {index > 0 && ' · '}
            <b>{action}</b> {EXPLANATIONS[action]}
          </span>
        ))}
      </p>
    </Modal>
  );
}
