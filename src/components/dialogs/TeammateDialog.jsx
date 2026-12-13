import { useState } from 'react';
import { getTeammateOptions, validateBranchName } from '../../engine/index.js';
import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { Select, TextField } from '../shared/fields.jsx';
import { Modal } from '../shared/Modal.jsx';

/** Asks where the teammate pushes. Answers with a "teammate ..." command. */
export function TeammateDialog({ onClose }) {
  const repo = usePlaygroundStore((state) => state.repo);
  const [options] = useState(() => getTeammateOptions(repo));
  const [isNew, setIsNew] = useState(false);
  const [branch, setBranch] = useState(options.pushTo);
  const [name, setName] = useState('');
  const [from, setFrom] = useState(options.startFrom);

  const newName = name.trim();
  const exists = options.branches.includes(newName);
  const error = exists ? `"${newName}" already exists on the server` : validateBranchName(newName);

  return (
    <Modal
      title="👥 Simulate teammate push"
      width={460}
      submitLabel={isNew ? 'Create and push' : 'Push'}
      isSubmitDisabled={isNew && error !== ''}
      onCancel={() => onClose()}
      onSubmit={() =>
        onClose(isNew ? `teammate -b ${newName} ${from}` : `teammate ${branch ?? ''}`.trim())
      }
    >
      <div className="grid gap-2 border-b border-line px-4 py-3">
        <Choice checked={!isNew} onChange={() => setIsNew(false)}>
          Push a commit to an existing branch
        </Choice>
        <Select
          aria-label="Existing branch"
          options={options.branches}
          value={branch}
          disabled={isNew}
          onChange={(event) => setBranch(event.target.value)}
        />
      </div>

      <div className="grid gap-2 px-4 py-3" onPointerDown={() => setIsNew(true)}>
        <Choice checked={isNew} onChange={() => setIsNew(true)}>
          Create a new branch
        </Choice>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="grid gap-1 text-[12px] text-muted">
            Branch name
            <TextField
              placeholder="feature/payment"
              value={name}
              onChange={(event) => {
                setIsNew(true);
                setName(event.target.value);
              }}
            />
          </label>
          <label className="grid gap-1 text-[12px] text-muted">
            Create from
            <Select
              options={options.branches}
              value={from}
              onChange={(event) => {
                setIsNew(true);
                setFrom(event.target.value);
              }}
            />
          </label>
        </div>
        <p role="alert" className="min-h-[18px] text-[12px] text-danger">
          {isNew && newName ? error : ''}
        </p>
      </div>
    </Modal>
  );
}

function Choice({ children, ...props }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 font-semibold">
      <input type="radio" name="teammate-choice" className="accent-accent" {...props} />
      {children}
    </label>
  );
}
