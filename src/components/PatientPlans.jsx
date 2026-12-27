import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { listPlans } from '../api/patientPlans';
import { generationErrorMessage, isGenerationRateLimited, planStatusLabel, planStatusTone } from '../pages/patientPlans';
import { formatDateTime } from '../utils/date';
import { usePatientData } from '../hooks/usePatientData';
import SectionCard from './SectionCard';
import DataTable from './DataTable';
import Badge from './Badge';
import Button from './Button';

const NOTICE = 'flex min-w-0 flex-col items-start gap-3 rounded-xl px-3.5 py-2.5 text-body-sm sm:flex-row sm:items-center sm:justify-between';

// El plan vigente (DA-61).
function CurrentPlan({ plan, onOpen }) {
  return (
    <section
      aria-label="Plan vigente"
      className="flex min-w-0 flex-col items-start gap-3 rounded-xl border border-mint-100 bg-mint-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-mint-700 uppercase">Plan vigente</p>
        <p className="mt-0.5 text-ink">
          Versión {plan.version} · aprobado el {formatDateTime(plan.approvedAt)}
        </p>
      </div>
      <Button onClick={() => onOpen(plan.id)}>Ver plan vigente</Button>
    </section>
  );
}

// Pestaña Planes de la ficha (T39): listado de planes del paciente y generación
// de una propuesta con IA. Desde T63 el listado muestra la versión, el estado,
// el plan del que salió cada uno y la fecha de aprobación. El vigente (el último
// aprobado) va primero, con la generación como acción secundaria (T104), y lleva
// su marca en la tabla; si no hay ninguno, se avisa. El orden de la tabla, de la
// versión más nueva a la más antigua, lo da el backend. `generation` viene de
// usePlanGeneration en la ficha, así sobrevive a los cambios de pestaña (RNF-02).
// Tras generar no se navega solo a la propuesta: se ofrece el enlace.
function PatientPlans({ patientId, generation }) {
  const navigate = useNavigate();
  const { data: plans, error, reload } = usePatientData(patientId, listPlans);
  const isGenerating = generation.status === 'generating';
  const generatedPlanId = generation.plan?.id;
  const generationError = generation.error;
  const currentPlan = plans?.find((plan) => plan.current);

  // Un plan nuevo entra al listado. Tras un error también se recarga: si el
  // cliente cortó por timeout, el backend pudo haberlo guardado igual.
  useEffect(() => {
    if (generatedPlanId || generationError) reload();
  }, [generatedPlanId, generationError, reload]);

  const openPlan = (planId) => navigate(`/pacientes/${patientId}/planes/${planId}`);

  const columns = [
    { key: 'version', header: 'Versión', cell: (plan) => `v${plan.version}` },
    {
      key: 'status',
      header: 'Estado',
      cell: (plan) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge tone={planStatusTone(plan.status)}>{planStatusLabel(plan.status)}</Badge>
          {plan.current && <Badge tone="mint">Vigente</Badge>}
        </span>
      ),
    },
    { key: 'origin', header: 'Origen', cell: (plan) => (plan.previousPlan ? `De v${plan.previousPlan.version}` : 'Generado con IA') },
    { key: 'createdAt', header: 'Creado', cell: (plan) => formatDateTime(plan.createdAt) },
    { key: 'approvedAt', header: 'Aprobado', cell: (plan) => (plan.approvedAt ? formatDateTime(plan.approvedAt) : '—') },
    {
      key: 'actions',
      header: 'Acciones',
      hideHeader: true,
      cell: (plan) => (
        <Button variant="secondary" onClick={() => openPlan(plan.id)}>
          Ver
        </Button>
      ),
    },
  ];

  return (
    <SectionCard title="Planes">
      <div className="flex flex-col gap-5">
        {currentPlan && <CurrentPlan plan={currentPlan} onOpen={openPlan} />}

        {/* Recién con el listado (o su error): antes no se sabe si hay un vigente, y
            el botón cambiaría de lugar justo al ir a tocarlo. */}
        {(plans || error) && (
          <div>
            <Button variant={currentPlan ? 'secondary' : 'primary'} onClick={generation.generate} disabled={isGenerating}>
              {isGenerating ? 'Generando propuesta...' : 'Generar propuesta'}
            </Button>
          </div>
        )}

        {isGenerating && (
          <p className="text-body-sm text-muted" role="status">
            Generando propuesta. Podés seguir usando la ficha.
          </p>
        )}

        {generation.status === 'error' && (
          <div className={`${NOTICE} bg-danger-bg`}>
            <p className="min-w-0 break-words text-danger" role="alert">
              {generationErrorMessage(generationError)}
            </p>
            {!isGenerationRateLimited(generationError) && (
              <Button variant="secondary" onClick={generation.generate}>
                Reintentar
              </Button>
            )}
          </div>
        )}

        {generation.status === 'done' && (
          <div className={`${NOTICE} bg-mint-50`}>
            <p className="min-w-0 break-words text-mint-700" role="status">
              Propuesta generada.
            </p>
            <Button variant="secondary" onClick={() => navigate(`/pacientes/${patientId}/planes/${generatedPlanId}`)}>
              Ver propuesta
            </Button>
          </div>
        )}

        {error && (
          <p className="text-body-sm text-danger" role="alert">
            {error}
          </p>
        )}

        {!plans && !error && <p className="text-sm text-muted">Cargando planes...</p>}

        {plans?.length === 0 && <p className="text-sm text-muted">Sin planes registrados</p>}

        {plans?.length > 0 && !currentPlan && (
          <p className="rounded-xl border border-line px-4 py-3 text-body-sm text-muted">
            Sin plan vigente: todavía no hay ningún plan aprobado.
          </p>
        )}

        {plans?.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-line">
            <DataTable columns={columns} rows={plans} rowKey={(plan) => plan.id} />
          </div>
        )}
      </div>
    </SectionCard>
  );
}

export default PatientPlans;
