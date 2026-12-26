import { mealTypeLabel } from '../utils/recipeLabels';
import { itemDisplay, mealPlaceId, optionDescription, optionPlaceId } from '../pages/patientPlans';
import Badge from './Badge';
import FindingList from './FindingList';
import SectionCard from './SectionCard';

// Un ítem con sus hallazgos al lado (bloqueantes y advertencias). Un ítem no
// reconocido queda destacado: bloquea hasta reemplazarlo (DA-30).
function OptionItem({ item, findings }) {
  const { text, kind } = itemDisplay(item);
  const unrecognized = item.type === 'unrecognized';
  return (
    <li
      className={`flex min-w-0 flex-col gap-1 py-1 ${unrecognized ? 'border-l-4 border-danger bg-danger-bg px-3' : ''}`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="min-w-0 break-words text-sm font-medium text-ink">{text}</span>
        {kind && <Badge tone={unrecognized ? 'danger' : 'neutral'}>{kind}</Badge>}
      </div>
      <FindingList findings={findings} />
    </li>
  );
}

// Una comida del borrador en modo lectura (T39), con los hallazgos de la
// última versión guardada junto a cada ítem, opción o comida.
function PlanMealView({ meal, findings }) {
  return (
    <SectionCard compact id={mealPlaceId(meal.mealType)} title={mealTypeLabel(meal.mealType)} subtitle={meal.instructions}>
      <div className="flex flex-col gap-3">
        <FindingList findings={findings.byMeal.get(meal.id)} />
        {meal.options.length === 0 && <p className="text-sm text-muted">Sin opciones</p>}
        {meal.options.length > 0 && (
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
            {meal.options.map((option) => {
              const description = optionDescription(option);
              return (
                <article
                  key={option.id}
                  id={optionPlaceId(option.id)}
                  className="flex min-w-0 scroll-mt-16 flex-col gap-1 focus:outline-2 focus:outline-offset-4 focus:outline-primary"
                >
                  <div className="min-w-0 break-words">
                    <h3 className="text-sm font-semibold text-ink">Opción {option.order}</h3>
                    {description && <p className="text-body-sm whitespace-pre-line text-muted">{description}</p>}
                  </div>
                  {option.items.length === 0 ? (
                    <p className="text-sm text-muted">Sin ítems</p>
                  ) : (
                    <ul>
                      {option.items.map((item) => (
                        <OptionItem key={item.id} item={item} findings={findings.byItem.get(item.id)} />
                      ))}
                    </ul>
                  )}
                  <FindingList findings={findings.byOption.get(option.id)} />
                </article>
              );
            })}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

export default PlanMealView;
