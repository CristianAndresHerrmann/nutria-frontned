import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';

// Pregunta de sí o no, en lugar del confirm del navegador. Se monta solo mientras
// está abierto. Escape cancela.
function ConfirmDialog({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const messageId = useId();

  // Igual que ApprovePlanDialog: dialog provee Escape, foco contenido y fondo
  // inerte; al cerrar, el foco vuelve a donde estaba.
  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    dialog.focus();

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      // El navegador puede cerrarlo sin pasar por onCancel (Escape repetido). El close
      // del propio desmontaje, o del doble montaje de StrictMode, no cuenta.
      onClose={() => {
        if (dialogRef.current && !dialogRef.current.open) onCancel();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-ink shadow-card backdrop:bg-ink/40"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold text-ink">
            {title}
          </h2>
          <p id={messageId} className="mt-1 text-body-sm text-muted">
            {message}
          </p>
        </div>
        <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export default ConfirmDialog;
