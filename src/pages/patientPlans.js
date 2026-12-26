import { mealTypeLabel } from '../utils/recipeLabels';

// Mapeos de la API de planes (T39) a lo que muestra la pantalla. Los valores
// de los enums son los del backend.

const STATUS_LABELS = { draft: 'Borrador', approved: 'Aprobado' };
const STATUS_TONES = { approved: 'mint' };

export function planStatusLabel(status) {
  return STATUS_LABELS[status] || status;
}

export function planStatusTone(status) {
  return STATUS_TONES[status] || 'neutral';
}

export function isApproved(plan) {
  return plan.status === 'approved';
}

// T63: la revalidación de la aprobación encontró bloqueos. El backend ya los
// guardó en el borrador, así que hay que volver a leerlo para mostrarlos.
export function isBlockingFindingsError(err) {
  return err?.code === 'PLAN_HAS_BLOCKING_FINDINGS';
}

// Un 409 por el que el plan que se muestra quedó desactualizado: ya estaba
// aprobado o se editó mientras se aprobaba.
export function isStalePlanError(err) {
  return err?.code === 'PLAN_APPROVED' || err?.code === 'PLAN_CHANGED';
}

// Las recetas del plan, sin repetir (T64).
function planRecipes(plan) {
  const items = plan.meals.flatMap((meal) => meal.options.flatMap((option) => option.items));
  return [...new Map(items.filter(({ recipe }) => recipe).map(({ recipe }) => [recipe.id, recipe])).values()];
}

export function hasRecipes(plan) {
  return planRecipes(plan).length > 0;
}

// El plan no copia las recetas: las que cambiaron después de aprobarlo no son las
// que revisó el profesional.
export function recipesChangedSinceApproval(plan) {
  return planRecipes(plan).filter(({ updatedAt }) => new Date(updatedAt) > new Date(plan.approvedAt));
}

// Texto de un ítem según su tipo y la etiqueta que lo acompaña. Un ítem no
// reconocido muestra el texto tal como lo propuso la IA.
export function itemDisplay(item) {
  switch (item.type) {
    case 'food':
      return { text: item.foodName, kind: null };
    case 'food_group':
      return { text: item.foodGroupName, kind: 'Grupo' };
    case 'recipe':
      return { text: item.recipe?.name, kind: 'Receta' };
    default:
      return { text: item.originalText, kind: 'No reconocido' };
  }
}

// La descripción de una opción, o null si solo repite el título "Opción N"
// (la IA suele mandarla así) o está vacía.
export function optionDescription(option) {
  const description = option.description?.trim();
  if (!description || description.toLowerCase() === `opción ${option.order}`) return null;
  return description;
}

const SEVERITY_BADGES = {
  blocking: { label: 'Bloqueante', tone: 'danger' },
  warning: { label: 'Advertencia', tone: 'warning' },
};

export function severityBadge(severity) {
  return SEVERITY_BADGES[severity] || { label: severity, tone: 'neutral' };
}

// Ubica cada hallazgo donde se muestra: junto a su ítem, al pie de su opción
// (composición, opción idéntica), al principio de su comida (pocas opciones) o
// arriba de todo si no apunta a ninguno. Conserva el orden del
// backend dentro de cada grupo.
export function groupFindings(findings) {
  const byItem = new Map();
  const byOption = new Map();
  const byMeal = new Map();
  const general = [];
  for (const finding of findings) {
    if (finding.optionItemId) push(byItem, finding.optionItemId, finding);
    else if (finding.optionId) push(byOption, finding.optionId, finding);
    else if (finding.mealId) push(byMeal, finding.mealId, finding);
    else general.push(finding);
  }
  return { byItem, byOption, byMeal, general };
}

