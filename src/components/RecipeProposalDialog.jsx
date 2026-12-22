import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addGeneratedRecipe, generateRecipe } from '../api/patientPlans';
import { useFormErrors } from '../hooks/useFormErrors';
import { generationErrorMessage, isGenerationRateLimited } from '../pages/patientPlans';
import { formToPayload, recipeToForm } from '../pages/recipeFormMapping';
import { mealTypeLabel } from '../utils/recipeLabels';
import Button from './Button';
import FindingList from './FindingList';
import FormError from './FormError';
import RecipeFields from './RecipeFields';
import iconCheck from '../assets/icons/icon-check.svg';

// FindingList necesita un id por hallazgo, y los de una receta sin guardar no lo tienen.
function withIds(findings) {
  return findings.map((finding, index) => ({ ...finding, id: index }));
}

// Receta propuesta por la IA para una comida del borrador (T69; RF-39, DA-70). Pide la
// propuesta al abrirse, y el profesional la revisa y la edita antes de incorporarla.
// Cerrar el diálogo la descarta: la receta se crea recién al incorporarla, y entonces
// llama a `onAdded(recipe)`.
//
// Va en un portal porque se abre desde dentro del <form> del plan, como CreateFoodDialog:
// el submit corta la propagación para no guardar el plan.
function RecipeProposalDialog({ patientId, planId, mealType, onAdded, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  // Con StrictMode el efecto corre dos veces: guardar la request evita pagar dos
  // generaciones.
  const request = useRef(null);
  const [attempt, setAttempt] = useState(0);

  const [generationId, setGenerationId] = useState(null);
  const [form, setForm] = useState(null);
  const [findings, setFindings] = useState([]);
  const [generationError, setGenerationError] = useState(null);
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fieldErrors, formError, reset, clearField, showError } = useFormErrors();

  useEffect(() => {
    let cancelled = false;

    request.current ??= generateRecipe(patientId, planId, mealType);
    request.current
      .then((proposal) => {
        if (cancelled) return;
        setGenerationId(proposal.generationId);
        setForm(recipeToForm(proposal.recipe));
        setFindings(withIds(proposal.findings));
      })
      .catch((err) => {
        if (!cancelled) setGenerationError(err);
      });

    return () => {
      cancelled = true;
    };
  }, [patientId, planId, mealType, attempt]);

  function retry() {
    request.current = null;
    setGenerationError(null);
    setAttempt((current) => current + 1);
  }

  // Igual que CreateFoodDialog: dialog provee Escape, foco contenido y fondo inerte; al
  // cerrar, el foco vuelve al botón que lo abrió.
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

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    clearField(field);
  }

  function updateIngredients(change) {
    setForm((current) => ({ ...current, ingredients: change(current.ingredients) }));
    clearField('ingredients');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    event.stopPropagation();
    reset();
    setIsSubmitting(true);

    try {
      onAdded(await addGeneratedRecipe(patientId, planId, { ...formToPayload(form), generationId, saveToCatalog }));
    } catch (err) {
      // Un bloqueo trae los hallazgos de la receta editada: reemplazan a los de la propuesta.
      if (err.details?.findings) setFindings(withIds(err.details.findings));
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
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-0 text-ink shadow-card backdrop:bg-ink/40"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold text-ink">
            Receta propuesta con IA
          </h2>
          <p className="mt-1 text-body-sm text-muted">{mealTypeLabel(mealType)}</p>
        </div>

        {!form && !generationError && (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted" role="status">
              Generando la receta. Puede tardar unos segundos.
            </p>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
          </div>
        )}

        {generationError && (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-danger" role="alert">
              {generationErrorMessage(generationError, 'recipe')}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
              {!isGenerationRateLimited(generationError) && <Button onClick={retry}>Reintentar</Button>}
            </div>
          </div>
        )}

        {form && (
          <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <p className="rounded-xl bg-warning-bg px-3.5 py-2.5 text-body-sm text-warning" role="note">
              Propuesta generada con IA. Revisá los ingredientes, las cantidades y la preparación antes de incorporarla.
            </p>
            <FindingList findings={findings} />

            <RecipeFields
              form={form}
              fieldErrors={fieldErrors}
              onFieldChange={updateField}
              onIngredientsChange={updateIngredients}
            />

            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={saveToCatalog}
                onChange={(event) => setSaveToCatalog(event.target.checked)}
              />
              <span>
                Guardar también en mi catálogo
                <span className="mt-1 block text-body-sm text-muted">
                  Sin marcar, se usa solo en este plan. Después podés activarla desde Recetas, entre las no disponibles.
                </span>
              </span>
            </label>

            <FormError message={formError} />

            <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
                Descartar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {!isSubmitting && <img src={iconCheck} alt="" />}
                {isSubmitting ? 'Guardando...' : 'Incorporar al plan'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

export default RecipeProposalDialog;
