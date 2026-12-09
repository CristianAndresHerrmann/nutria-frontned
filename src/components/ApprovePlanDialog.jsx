import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { approvePlan } from '../api/patientPlans';
import { useFormErrors } from '../hooks/useFormErrors';
import FormError from './FormError';
import Button from './Button';

const CONFIRM_FIELD = 'confirmMissingClinicalData';

// Confirmación de la aprobación del plan (T63). Aprobar no se puede deshacer:
// el plan queda inmutable (RF-42). Si el paciente no tiene patologías, alergias,
// intolerancias ni medicación registradas, pide además la confirmación de
// RF-45, que el backend registra con su fecha. Si la ficha no se pudo leer y el
// backend la exige igual (400 en el campo), la casilla aparece con el error.
//
// Se monta solo mientras está abierto. Al aprobar llama a `onApproved(plan)`;
// un error que no es del campo lo resuelve el que lo abrió (`onFailed`), porque
// implica volver a leer el plan.
function ApprovePlanDialog({ patientId, planId, missingClinicalData, onApproved, onFailed, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const confirmId = useId();
  const [confirmed, setConfirmed] = useState(false);
  const [asksConfirmation, setAsksConfirmation] = useState(Boolean(missingClinicalData));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fieldErrors, formError, reset, clearField, showError } = useFormErrors();

  // Igual que CreateFoodDialog: dialog provee Escape, foco contenido y fondo
  // inerte; al cerrar, el foco vuelve al botón que lo abrió.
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

  async function handleSubmit(event) {
    event.preventDefault();
    reset();
    setIsSubmitting(true);

    try {
      const approved = await approvePlan(patientId, planId, { confirmMissingClinicalData: asksConfirmation && confirmed });
      onApproved(approved);
    } catch (err) {
      setIsSubmitting(false);
      if (err.fields?.[CONFIRM_FIELD]) {
        setAsksConfirmation(true);
        showError(err);
      } else onFailed(err);
    }
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault();
        if (!isSubmitting) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-ink shadow-card backdrop:bg-ink/40"
    >
      <form className="flex flex-col gap-5 p-5 sm:p-6" onSubmit={handleSubmit} noValidate>
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold text-ink">
            Aprobar el plan
          </h2>
          <p className="mt-1 text-body-sm text-muted">
            Un plan aprobado no se puede modificar. Para ajustarlo después, vas a poder crear un plan nuevo a partir
            de este.
          </p>
        </div>

        {asksConfirmation && (
          <div className="flex flex-col gap-2 rounded-xl bg-warning-bg px-3.5 py-2.5">
            <p className="text-body-sm text-warning">
              No hay patologías, alergias, intolerancias ni medicación registradas para este paciente.
            </p>
            <label htmlFor={confirmId} className="flex items-start gap-2 text-sm text-ink">
              <input
                id={confirmId}
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={confirmed}
                aria-invalid={Boolean(fieldErrors[CONFIRM_FIELD])}
                onChange={(event) => {
                  setConfirmed(event.target.checked);
                  clearField(CONFIRM_FIELD);
                }}
              />
              Confirmo que el paciente no tiene datos clínicos para registrar.
            </label>
            {fieldErrors[CONFIRM_FIELD] && (
              <p className="text-body-sm text-danger" role="alert">
                {fieldErrors[CONFIRM_FIELD]}
              </p>
            )}
          </div>
        )}

        <FormError message={formError} />

        <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting || (asksConfirmation && !confirmed)}>
            {isSubmitting ? 'Aprobando...' : 'Aprobar plan'}
          </Button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

export default ApprovePlanDialog;
