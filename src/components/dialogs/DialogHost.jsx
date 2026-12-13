import { usePlaygroundStore } from '../../store/usePlaygroundStore.js';
import { RebaseDialog } from './RebaseDialog.jsx';
import { TeammateDialog } from './TeammateDialog.jsx';

/** To add a dialog, list it here and call openDialog({ type }) from the store. */
const DIALOGS = {
  rebase: RebaseDialog,
  teammate: TeammateDialog,
};

export function DialogHost() {
  const dialog = usePlaygroundStore((state) => state.dialog);
  if (!dialog) return null;
  const { type, ...props } = dialog;
  const Dialog = DIALOGS[type];
  return <Dialog {...props} />;
}
