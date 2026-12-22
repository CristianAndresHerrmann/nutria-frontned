import { apiRequest } from './client';

// Planes del paciente (T39, T40). El backend filtra por el nutricionista del
// token: un paciente ajeno responde 404.
function plansPath(patientId) {
  return `/patients/${patientId}/plans`;
}

// La generación es una sola request que espera a la IA: el backend corta a los
// 30 s (IA_GENERATION_TIMEOUT_MS). El cliente tiene que esperar más que eso;
// con el default de 15 s cortaría antes y un reintento podría duplicar el plan.
export const GENERATE_TIMEOUT_MS = 40_000;

// Generar el PDF tarda menos de un segundo; el margen es para bajarlo con una
// conexión lenta.
const EXPORT_TIMEOUT_MS = 30_000;

export function listPlans(patientId) {
  return apiRequest(plansPath(patientId));
}

export function getPlan(patientId, planId) {
  return apiRequest(`${plansPath(patientId)}/${planId}`);
}

// Sin body: el backend genera las cuatro comidas.
export function generatePlan(patientId) {
  return apiRequest(`${plansPath(patientId)}/generate`, { method: 'POST', timeoutMs: GENERATE_TIMEOUT_MS });
}

// Reemplazo completo del borrador (T40): el backend lo guarda, lo revalida y
// responde el plan con sus hallazgos nuevos. Los ids de comidas, opciones,
// ítems y hallazgos cambian en cada guardado.
export function updatePlan(patientId, planId, data) {
  return apiRequest(`${plansPath(patientId)}/${planId}`, { method: 'PUT', body: data });
}

// Aprobación del borrador (T63; RF-42, RF-45, RF-46). El backend revalida con
// las condiciones actuales del paciente: con un bloqueo responde 409
// PLAN_HAS_BLOCKING_FINDINGS. Si el paciente no tiene datos clínicos, exige la
// confirmación; sin ella, 400 en confirmMissingClinicalData.
export function approvePlan(patientId, planId, { confirmMissingClinicalData } = {}) {
  const body = confirmMissingClinicalData ? { confirmMissingClinicalData: true } : {};
  return apiRequest(`${plansPath(patientId)}/${planId}/approve`, { method: 'POST', body });
}

// Plan nuevo a partir de otro, aprobado o borrador (T63, RF-42): el backend
// crea un borrador con la versión siguiente, vinculado al de origen.
export function copyPlan(patientId, planId) {
  return apiRequest(`${plansPath(patientId)}/${planId}/copy`, { method: 'POST' });
}

// PDF del plan aprobado (T64; RF-49 a RF-53): { blob, fileName }. Es POST porque la
// primera exportación deja su fecha en el plan. Un borrador responde 409
// PLAN_NOT_APPROVED.
export function exportPlan(patientId, planId, { includeRecipes, includeNutritionist, season }) {
  return apiRequest(`${plansPath(patientId)}/${planId}/export`, {
    method: 'POST',
    body: { includeRecipes, includeNutritionist, season },
    file: true,
    timeoutMs: EXPORT_TIMEOUT_MS,
  });
}

// Receta propuesta por la IA para una comida del borrador (T69; RF-39): { generationId,
// recipe, findings }. No guarda ninguna receta. Mismo tope que la generación del plan.
export function generateRecipe(patientId, planId, mealType) {
  return apiRequest(`${plansPath(patientId)}/${planId}/recipes/generate`, {
    method: 'POST',
    body: { mealType },
    timeoutMs: GENERATE_TIMEOUT_MS,
  });
}

// Guarda la receta como la dejó el profesional: queda privada y, con `saveToCatalog`,
// disponible en su catálogo. Con un ingrediente que el paciente no puede consumir
// responde 409 RECIPE_HAS_BLOCKING_FINDINGS, con los hallazgos en details.findings. No
// modifica el plan: la receta se suma al guardar el borrador.
export function addGeneratedRecipe(patientId, planId, data) {
  return apiRequest(`${plansPath(patientId)}/${planId}/recipes`, { method: 'POST', body: data });
}
