import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { exportPlan } from '../api/patientPlans';
import { useFormErrors } from '../hooks/useFormErrors';
import { hasRecipes, recipesChangedSinceApproval } from '../pages/patientPlans';
import { downloadFile } from '../utils/download';
import Button from './Button';
import FormError from './FormError';
import FormField, { inputClass } from './FormField';

// Los valores son los del backend. `auto` es la estación de la fecha de
// exportación, que calcula el backend en hora de Argentina (DA-54).
const SEASONS = [
  { value: 'auto', label: 'Según la fecha de hoy' },
  { value: 'autumn', label: 'Otoño' },
  { value: 'winter', label: 'Invierno' },
  { value: 'spring', label: 'Primavera' },
  { value: 'summer', label: 'Verano' },
  { value: 'none', label: 'No incluir' },
];

function CheckboxField({ label, checked, onChange }) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

// Opciones del PDF del plan aprobado (T64, DA-68). El envío al paciente lo hace el
// profesional por su canal (RF-52): acá solo se descarga el archivo.
//
// El plan no copia las recetas, así que el PDF lleva las vigentes: si alguna cambió
// después de aprobar, se avisa para revisarla antes de entregar el plan.
//
// Se monta solo mientras está abierto. Un error queda en el diálogo, que sigue
// abierto para reintentar; al descargar llama a `onExported`.
function ExportPlanDialog({ patientId, plan, onExported, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const withRecipes = hasRecipes(plan);
  const changedRecipes = recipesChangedSinceApproval(plan);
  const [includeRecipes, setIncludeRecipes] = useState(true);
  const [includeNutritionist, setIncludeNutritionist] = useState(true);
  const [season, setSeason] = useState('auto');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fieldErrors, formError, reset, clearField, showError } = useFormErrors();

  // Igual que ApprovePlanDialog: dialog provee Escape, foco contenido y fondo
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
      downloadFile(await exportPlan(patientId, plan.id, { includeRecipes, includeNutritionist, season }));
      onExported();
    } catch (err) {
      showError(err);
      setIsSubmitting(false);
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
            Exportar el plan a PDF
          </h2>
          <p className="mt-1 text-body-sm text-muted">Se descarga un archivo para que se lo envíes al paciente.</p>
        </div>

        <div className="flex flex-col gap-3">
          {withRecipes && (
            <CheckboxField label="Incluir las recetas del plan" checked={includeRecipes} onChange={setIncludeRecipes} />
          )}
          {includeRecipes && changedRecipes.length > 0 && (
            <div className="rounded-xl bg-warning-bg px-3.5 py-2.5 text-body-sm text-warning" role="note">
              <p>
                {changedRecipes.length === 1
                  ? 'Esta receta se modificó después de aprobar el plan. El PDF lleva la versión actual: revisala antes de enviarlo.'
                  : 'Estas recetas se modificaron después de aprobar el plan. El PDF lleva la versión actual: revisalas antes de enviarlo.'}
              </p>
              <ul className="mt-1 list-disc pl-5">
                {changedRecipes.map(({ id, name }) => (
                  <li key={id} className="break-words">
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <CheckboxField label="Incluir tu nombre en la carátula" checked={includeNutritionist} onChange={setIncludeNutritionist} />
        </div>

        <FormField label="Frutas y verduras de estación" error={fieldErrors.season}>
          <select
            className={inputClass}
            value={season}
            aria-invalid={Boolean(fieldErrors.season)}
            onChange={(event) => {
              setSeason(event.target.value);
              clearField('season');
            }}
          >
            {SEASONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>

        <FormError message={formError} />

        <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Generando PDF...' : 'Descargar PDF'}
          </Button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

export default ExportPlanDialog;
