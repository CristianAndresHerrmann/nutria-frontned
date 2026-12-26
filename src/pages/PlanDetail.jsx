import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getPatient } from '../api/patients';
import { copyPlan, getPlan, updatePlan } from '../api/patientPlans';
import { usePatientData } from '../hooks/usePatientData';
import { useFormErrors } from '../hooks/useFormErrors';
import { formatDateTime } from '../utils/date';
import {
  TEXT_SECTIONS,
  editableRecommendationSections,
  findingCounts,
  groupFindings,
  isApproved,
  isBlockingFindingsError,
  isStalePlanError,
  planStatusLabel,
  planStatusTone,
  planTextSections,
  recommendationSections,
} from './patientPlans';
import { PLAN_TEXT_MAX_LENGTH, formToPayload, planToForm, sameContent, setText } from './planForm';
import SectionCard from '../components/SectionCard';
import ApprovePlanDialog from '../components/ApprovePlanDialog';
import ExportPlanDialog from '../components/ExportPlanDialog';
import MissingClinicalDataWarning from '../components/MissingClinicalDataWarning';
import Badge from '../components/Badge';
import BackButton from '../components/BackButton';
import Button from '../components/Button';
import FindingList from '../components/FindingList';
import FormError from '../components/FormError';
import FormField, { textareaClass } from '../components/FormField';
import PlanMealFields from '../components/PlanMealFields';
import PlanMealView from '../components/PlanMealView';
import RetrievalNotice from '../components/RetrievalNotice';

const TEXT = 'text-sm whitespace-pre-line text-ink';
const UNSAVED_MESSAGE = 'Hay cambios sin guardar. ¿Salir igual?';
const DISCARD_MESSAGE = 'Hay cambios sin guardar. ¿Descartarlos?';

function PlanDetail() {
  const { id, planId } = useParams();
  return <PlanDetailContent key={`${id}/${planId}`} patientId={id} planId={planId} />;
}

// Propuesta de plan (T39), su edición (T40; RF-40, RF-46) y su aprobación (T63).
// Abrir un borrador lo revalida en el backend, así que muestra los hallazgos
// con las condiciones actuales del paciente. Un plan aprobado se muestra en
// lectura, con los hallazgos del momento de la aprobación (RF-42).
function PlanDetailContent({ patientId, planId }) {
  const navigate = useNavigate();
  const loadPlan = useCallback((id) => getPlan(id, planId), [planId]);
  const { data: plan, error } = usePatientData(patientId, loadPlan);
  // La ficha solo aporta el nombre y el aviso RF-45: si falla, la propuesta se
  // muestra igual.
  const { data: patient } = usePatientData(patientId, getPatient);

  const goBack = useCallback(
    () => navigate(`/pacientes/${patientId}?tab=planes`),
    [navigate, patientId],
  );

  if (error && !plan) {
    return (
      <div>
        <BackButton onClick={goBack}>Volver a la ficha</BackButton>
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div>
        <BackButton onClick={goBack}>Volver a la ficha</BackButton>
        <p className="text-sm text-muted">Cargando propuesta...</p>
      </div>
    );
  }

  return (
    <PlanScreen
      initialPlan={plan}
      patient={patient}
      patientId={patientId}
      onBack={goBack}
      onOpenPlan={(id) => navigate(`/pacientes/${patientId}/planes/${id}`)}
    />
  );
}