function push(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

export function findingCounts(findings) {
  return {
    blocking: findings.filter((finding) => finding.severity === 'blocking').length,
    warning: findings.filter((finding) => finding.severity === 'warning').length,
  };
}

// Ids de cada comida y de cada opción guardada en la página, para llegar desde los
// accesos y desde el resumen de hallazgos (T100).
export function mealPlaceId(mealType) {
  return `comida-${mealType}`;
}

export function optionPlaceId(optionId) {
  return `opcion-${optionId}`;
}

// Dónde está cada hallazgo, para el resumen (T100): por severidad, con los bloqueos
// primero, y por comida u opción en el orden del plan. `savedMeals` son las comidas
// de la versión guardada, a la que apuntan los hallazgos; `shownMeals`, las que se
// ven (en edición, las del formulario), de donde sale el número de cada opción. Una
// opción quitada sin guardar queda sin `targetId`: el hallazgo sigue vigente hasta
// guardar. `count` cuenta todos los de la severidad, también los que no apuntan a
// ninguna comida.
export function findingPlaces(findings, savedMeals, shownMeals) {
  const { byItem, byOption, byMeal } = groupFindings(findings);
  const places = [];
  for (const meal of savedMeals) {
    const label = mealTypeLabel(meal.mealType);
    const shownOptions = shownMeals.find(({ mealType }) => mealType === meal.mealType)?.options ?? [];
    const options = meal.options.map((option) => {
      const position = shownOptions.findIndex(({ id }) => id === option.id) + 1;
      return {
        key: option.id,
        label: position ? `${label}, opción ${position}` : `${label}, opción quitada`,
        targetId: position ? optionPlaceId(option.id) : null,
        findings: [...(byOption.get(option.id) ?? []), ...option.items.flatMap(({ id }) => byItem.get(id) ?? [])],
      };
    });
    places.push({ key: meal.id, label, targetId: mealPlaceId(meal.mealType), findings: byMeal.get(meal.id) ?? [] }, ...options);
  }

  const severities = [...new Set(['blocking', 'warning', ...findings.map(({ severity }) => severity)])];
  return severities.map((severity) => ({
    severity,
    count: findings.filter((finding) => finding.severity === severity).length,
    places: places
      .map(({ key, label, targetId, findings: own }) => ({
        key, label, targetId, count: own.filter((finding) => finding.severity === severity).length,
      }))
      .filter(({ count }) => count > 0),
  }));
}

export const TEXT_SECTIONS = [
  { name: 'situationalDiagnosis', label: 'Diagnóstico situacional' },
  { name: 'introduction', label: 'Introducción' },
  { name: 'objectives', label: 'Objetivos' },
];

const RECOMMENDATION_SECTIONS = [
  { name: 'generalRecommendations', label: 'Generales' },
  { name: 'contextualRecommendations', label: 'Contextuales' },
  { name: 'clinicalRecommendations', label: 'Clínicas' },
  { name: 'thematicRecommendations', label: 'Temáticas' },
];

// Siempre las tres: un texto vacío se ve como "Sin dato".
export function planTextSections(plan) {
  return TEXT_SECTIONS.map(({ name, label }) => ({ name, label, text: plan[name] }));
}

// Solo las cargadas: la IA nunca escribe las clínicas (DA-28).
export function recommendationSections(plan) {
  return RECOMMENDATION_SECTIONS.filter(({ name }) => plan[name]).map(({ name, label }) => ({ name, label, text: plan[name] }));
}

// Las recomendaciones que se editan (RF-40): las que escribe la IA, siempre, y
// las clínicas solo si el plan guardado las tiene. Elegirlas del catálogo no es
// parte de esta pantalla.
export function editableRecommendationSections(plan) {
  return RECOMMENDATION_SECTIONS.filter(({ name }) => name !== 'clinicalRecommendations' || plan[name]);
}

const IA_TIMEOUT_REASONS = ['timeout', 'provider_timeout'];

// Lo que cambia en los mensajes según lo que se generó: un plan (T39) o una receta
// para el borrador (T69).
const GENERATED = {
  plan: {
    plural: 'planes',
    notCreated: 'No se creó ningún plan. Podés reintentar.',
    clientTimeout:
      'No se recibió respuesta a tiempo. La propuesta pudo haberse generado: revisá el listado antes de reintentar.',
  },
  recipe: {
    plural: 'recetas',
    notCreated: 'No se creó ninguna receta. Podés reintentar.',
    clientTimeout: 'No se recibió respuesta a tiempo. No se creó ninguna receta. Podés reintentar.',
  },
};

// Mensaje del error de generación (RNF-02). Un 503 IA_UNAVAILABLE garantiza
// que no se guardó nada (DA-31). Un timeout del cliente, en un plan, no: el backend
// pudo terminar después, así que se pide revisar el listado antes de reintentar.
// Proponer una receta nunca la guarda.
// El límite de generaciones por nutricionista (DA-53): reintentar enseguida
// vuelve a responder 429, así que no se ofrece el botón.
export function isGenerationRateLimited(err) {
  return err?.code === 'GENERATION_RATE_LIMITED';
}

function rateLimitedMessage(err, { plural }) {
  const seconds = err.details?.retryAfterSeconds;
  if (!Number.isFinite(seconds) || seconds <= 0) return err.message;
  const minutes = Math.ceil(seconds / 60);
  const wait = minutes === 1 ? '1 minuto' : `${minutes} minutos`;
  return `Alcanzaste el límite de generaciones de ${plural}. Podés volver a generar en ${wait}.`;
}

export function generationErrorMessage(err, kind = 'plan') {
  const texts = GENERATED[kind];
  if (isGenerationRateLimited(err)) return rateLimitedMessage(err, texts);
  if (err.code === 'IA_UNAVAILABLE') {
    const reason = err.details?.reason;
    if (IA_TIMEOUT_REASONS.includes(reason)) return `La generación tardó demasiado. ${texts.notCreated}`;
    if (reason === 'invalid_output') return `La propuesta no tenía un formato válido. ${texts.notCreated}`;
    return `${err.message}. ${texts.notCreated}`;
  }
  if (err.code === 'TIMEOUT') return texts.clientTimeout;
  return err.message;
}
