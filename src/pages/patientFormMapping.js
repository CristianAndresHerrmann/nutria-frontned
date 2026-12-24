import { isMinorFromDateInput, toDateInputValue } from '../utils/date';
import { CLINICAL_FIELDS } from './patientClinicalFields';

// Categorías del objetivo (T61, T79), con selección múltiple: el texto libre
// sigue al lado. Bajar, mantener y subir de peso se excluyen entre sí (lo valida
// el backend). El orden es el de las casillas y el del payload.
export const GOAL_CATEGORY_LABELS = {
  lose_weight: 'Bajar de peso',
  maintain_weight: 'Mantener el peso',
  gain_weight: 'Subir de peso',
  gain_muscle: 'Aumentar masa muscular',
  sports_performance: 'Rendimiento deportivo',
  improve_habits: 'Mejorar hábitos u ordenar las comidas',
  other: 'Otro',
};

// Estado fisiológico (T79): embarazo, con la fecha probable de parto, o lactancia.
export const PHYSIOLOGICAL_STATE_LABELS = { pregnancy: 'Embarazo', lactation: 'Lactancia' };

export function toggleGoalCategory(categories, value, checked) {
  const without = categories.filter((category) => category !== value);
  return checked ? [...without, value] : without;
}

const inLabelOrder = (categories) => Object.keys(GOAL_CATEGORY_LABELS).filter((value) => categories.includes(value));

// Un booleano opcional se edita con un select de tres opciones: '' (sin dato),
// 'yes' y 'no'. Así "no cocina" y "no se sabe" no se confunden.
function yesNoToForm(value) {
  if (value === true) return 'yes';
  if (value === false) return 'no';
  return '';
}

function yesNoToPayload(value) {
  if (value === 'yes') return true;
  if (value === 'no') return false;
  return null;
}

function clinicalFieldToForm(kind, value) {
  if (kind === 'yesNo') return yesNoToForm(value);
  if (kind === 'minutes') return value === null || value === undefined ? '' : String(value);
  return value || '';
}

function clinicalToForm(patient) {
  return Object.fromEntries(CLINICAL_FIELDS.map(({ name, kind }) => [name, clinicalFieldToForm(kind, patient[name])]));
}

// Los textos y los minutos van tal cual: el backend normaliza los vacíos a null
// y convierte los minutos a número (con error por campo si no lo son). Se mandan
// todos los campos porque el PUT reemplaza el objeto completo.
function clinicalToPayload(form) {
  return Object.fromEntries(
    CLINICAL_FIELDS.map(({ name, kind }) => [name, kind === 'yesNo' ? yesNoToPayload(form[name]) : form[name]]),
  );
}

export const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  birthDate: '',
  phone: '',
  email: '',
  livesWith: '',
  goal: '',
  goalCategories: [],
  physiologicalState: '',
  physiologicalStateSince: '',
  physiologicalStateUntil: '',
  referenceWeight: '',
  guardianName: '',
  guardianRelationship: '',
  guardianContact: '',
  attendsAccompanied: false,
  ...clinicalToForm({}),
  incomplete: true,
};

export function patientToForm(patient) {
  return {
    firstName: patient.firstName || '',
    lastName: patient.lastName || '',
    birthDate: toDateInputValue(patient.birthDate),
    phone: patient.phone || '',
    email: patient.email || '',
    livesWith: patient.livesWith || '',
    goal: patient.goal || '',
    goalCategories: patient.goalCategories ?? [],
    physiologicalState: patient.physiologicalState || '',
    physiologicalStateSince: toDateInputValue(patient.physiologicalStateSince),
    physiologicalStateUntil: toDateInputValue(patient.physiologicalStateUntil),
    referenceWeight: patient.referenceWeight === null ? '' : String(patient.referenceWeight),
    guardianName: patient.guardianName || '',
    guardianRelationship: patient.guardianRelationship || '',
    guardianContact: patient.guardianContact || '',
    attendsAccompanied: Boolean(patient.attendsAccompanied),
    ...clinicalToForm(patient),
    incomplete: !patient.registrationComplete,
  };
}

// Si la sección de adulto responsable está oculta (paciente no menor), lo que
// haya quedado tipeado ahí no se manda: la ficha guardada tiene que reflejar
// lo que se ve en el formulario, no datos de una fecha que ya se cambió. Lo mismo
// con las fechas del estado fisiológico cuando no hay estado.
export function formToPayload(form) {
  const isMinor = isMinorFromDateInput(form.birthDate);
  const hasState = Boolean(form.physiologicalState);

  return {
    firstName: form.firstName,
    lastName: form.lastName,
    birthDate: form.birthDate,
    phone: form.phone,
    email: form.email,
    livesWith: form.livesWith,
    goal: form.goal,
    goalCategories: inLabelOrder(form.goalCategories),
    physiologicalState: form.physiologicalState,
    physiologicalStateSince: hasState ? form.physiologicalStateSince : '',
    physiologicalStateUntil: hasState ? form.physiologicalStateUntil : '',
    referenceWeight: form.referenceWeight,
    guardianName: isMinor ? form.guardianName : '',
    guardianRelationship: isMinor ? form.guardianRelationship : '',
    guardianContact: isMinor ? form.guardianContact : '',
    attendsAccompanied: isMinor ? form.attendsAccompanied : null,
    ...clinicalToPayload(form),
    registrationComplete: !form.incomplete,
  };
}
