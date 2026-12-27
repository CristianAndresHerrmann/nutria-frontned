import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { createPatient, getPatient, updatePatient } from '../api/patients';
import { completeDateValueError, dateValueError, isMinorFromDateInput, todayInputValue } from '../utils/date';
import { useFormErrors } from '../hooks/useFormErrors';
import { useUnsavedChanges } from '../hooks/useUnsavedChanges';
import {
  EMPTY_FORM,
  GOAL_CATEGORY_LABELS,
  PHYSIOLOGICAL_STATE_LABELS,
  formToPayload,
  patientToForm,
  toggleGoalCategory,
} from './patientFormMapping';
import { CLINICAL_SECTIONS } from './patientClinicalFields';
import SectionCard from '../components/SectionCard';
import FormField, { inputClass } from '../components/FormField';
import FormError from '../components/FormError';
import ClinicalFieldInput from '../components/ClinicalFieldInput';
import DateInput from '../components/DateInput';
import BackButton from '../components/BackButton';
import Button from '../components/Button';
import iconPerson from '../assets/icons/icon-person.svg';
import iconTarget from '../assets/icons/icon-target.svg';
import iconCheck from '../assets/icons/icon-check.svg';

const FORM_GRID = 'grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2';

function PatientForm() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  // Al editar se vuelve a la ficha, en la pestaña de la que se partió (?tab=); un
  // alta vuelve al listado.
  const goBack = () =>
    isEditMode ? navigate(`/pacientes/${id}${location.search}`, { replace: true }) : navigate('/pacientes');

  const [form, setForm] = useState(EMPTY_FORM);
  const [saved, setSaved] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const { fieldErrors, formError, reset, clearField, showFieldErrors, showError } = useFormErrors();
  const hasChanges = !loadError && JSON.stringify(formToPayload(form)) !== JSON.stringify(formToPayload(saved));
  const { unsavedDialog, allowLeave } = useUnsavedChanges(hasChanges);

  useEffect(() => {
    if (!isEditMode) return undefined;

    let cancelled = false;

    getPatient(id)
      .then((patient) => {
        if (cancelled) return;
        const loaded = patientToForm(patient);
        setForm(loaded);
        setSaved(loaded);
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
  }, [id, isEditMode]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const isMinor = isMinorFromDateInput(form.birthDate);
  const birthDateRange = { max: todayInputValue() };
  const birthDateError = fieldErrors.birthDate || completeDateValueError(form.birthDate, birthDateRange);
  const stateSinceRange = { max: todayInputValue() };
  const stateSinceError =
    fieldErrors.physiologicalStateSince || completeDateValueError(form.physiologicalStateSince, stateSinceRange);
  const stateUntilError = fieldErrors.physiologicalStateUntil || completeDateValueError(form.physiologicalStateUntil);

  function updateDate(field, value) {
    updateField(field, value);
    // El error del último intento de guardado ya no aplica a la fecha nueva.
    clearField(field);
  }

  function updatePhysiologicalState(value) {
    updateField('physiologicalState', value);
    // Sus fechas se ocultan o cambian de significado: un error anterior ya no aplica.
    clearField('physiologicalState');
    clearField('physiologicalStateSince');
    clearField('physiologicalStateUntil');
  }

  // Las fechas del estado se controlan solo con un estado elegido: sin él están
  // ocultas y no se mandan.
  function localDateErrors() {
    const errors = { birthDate: dateValueError(form.birthDate, birthDateRange) };
    if (form.physiologicalState) {
      errors.physiologicalStateSince = dateValueError(form.physiologicalStateSince, stateSinceRange);
      errors.physiologicalStateUntil = dateValueError(form.physiologicalStateUntil);
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    reset();

    // Una fecha inexistente (30/02), incompleta o futura se advierte en su campo
    // y no se manda: el backend la rechazaría igual, pero no hace falta el viaje.
    const dateErrors = localDateErrors();
    if (Object.values(dateErrors).some(Boolean)) {
      showFieldErrors(dateErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = formToPayload(form);
      const patient = isEditMode ? await updatePatient(id, payload) : await createPatient(payload);
      allowLeave();
      navigate(`/pacientes/${patient.id}`, { replace: true });
    } catch (err) {
      showError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-muted">Cargando ficha...</p>;
  }

  // Sin la ficha no hay sobre qué editar: no se muestra el form ni la
  // posibilidad de guardar, para no pisar datos con un objeto vacío.
  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl">
        <p className="mb-4 text-sm text-danger" role="alert">
          {loadError}
        </p>
        <Button variant="secondary" onClick={goBack}>
          Volver
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <BackButton onClick={goBack}>Volver</BackButton>

      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-ink">{isEditMode ? 'Editar paciente' : 'Nuevo paciente'}</h1>
        </div>
        <span className="text-note whitespace-nowrap text-muted">* Campo obligatorio</span>
      </div>

      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <SectionCard
          icon={<img src={iconPerson} alt="" />}
          title="Información personal"
        >
          <div className={FORM_GRID}>
            <FormField label="Nombre" required error={fieldErrors.firstName}>
              <input
                className={inputClass}
                placeholder="Ej. Camila"
                value={form.firstName}
                onChange={(event) => updateField('firstName', event.target.value)}
                required
              />
            </FormField>

            <FormField label="Apellido" required error={fieldErrors.lastName}>
              <input
                className={inputClass}
                placeholder="Ej. Fernández"
                value={form.lastName}
                onChange={(event) => updateField('lastName', event.target.value)}
                required
              />
            </FormField>

            <FormField label="Fecha de nacimiento" error={birthDateError}>
              <DateInput
                value={form.birthDate}
                max={birthDateRange.max}
                invalid={Boolean(birthDateError)}
                onChange={(value) => updateDate('birthDate', value)}
              />
            </FormField>

            <FormField label="Teléfono" error={fieldErrors.phone}>
              <input
                className={inputClass}
                placeholder="+54 9 11..."
                value={form.phone}
                onChange={(event) => updateField('phone', event.target.value)}
              />
            </FormField>

            <FormField label="Correo electrónico" error={fieldErrors.email}>
              <input
                type="email"
                className={inputClass}
                placeholder="paciente@email.com"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
              />
            </FormField>

            <FormField label="¿Con quién vive?" error={fieldErrors.livesWith}>
              <input
                className={inputClass}
                placeholder="Ej. Familia, pareja, sola/o"
                value={form.livesWith}
                onChange={(event) => updateField('livesWith', event.target.value)}
              />
            </FormField>
          </div>
        </SectionCard>

        <SectionCard
          icon={<img src={iconTarget} alt="" />}
          title="Objetivo"
          subtitle="Podés completar esta información ahora o más adelante."
        >
          <div className={FORM_GRID}>
            <FormField label="Objetivo principal" error={fieldErrors.goal}>
              <input
                className={inputClass}
                placeholder="Ej. Mejorar hábitos"
                value={form.goal}
                onChange={(event) => updateField('goal', event.target.value)}
              />
            </FormField>

            <FormField label="Peso en el que se sentía cómoda/o" error={fieldErrors.referenceWeight}>
              <input
                type="number"
                step="0.1"
                className={inputClass}
                placeholder="Opcional"
                value={form.referenceWeight}
                onChange={(event) => updateField('referenceWeight', event.target.value)}
              />
            </FormField>

            <fieldset className="flex min-w-0 flex-col gap-2 sm:col-span-2">
              <legend className="mb-2 text-sm font-medium text-ink">Categorías del objetivo</legend>
              <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                {Object.entries(GOAL_CATEGORY_LABELS).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={form.goalCategories.includes(value)}
                      aria-invalid={Boolean(fieldErrors.goalCategories)}
                      onChange={(event) =>
                        updateField('goalCategories', toggleGoalCategory(form.goalCategories, value, event.target.checked))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              {fieldErrors.goalCategories && <span className="text-note text-danger">{fieldErrors.goalCategories}</span>}
            </fieldset>
          </div>
        </SectionCard>

        <SectionCard title="Estado fisiológico" subtitle="Embarazo o lactancia, si corresponde.">
          <div className={FORM_GRID}>
            <FormField label="Estado" error={fieldErrors.physiologicalState}>
              <select
                className={inputClass}
                value={form.physiologicalState}
                aria-invalid={Boolean(fieldErrors.physiologicalState)}
                onChange={(event) => updatePhysiologicalState(event.target.value)}
              >
                <option value="">Ninguno</option>
                {Object.entries(PHYSIOLOGICAL_STATE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>

            {form.physiologicalState && (
              <FormField label="Desde" required error={stateSinceError}>
                <DateInput
                  value={form.physiologicalStateSince}
                  max={stateSinceRange.max}
                  invalid={Boolean(stateSinceError)}
                  onChange={(value) => updateDate('physiologicalStateSince', value)}
                />
              </FormField>
            )}

            {form.physiologicalState && (
              <FormField
                label={form.physiologicalState === 'pregnancy' ? 'Fecha probable de parto' : 'Hasta (opcional)'}
                required={form.physiologicalState === 'pregnancy'}
                error={stateUntilError}
              >
                <DateInput
                  value={form.physiologicalStateUntil}
                  invalid={Boolean(stateUntilError)}
                  onChange={(value) => updateDate('physiologicalStateUntil', value)}
                />
              </FormField>
            )}
          </div>
        </SectionCard>

        {isMinor && (
          <SectionCard title="Adulto responsable" subtitle="Obligatorio: el paciente es menor de edad.">
            <div className={FORM_GRID}>
              <FormField label="Nombre" required error={fieldErrors.guardianName}>
                <input
                  className={inputClass}
                  value={form.guardianName}
                  onChange={(event) => updateField('guardianName', event.target.value)}
                  required
                />
              </FormField>

              <FormField label="Vínculo" required error={fieldErrors.guardianRelationship}>
                <input
                  className={inputClass}
                  value={form.guardianRelationship}
                  onChange={(event) => updateField('guardianRelationship', event.target.value)}
                  required
                />
              </FormField>

              <FormField label="Contacto" required error={fieldErrors.guardianContact}>
                <input
                  className={inputClass}
                  value={form.guardianContact}
                  onChange={(event) => updateField('guardianContact', event.target.value)}
                  required
                />
              </FormField>

              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.attendsAccompanied}
                  onChange={(event) => updateField('attendsAccompanied', event.target.checked)}
                />
                <span>Asiste acompañado</span>
              </label>
              {fieldErrors.attendsAccompanied && (
                <span className="text-note text-danger">{fieldErrors.attendsAccompanied}</span>
              )}
            </div>
          </SectionCard>
        )}

        {CLINICAL_SECTIONS.map((section) => (
          <SectionCard key={section.title} title={section.title} subtitle={section.subtitle}>
            <div className={FORM_GRID}>
              {section.fields.map((field) => (
                <ClinicalFieldInput
                  key={field.name}
                  field={field}
                  value={form[field.name]}
                  error={fieldErrors[field.name]}
                  onChange={updateField}
                />
              ))}
            </div>
          </SectionCard>
        ))}

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.incomplete}
            onChange={(event) => updateField('incomplete', event.target.checked)}
          />
          <span>Marcar ficha como incompleta</span>
        </label>

        <FormError message={formError} />

        <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={goBack}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {!isSubmitting && <img src={iconCheck} alt="" />}
            {isSubmitting ? 'Guardando...' : 'Guardar paciente'}
          </Button>
        </div>
      </form>

      {unsavedDialog}
    </div>
  );
}

export default PatientForm;
