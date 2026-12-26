import { findingCounts, findingPlaces, groupFindings, severityBadge } from '../pages/patientPlans';
import { goToPlace } from '../utils/goToPlace';
import Badge from './Badge';
import FindingList from './FindingList';
import SectionCard from './SectionCard';

const LINK_BUTTON = 'text-left text-body-sm font-medium text-primary hover:underline';

const COUNT_LABELS = { blocking: ['bloqueante', 'bloqueantes'], warning: ['advertencia', 'advertencias'] };

function countLabel(severity, count) {
  const [one, many] = COUNT_LABELS[severity] ?? [severity, severity];
  return `${count} ${count === 1 ? one : many}`;
}

// Resumen de hallazgos del plan (T39): cuántos hay y en qué comida u opción está
// cada uno, con un enlace que lleva ahí (T100). El mensaje se lee en su lugar,
// junto al ítem, la opción o la comida; acá van completos solo los que no
// apuntan a ninguno. `shownMeals` son las comidas a la vista: las del plan
// guardado o, en edición, las del formulario.
function PlanFindings({ plan, shownMeals, approved, hasChanges }) {
  const { blocking } = findingCounts(plan.findings);
  const places = findingPlaces(plan.findings, plan.meals, shownMeals);

  return (
    <SectionCard
      compact
      title="Hallazgos"
      subtitle={approved ? 'Al momento de la aprobación.' : 'Sobre la última versión guardada.'}
    >
      <div className="flex flex-col gap-2.5">
        {places.map(({ severity, count, places: severityPlaces }) => (
          <div key={severity} className="flex min-w-0 flex-col items-start gap-1.5 sm:flex-row sm:gap-3">
            <span className="shrink-0">
              <Badge tone={count > 0 ? severityBadge(severity).tone : 'neutral'}>{countLabel(severity, count)}</Badge>
            </span>
            {severityPlaces.length > 0 && (
              <ul aria-label={`${severityBadge(severity).label}: dónde está`} className="flex min-w-0 flex-wrap gap-x-4 gap-y-1.5">
                {severityPlaces.map(({ key, label, targetId, count: placeCount }) => {
                  const text = placeCount > 1 ? `${label} (${placeCount})` : label;
                  return (
                    <li key={key} className="min-w-0 text-body-sm text-ink">
                      {targetId ? (
                        <button type="button" className={LINK_BUTTON} onClick={() => goToPlace(targetId)}>
                          {text}
                        </button>
                      ) : (
                        text
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
        {blocking > 0 && !approved && (
          <p className="text-body-sm text-muted">Para resolver un bloqueo, corregí la propuesta y guardá los cambios.</p>
        )}
        {hasChanges && (
          <p className="rounded-xl bg-notice-bg px-3.5 py-2.5 text-body-sm text-notice">
            Hay cambios sin guardar: los hallazgos corresponden a la última versión guardada.
          </p>
        )}
        <FindingList findings={groupFindings(plan.findings).general} />
      </div>
    </SectionCard>
  );
}

export default PlanFindings;