// La propuesta se abre en lectura: es un borrador a revisar (RNF-10), y se
// edita a pedido con "Editar propuesta". `plan` es la última versión guardada
// (con sus hallazgos) y `form`, el borrador en edición o null mientras se lee.
// Aprobar y crear un plan nuevo a partir de este se ofrecen solo en lectura:
// con cambios sin guardar, los hallazgos no corresponden a lo que se ve.
function PlanScreen({ initialPlan, patient, patientId, onBack, onOpenPlan }) {
  const [plan, setPlan] = useState(initialPlan);
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [approving, setApproving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const blockedReasonId = useId();
  const saved = useMemo(() => planToForm(plan), [plan]);

  const approved = isApproved(plan);
  const editing = form !== null;
  const hasChanges = editing && !sameContent(form, saved);

  // Recargar o cerrar la pestaña con cambios pide confirmación al navegador.
  useEffect(() => {
    if (!hasChanges) return undefined;
    function warn(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasChanges]);

  function handleBack() {
    if (hasChanges && !window.confirm(UNSAVED_MESSAGE)) return;
    onBack();
  }

  function startEditing() {
    setForm(saved);
    setNotice('');
    setActionError('');
  }

  function cancelEditing() {
    if (hasChanges && !window.confirm(DISCARD_MESSAGE)) return;
    setForm(null);
  }

  function handleSaved(updated) {
    setPlan(updated);
    setForm(null);
    setNotice('Cambios guardados.');
    // Se guarda desde el pie del formulario; el aviso, los hallazgos recalculados y
    // "Aprobar" están arriba.
    window.scrollTo({ top: 0 });
  }

  function openApproval() {
    setNotice('');
    setActionError('');
    setApproving(true);
  }

  function handleApproved(updated) {
    setApproving(false);
    setPlan(updated);
    setNotice('Plan aprobado.');
  }

  // Con bloqueos, el backend ya guardó los hallazgos recalculados; en un 409
  // por un plan desactualizado, lo vigente es lo que está en la base. En los
  // dos casos se vuelve a leer el plan para mostrar el motivo.
  async function handleApprovalFailed(err) {
    setApproving(false);
    setActionError(err.message);
    if (!isBlockingFindingsError(err) && !isStalePlanError(err)) return;
    try {
      setPlan(await getPlan(patientId, plan.id));
    } catch {
      // Queda el mensaje del 409; el plan se actualiza al reabrirlo.
    }
  }

  function openExport() {
    setNotice('');
    setActionError('');
    setExporting(true);
  }

  function handleExported() {
    setExporting(false);
    setNotice('PDF descargado.');
  }

  async function handleCopy() {
    setNotice('');
    setActionError('');
    setCopying(true);
    try {
      const copy = await copyPlan(patientId, plan.id);
      onOpenPlan(copy.id);
    } catch (err) {
      setActionError(err.message);
      setCopying(false);
    }
  }

  const findings = groupFindings(plan.findings);
  const counts = findingCounts(plan.findings);
  const blockedReason =
    counts.blocking > 0
      ? `No se puede aprobar: ${counts.blocking === 1 ? 'hay un bloqueo' : `hay ${counts.blocking} bloqueos`}. Corregí la propuesta y guardá los cambios.`
      : '';

  return (
    <div>
      <BackButton onClick={handleBack}>Volver a la ficha</BackButton>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 break-words">
          <h1 className="text-title font-bold text-ink">{approved ? 'Plan alimentario' : 'Propuesta de plan alimentario'}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            {patient && `${patient.firstName} ${patient.lastName} · `}
            <span>Versión {plan.version}</span>
            <Badge tone={planStatusTone(plan.status)}>{planStatusLabel(plan.status)}</Badge>
          </p>
          {approved && <p className="mt-1 text-xs text-muted">Aprobado el {formatDateTime(plan.approvedAt)}</p>}
          {plan.generation && (
            <p className="mt-1 text-xs text-muted">Generada con IA: {formatDateTime(plan.generation.generatedAt)}</p>
          )}
          {plan.previousPlan && (
            <p className="mt-1 text-xs text-muted">
              Creado a partir de la{' '}
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => onOpenPlan(plan.previousPlan.id)}
              >
                versión {plan.previousPlan.version}
              </button>
            </p>
          )}
        </div>
        {!editing && (
          <div className="flex flex-col gap-2 self-start sm:items-end">
            <div className="flex flex-wrap gap-2 sm:justify-end">
              {approved ? (
                // Solo un aprobado se exporta (RF-49) y se copia: un borrador se edita (DA-61).
                <>
                  <Button onClick={openExport}>Exportar PDF</Button>
                  <Button variant="secondary" onClick={handleCopy} disabled={copying}>
                    {copying ? 'Creando plan...' : 'Crear plan nuevo a partir de este'}
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={openApproval} disabled={counts.blocking > 0} aria-describedby={blockedReason ? blockedReasonId : undefined}>
                    Aprobar
                  </Button>
                  <Button variant="secondary" onClick={startEditing}>
                    Editar propuesta
                  </Button>
                </>
              )}
            </div>
            {blockedReason && !approved && (
              <p id={blockedReasonId} className="max-w-md text-body-sm text-danger sm:text-right">
                {blockedReason}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Solo lo que salió de la generación: una copia viene de un plan que la nutricionista ya revisó. */}
      {!approved && !plan.previousPlan && (
        <p className="mb-6 rounded-xl bg-notice-bg px-3.5 py-2.5 text-body-sm text-notice" role="note">
          Borrador generado con IA. Revisalo y validalo antes de usarlo con el paciente.
        </p>
      )}

      <RetrievalNotice status={plan.generation?.retrievalStatus} />

      {patient?.missingClinicalData && <MissingClinicalDataWarning />}

      {notice && (
        <p className="mb-6 rounded-xl bg-mint-50 px-3.5 py-2.5 text-body-sm text-mint-700" role="status">
          {notice}
        </p>
      )}

      {actionError && (
        <p className="mb-6 rounded-xl bg-danger-bg px-3.5 py-2.5 text-body-sm text-danger" role="alert">
          {actionError}
        </p>
      )}

      {approving && (
        <ApprovePlanDialog
          patientId={patientId}
          planId={plan.id}
          missingClinicalData={patient?.missingClinicalData}
          onApproved={handleApproved}
          onFailed={handleApprovalFailed}
          onClose={() => setApproving(false)}
        />
      )}

      {exporting && (
        <ExportPlanDialog patientId={patientId} plan={plan} onExported={handleExported} onClose={() => setExporting(false)} />
      )}

      <div className="flex flex-col gap-5">
        <SectionCard
          title="Hallazgos"
          subtitle={approved ? 'Al momento de la aprobación.' : 'Sobre la última versión guardada.'}
        >
          <div className="flex flex-col gap-3">
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
              <Badge tone={counts.blocking > 0 ? 'danger' : 'neutral'}>
                {counts.blocking} {counts.blocking === 1 ? 'bloqueante' : 'bloqueantes'}
              </Badge>
              <Badge tone={counts.warning > 0 ? 'warning' : 'neutral'}>
                {counts.warning} {counts.warning === 1 ? 'advertencia' : 'advertencias'}
              </Badge>
            </p>
            {counts.blocking > 0 && !approved && (
              <p className="text-body-sm text-muted">
                Para resolver un bloqueo, corregí la propuesta y guardá los cambios.
              </p>
            )}
            {hasChanges && (
              <p className="rounded-xl bg-notice-bg px-3.5 py-2.5 text-body-sm text-notice">
                Hay cambios sin guardar: los hallazgos corresponden a la última versión guardada.
              </p>
            )}
            <FindingList findings={findings.general} />
          </div>
        </SectionCard>

        {editing ? (
          <PlanEditor
            plan={plan}
            form={form}
            findings={findings}
            hasChanges={hasChanges}
            patientId={patientId}
            onChange={setForm}
            onSaved={handleSaved}
            onCancel={cancelEditing}
          />
        ) : (
          <PlanView plan={plan} findings={findings} />
        )}
      </div>
    </div>
  );
}

// El borrador en lectura (T39).
function PlanView({ plan, findings }) {
  const recommendations = recommendationSections(plan);
  return (
    <>
      {planTextSections(plan).map((section) => (
        <SectionCard key={section.name} title={section.label}>
          <p className={TEXT}>{section.text || 'Sin dato'}</p>
        </SectionCard>
      ))}

      <SectionCard title="Recomendaciones">
        {recommendations.length === 0 ? (
          <p className="text-sm text-muted">Sin recomendaciones</p>
        ) : (
          <div className="flex flex-col gap-4">
            {recommendations.map((section) => (
              <div key={section.name} className="flex min-w-0 flex-col gap-1">
                <h3 className="text-xs text-muted">{section.label}</h3>
                <p className={TEXT}>{section.text}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {plan.meals.map((meal) => (
        <PlanMealView key={meal.id} meal={meal} findings={findings} />
      ))}
    </>
  );
}

// El borrador en edición (T40). Un bloqueo solo se levanta al guardar la
// corrección: el backend revalida y responde los hallazgos nuevos.
function PlanEditor({ plan, form, findings, hasChanges, patientId, onChange, onSaved, onCancel }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fieldErrors, formError, reset, clearField, showError } = useFormErrors();

  function updateText(name, value) {
    onChange((current) => setText(current, name, value));
    clearField(name);
  }

  // Los errores de ítems y opciones llegan todos en `meals`.
  function updateMeals(change) {
    onChange(change);
    clearField('meals');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    reset();
    setIsSubmitting(true);

    try {
      // Los ids cambian en cada guardado: la vista se arma de nuevo con la
      // respuesta para ubicar los hallazgos nuevos.
      onSaved(await updatePlan(patientId, plan.id, formToPayload(form)));
    } catch (err) {
      showError(err);
      setIsSubmitting(false);
    }
  }

  function textField({ name, label }) {
    return (
      <FormField key={name} label={label} error={fieldErrors[name]}>
        <textarea
          className={textareaClass}
          value={form.texts[name]}
          maxLength={PLAN_TEXT_MAX_LENGTH}
          onChange={(event) => updateText(name, event.target.value)}
          aria-invalid={Boolean(fieldErrors[name])}
        />
      </FormField>
    );
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
      <SectionCard title="Textos de la propuesta">
        <div className="flex flex-col gap-5">{TEXT_SECTIONS.map(textField)}</div>
      </SectionCard>

      <SectionCard title="Recomendaciones">
        <div className="flex flex-col gap-5">{editableRecommendationSections(plan).map(textField)}</div>
      </SectionCard>

      {fieldErrors.citationIds && (
        <p className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-body-sm text-danger" role="alert">
          {fieldErrors.citationIds}
        </p>
      )}

      {fieldErrors.meals && (
        <p className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-body-sm text-danger" role="alert">
          {fieldErrors.meals}
        </p>
      )}

      {form.meals.map((meal) => (
        <PlanMealFields
          key={meal.mealType}
          meal={meal}
          findings={findings}
          patientId={patientId}
          planId={plan.id}
          onChange={updateMeals}
        />
      ))}

      <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t border-line bg-surface/95 py-3 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-end sm:gap-4">
        <FormError message={formError} />
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!hasChanges || isSubmitting}>
          {isSubmitting ? 'Guardando...' : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  );
}

export default PlanDetail;
