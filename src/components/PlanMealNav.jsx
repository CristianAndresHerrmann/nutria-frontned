import { mealPlaceId } from '../pages/patientPlans';
import { goToPlace } from '../utils/goToPlace';
import { mealTypeLabel } from '../utils/recipeLabels';

// Acceso directo a cada comida del plan (T100): los textos van antes y pueden ser
// largos.
function PlanMealNav({ meals }) {
  if (meals.length === 0) return null;
  return (
    <nav aria-label="Ir a una comida" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">Ir a:</span>
      {meals.map(({ mealType }) => (
        <button
          key={mealType}
          type="button"
          className="rounded-lg border border-line bg-white px-3 py-1.5 font-medium text-primary hover:bg-neutral-soft"
          onClick={() => goToPlace(mealPlaceId(mealType))}
        >
          {mealTypeLabel(mealType)}
        </button>
      ))}
    </nav>
  );
}

export default PlanMealNav;
