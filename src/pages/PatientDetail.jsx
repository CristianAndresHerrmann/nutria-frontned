import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getPatient } from '../api/patients';
import { usePatientData } from '../hooks/usePatientData';
import { usePlanGeneration } from '../hooks/usePlanGeneration';
import { formatDate, formatDateTime } from '../utils/date';
import { initialsOf } from '../utils/initials';
import { CLINICAL_TAB, HABITS_TAB, displayClinicalValue, sectionsForTab } from './patientClinicalFields';
import { GOAL_CATEGORY_LABELS, PHYSIOLOGICAL_STATE_LABELS } from './patientFormMapping';
import SectionCard from '../components/SectionCard';
import PatientConditions from '../components/PatientConditions';
import PatientConsultations from '../components/PatientConsultations';
import PatientMeasurements from '../components/PatientMeasurements';
import PatientPlans from '../components/PatientPlans';
import MissingClinicalDataWarning from '../components/MissingClinicalDataWarning';
import Badge from '../components/Badge';
import Avatar from '../components/Avatar';
import BackButton from '../components/BackButton';
import Button from '../components/Button';
import ScrollTabs from '../components/ScrollTabs';

const CONSULTATIONS_TAB = 'Consultas';
const MEASUREMENTS_TAB = 'Mediciones';
const PLANS_TAB = 'Planes';
const TABS = ['Resumen', CLINICAL_TAB, HABITS_TAB, CONSULTATIONS_TAB, MEASUREMENTS_TAB, PLANS_TAB];

const FIELD_GRID = 'grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]';

// `wide` ocupa la fila entera (texto largo); whitespace-pre-line respeta los
// saltos de línea que se cargaron en un textarea.
// El estado con su período: "Embarazo, desde 01/08/2026; fecha probable de parto
// 08/05/2027" o "Lactancia, desde 12/10/2026".
function physiologicalStateText({ physiologicalState, physiologicalStateSince, physiologicalStateUntil }) {
  if (!physiologicalState) return null;
  const label = PHYSIOLOGICAL_STATE_LABELS[physiologicalState] ?? physiologicalState;
  const parts = [`${label}, desde ${formatDate(physiologicalStateSince)}`];
  if (physiologicalStateUntil) {
    parts.push(`${physiologicalState === 'pregnancy' ? 'fecha probable de parto' : 'hasta'} ${formatDate(physiologicalStateUntil)}`);
  }
  return parts.join('; ');
}

