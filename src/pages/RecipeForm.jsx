import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { createRecipe, getRecipe, updateRecipe } from '../api/recipes';
import { EMPTY_RECIPE_FORM, formToPayload, recipeToDraft, recipeToForm } from './recipeFormMapping';
import { useFormErrors } from '../hooks/useFormErrors';
import { useUnsavedChanges } from '../hooks/useUnsavedChanges';
import SectionCard from '../components/SectionCard';
import FormError from '../components/FormError';
import RecipeFields from '../components/RecipeFields';
import BackButton from '../components/BackButton';
import Button from '../components/Button';
import iconCheck from '../assets/icons/icon-check.svg';

const LIST_PATH = '/catalogos/recetas';
const COMMON_READ_ONLY_MESSAGE = 'Las recetas comunes son de solo lectura.';

// Alta y edición de una receta del nutricionista (T21; RF-27). La edición
// reemplaza la receta entera, y es también donde se da de baja (lógica) o se
// reactiva. Con ?base=<id>, el alta arranca como copia de otra receta, común o
// propia (T30): se guarda como una receta propia nueva. Una común no se edita:
// si se llega a su edición por URL, no hay formulario.
function RecipeForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEditMode = Boolean(id);
  const baseId = isEditMode ? null : searchParams.get('base');
  const navigate = useNavigate();

  // Volver o cancelar lleva a la receta de la que se partió (la que se edita o
  // la que se duplica); un alta en blanco vuelve al listado.
  const sourceId = isEditMode ? id : baseId;
  const backPath = sourceId ? `${LIST_PATH}/${sourceId}` : LIST_PATH;

  const [form, setForm] = useState(EMPTY_RECIPE_FORM);
  const [saved, setSaved] = useState(EMPTY_RECIPE_FORM);
  const [baseName, setBaseName] = useState('');
  const [isLoading, setIsLoading] = useState(isEditMode || Boolean(baseId));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const { fieldErrors, formError, reset, clearField, showError } = useFormErrors();
  const hasChanges = !loadError && JSON.stringify(formToPayload(form, { isEditMode })) !== JSON.stringify(formToPayload(saved, { isEditMode }));
  const { unsavedDialog, allowLeave } = useUnsavedChanges(hasChanges);

  useEffect(() => {
    if (!sourceId) return undefined;

    let cancelled = false;

    getRecipe(sourceId)
      .then((recipe) => {
        if (cancelled) return;
        if (isEditMode && !recipe.own) {
          setLoadError(COMMON_READ_ONLY_MESSAGE);
          return;
        }
        const loaded = isEditMode ? recipeToForm(recipe) : recipeToDraft(recipe);
        setForm(loaded);
        setSaved(loaded);
        if (!isEditMode) setBaseName(recipe.name);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sourceId, isEditMode]);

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
    reset();
    setIsSubmitting(true);

    try {
      const payload = formToPayload(form, { isEditMode });
      const recipe = await (isEditMode ? updateRecipe(id, payload) : createRecipe(payload));
      allowLeave();
      navigate(`${LIST_PATH}/${recipe.id}`, { replace: true });
    } catch (err) {
      showError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-muted">Cargando receta...</p>;
  }

  // Sin la receta no hay sobre qué editar: no se muestra el form, para no
  // pisarla con un objeto vacío.
  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl">
        <p className="mb-4 text-sm text-danger" role="alert">
          {loadError}
        </p>
        <Button variant="secondary" onClick={() => navigate(LIST_PATH)}>
          Volver
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <BackButton onClick={() => navigate(backPath)}>Volver</BackButton>

      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-ink">{isEditMode ? 'Editar receta' : 'Nueva receta'}</h1>
          <p className="mt-2 text-sm text-muted">
            La receta queda en tu catálogo privado.
          </p>
          {baseName && (
            <p className="mt-2 text-sm text-ink">
              Copia de «{baseName}». La receta original no cambia.
            </p>
          )}
        </div>
        <span className="text-note whitespace-nowrap text-muted">* Campo obligatorio</span>
      </div>

      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <RecipeFields
          form={form}
          fieldErrors={fieldErrors}
          onFieldChange={updateField}
          onIngredientsChange={updateIngredients}
        />

        {isEditMode && (
          <SectionCard title="Disponibilidad">
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={form.availableInCatalog}
                onChange={(event) => updateField('availableInCatalog', event.target.checked)}
              />
              <span>
                Disponible en el catálogo
                <span className="mt-1 block text-body-sm text-muted">
                  Al desmarcarla, deja de ofrecerse sin borrarse. Podés reactivarla.
                </span>
              </span>
            </label>
          </SectionCard>
        )}

        <FormError message={formError} />

        <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => navigate(backPath)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {!isSubmitting && <img src={iconCheck} alt="" />}
            {isSubmitting ? 'Guardando...' : 'Guardar receta'}
          </Button>
        </div>
      </form>

      {unsavedDialog}
    </div>
  );
}

export default RecipeForm;
