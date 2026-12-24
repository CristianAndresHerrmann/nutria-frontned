import { COOKING_METHODS, MEAL_TYPES } from '../utils/recipeLabels';
import { addIngredient, moveIngredient, toggleMealType } from '../pages/recipeFormMapping';
import FormField, { inputClass, textareaClass } from './FormField';
import RecipeIngredientsFields from './RecipeIngredientsFields';
import SectionCard from './SectionCard';

const FORM_GRID = 'grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3';

// Los campos de una receta (T21), para su formulario y para revisar una propuesta de
// la IA (T69). `form` tiene la forma de recipeFormMapping; `onIngredientsChange` recibe
// una función que transforma la lista de ingredientes.
function RecipeFields({ form, fieldErrors, onFieldChange, onIngredientsChange }) {
  return (
    <>
      <SectionCard title="Receta">
        <div className="flex flex-col gap-5">
          <FormField label="Nombre" required error={fieldErrors.name}>
            <input
              className={inputClass}
              placeholder="Ej. Ensalada de arroz y atún"
              value={form.name}
              onChange={(event) => onFieldChange('name', event.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              required
            />
          </FormField>

          <div className={FORM_GRID}>
            <FormField label="Método de cocción" error={fieldErrors.cookingMethod}>
              <select
                className={inputClass}
                value={form.cookingMethod}
                onChange={(event) => onFieldChange('cookingMethod', event.target.value)}
                aria-invalid={Boolean(fieldErrors.cookingMethod)}
              >
                <option value="">Sin dato</option>
                {COOKING_METHODS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Tiempo (minutos)" error={fieldErrors.timeMinutes}>
              <input
                type="number"
                min="1"
                step="1"
                className={inputClass}
                placeholder="Ej. 25"
                value={form.timeMinutes}
                onChange={(event) => onFieldChange('timeMinutes', event.target.value)}
                aria-invalid={Boolean(fieldErrors.timeMinutes)}
              />
            </FormField>

            <FormField label="Lugar de compra" error={fieldErrors.purchasePlace}>
              <input
                className={inputClass}
                placeholder="Ej. Verdulería"
                value={form.purchasePlace}
                onChange={(event) => onFieldChange('purchasePlace', event.target.value)}
                aria-invalid={Boolean(fieldErrors.purchasePlace)}
              />
            </FormField>
          </div>

          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-ink">
              Tipos de comida <span className="text-primary">*</span>
            </legend>
            <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
              {MEAL_TYPES.map(({ value, label }) => (
                <label key={value} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={form.mealTypes.includes(value)}
                    onChange={(event) => onFieldChange('mealTypes', toggleMealType(form.mealTypes, value, event.target.checked))}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {fieldErrors.mealTypes && <span className="text-note text-danger">{fieldErrors.mealTypes}</span>}
          </fieldset>
        </div>
      </SectionCard>

      <SectionCard
        title={
          <>
            Ingredientes <span className="text-primary">*</span>
          </>
        }
        subtitle="Agregá cada alimento una sola vez. Si se usa en varias etapas, indicalo en la preparación."
      >
        <RecipeIngredientsFields
          rows={form.ingredients}
          error={fieldErrors.ingredients}
          onAdd={(food) => onIngredientsChange((rows) => addIngredient(rows, food))}
          onQuantityChange={(key, quantityDescription) =>
            onIngredientsChange((rows) => rows.map((row) => (row.key === key ? { ...row, quantityDescription } : row)))
          }
          onMove={(key, offset) => onIngredientsChange((rows) => moveIngredient(rows, key, offset))}
          onRemove={(key) => onIngredientsChange((rows) => rows.filter((row) => row.key !== key))}
        />
      </SectionCard>

      <SectionCard title="Preparación">
        <div className="flex flex-col gap-5">
          <FormField label="Preparación" error={fieldErrors.preparation}>
            <textarea
              className={textareaClass}
              value={form.preparation}
              onChange={(event) => onFieldChange('preparation', event.target.value)}
              aria-invalid={Boolean(fieldErrors.preparation)}
            />
          </FormField>

          <FormField label="Nota final" error={fieldErrors.finalNote}>
            <textarea
              className={textareaClass}
              placeholder="Ej. Se conserva en heladera hasta el día siguiente"
              value={form.finalNote}
              onChange={(event) => onFieldChange('finalNote', event.target.value)}
              aria-invalid={Boolean(fieldErrors.finalNote)}
            />
          </FormField>
        </div>
      </SectionCard>
    </>
  );
}

export default RecipeFields;