function Field({ label, value, wide = false }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 break-words ${wide ? 'col-span-full' : ''}`}>
      <span className="text-xs text-muted">{label}</span>
      <span className="text-sm font-medium whitespace-pre-line text-ink">{value || 'Sin dato'}</span>
    </div>
  );
}

function ClinicalSections({ tab, patient }) {
  return (
    <div className="flex flex-col gap-5">
      {sectionsForTab(tab).map((section) => (
        <SectionCard key={section.title} title={section.title} subtitle={section.subtitle}>
          <div className={FIELD_GRID}>
            {section.fields.map((field) => (
              <Field
                key={field.name}
                label={field.label}
                value={displayClinicalValue(field, patient)}
                wide={field.kind === 'textarea'}
              />
            ))}
          </div>
        </SectionCard>
      ))}
    </div>
  );
}

function PatientDetail() {
  const { id } = useParams();
  // Una ficha nueva reinicia también los formularios inline y la pestaña:
  // nunca se reutiliza el estado de edición del paciente anterior.
  return <PatientDetailContent key={id} id={id} />;
}

function PatientDetailContent({ id }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: patient, error, reload: refreshPatient } = usePatientData(id, getPatient);
  // Volver desde la vista de un plan abre directamente la pestaña Planes.
  const [activeTab, setActiveTab] = useState(() => (TABS.includes(location.state?.tab) ? location.state.tab : 'Resumen'));
  const generation = usePlanGeneration(id);

  // Tras cambiar una condición: el aviso de datos clínicos faltantes (RF-45)
  // se calcula en el backend con las condiciones del paciente. Tras guardar una
  // consulta: el backend movió la última actualización. Si falla, la ficha
  // sigue mostrando lo que ya tenía.
  if (error && !patient) {
    return (
      <p className="text-sm text-danger" role="alert">
        {error}
      </p>
    );
  }

  if (!patient) {
    return <p className="text-sm text-muted">Cargando ficha...</p>;
  }

  const isMinor = patient.age !== null && patient.age < 18;

  return (
    <div>
      <BackButton onClick={() => navigate('/pacientes')}>Volver a pacientes</BackButton>

      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar size="lg">{initialsOf(patient)}</Avatar>
          <div className="min-w-0 break-words">
            <h1 className="text-2xl font-bold text-ink">
              {patient.firstName} {patient.lastName}
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
              {patient.age === null ? 'Sin dato' : `${patient.age} años`}
              {patient.goal && (
                <>
                  {' · '}
                  <Badge tone="mint">{patient.goal}</Badge>
                </>
              )}
              {!patient.registrationComplete && <Badge tone="warning">Ficha incompleta</Badge>}
            </p>
            <p className="mt-1 text-xs text-muted">Última actualización: {formatDateTime(patient.updatedAt)}</p>
          </div>
        </div>
        <Button variant="secondary" onClick={() => navigate(`/pacientes/${id}/editar`)}>
          Editar paciente
        </Button>
      </div>

      {patient.missingClinicalData && <MissingClinicalDataWarning />}

      <ScrollTabs activeKey={activeTab} className="mb-6 flex gap-1 border-b border-line" aria-label="Ficha del paciente">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={tab === activeTab}
            className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === activeTab ? 'border-primary text-primary' : 'border-transparent text-muted'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
            {/* La generación sigue en curso aunque se cambie de pestaña (RNF-02). */}
            {tab === PLANS_TAB && generation.status === 'generating' && (
              <span className="ml-2">
                <Badge tone="neutral">Generando</Badge>
              </span>
            )}
          </button>
        ))}
      </ScrollTabs>

      {activeTab === 'Resumen' && (
        <div className="flex flex-col gap-5">
          <SectionCard title="Datos personales">
            <div className={FIELD_GRID}>
              <Field label="Fecha de nacimiento" value={patient.birthDate ? formatDate(patient.birthDate) : null} />
              <Field label="Teléfono" value={patient.phone} />
              <Field label="Correo electrónico" value={patient.email} />
              <Field label="Vive con" value={patient.livesWith} />
            </div>
          </SectionCard>

          <SectionCard title="Objetivo">
            <div className={FIELD_GRID}>
              <Field label="Objetivo" value={patient.goal} />
              <Field
                label="Categorías del objetivo"
                value={(patient.goalCategories ?? []).map((value) => GOAL_CATEGORY_LABELS[value] ?? value).join(', ') || null}
              />
              <Field label="Estado fisiológico" value={physiologicalStateText(patient)} />
              <Field label="Peso de referencia" value={patient.referenceWeight ? `${patient.referenceWeight} kg` : null} />
            </div>
          </SectionCard>

          {isMinor && (
            <SectionCard title="Adulto responsable">
              <div className={FIELD_GRID}>
                <Field label="Nombre" value={patient.guardianName} />
                <Field label="Vínculo" value={patient.guardianRelationship} />
                <Field label="Contacto" value={patient.guardianContact} />
                <Field label="Asiste acompañado" value={patient.attendsAccompanied ? 'Sí' : 'No'} />
              </div>
            </SectionCard>
          )}
        </div>
      )}

      {(activeTab === CLINICAL_TAB || activeTab === HABITS_TAB) && (
        <div className="flex flex-col gap-5">
          <ClinicalSections tab={activeTab} patient={patient} />
          {activeTab === CLINICAL_TAB && <PatientConditions patientId={id} onChange={refreshPatient} />}
        </div>
      )}

      {activeTab === CONSULTATIONS_TAB && <PatientConsultations patientId={id} onChange={refreshPatient} />}

      {activeTab === MEASUREMENTS_TAB && <PatientMeasurements patientId={id} />}

      {activeTab === PLANS_TAB && <PatientPlans patientId={id} generation={generation} />}
    </div>
  );
}

export default PatientDetail;
