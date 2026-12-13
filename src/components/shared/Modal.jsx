import { useEffect, useRef } from 'react';
import { Button } from './Button.jsx';

/** A dialog with a title, a Cancel button and a submit button. */
export function Modal({
  title,
  width = 680,
  cancelLabel = 'Cancel',
  submitLabel,
  isSubmitDisabled = false,
  onSubmit,
  onCancel,
  children,
}) {
  const ref = useRef(null);

  // showModal() keeps the focus inside and makes Escape work.
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      style={{ width: `min(${width}px, calc(100% - 32px))` }}
      className="m-auto max-h-[90vh] overflow-auto rounded-[14px] border border-line bg-card text-ink shadow-2xl backdrop:bg-page/60"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!isSubmitDisabled) onSubmit();
        }}
      >
        <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line px-4 py-3.5 font-bold">
          {title}
        </h2>
        {children}
        <div className="flex justify-end gap-2 px-4 py-3">
          <Button onClick={onCancel}>{cancelLabel}</Button>
          <Button type="submit" variant="primary" disabled={isSubmitDisabled}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
