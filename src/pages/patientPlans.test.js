import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import {
  findingCounts,
  findingPlaces,
  generationErrorMessage,
  isGenerationRateLimited,
  groupFindings,
  editableRecommendationSections,
  isBlockingFindingsError,
  isStalePlanError,
  itemDisplay,
  optionDescription,
  planStatusLabel,
  planStatusTone,
  planTextSections,
  recommendationSections,
  severityBadge,
} from './patientPlans';

// Ítems con la forma del serializer: lo que no aplica a su tipo llega en null.
const baseItem = { foodName: null, foodCategories: [], foodGroupName: null, recipe: null, originalText: null };

describe('planStatusLabel y planStatusTone', () => {
  it('traduce el estado del backend', () => {
    expect(planStatusLabel('draft')).toBe('Borrador');
    expect(planStatusLabel('approved')).toBe('Aprobado');
  });

  it('deja tal cual un estado que todavía no conoce', () => {
    expect(planStatusLabel('archived')).toBe('archived');
  });

  it('destaca el aprobado y deja neutro el resto', () => {
    expect(planStatusTone('approved')).toBe('mint');
    expect(planStatusTone('draft')).toBe('neutral');
  });
});

describe('errores de la aprobación (T63)', () => {
  it('distingue los bloqueos de un plan desactualizado', () => {
    const blocking = new ApiError({ status: 409, code: 'PLAN_HAS_BLOCKING_FINDINGS', message: 'Bloqueos' });
    const approved = new ApiError({ status: 409, code: 'PLAN_APPROVED', message: 'Aprobado' });
    const changed = new ApiError({ status: 409, code: 'PLAN_CHANGED', message: 'Cambió' });

    expect(isBlockingFindingsError(blocking)).toBe(true);
    expect(isStalePlanError(blocking)).toBe(false);
    expect([approved, changed].every(isStalePlanError)).toBe(true);
    expect(isBlockingFindingsError(approved)).toBe(false);
  });
});

describe('itemDisplay', () => {
  it.each([
    [{ ...baseItem, type: 'food', foodName: 'Pollo', foodCategories: ['protein'] }, { text: 'Pollo', kind: null }],
    [{ ...baseItem, type: 'food_group', foodGroupName: 'Frutas' }, { text: 'Frutas', kind: 'Grupo' }],
    [{ ...baseItem, type: 'recipe', recipe: { id: 'r', name: 'Tarta de verdura', availableInCatalog: true } }, { text: 'Tarta de verdura', kind: 'Receta' }],
    [{ ...baseItem, type: 'unrecognized', originalText: 'Agua' }, { text: 'Agua', kind: 'No reconocido' }],
  ])('muestra el nombre según el tipo %#', (item, expected) => {
    expect(itemDisplay(item)).toEqual(expected);
  });
});

describe('optionDescription', () => {
  it.each([
    [{ order: 1, description: 'Opción 1' }, null],
    [{ order: 2, description: ' opción 2 ' }, null],
    [{ order: 1, description: null }, null],
    [{ order: 1, description: '' }, null],
    [{ order: 3, description: 'Opción con receta' }, 'Opción con receta'],
    [{ order: 1, description: 'Opción 2' }, 'Opción 2'],
  ])('omite la descripción que repite el título %#', (option, expected) => {
    expect(optionDescription(option)).toBe(expected);
  });
});

describe('severityBadge', () => {
  it('diferencia bloqueante de advertencia', () => {
    expect(severityBadge('blocking')).toEqual({ label: 'Bloqueante', tone: 'danger' });
    expect(severityBadge('warning')).toEqual({ label: 'Advertencia', tone: 'warning' });
  });
});

describe('groupFindings y findingCounts', () => {
  const findings = [
    { id: 'f1', severity: 'blocking', optionId: 'o1', optionItemId: 'i1', message: '"Agua" no está en el catálogo' },
    { id: 'f2', severity: 'blocking', optionId: 'o1', optionItemId: 'i1', message: 'Agua: alergia' },
    { id: 'f3', severity: 'warning', optionId: 'o1', optionItemId: null, message: 'Opción 1 del desayuno: falta fruta' },
    { id: 'f4', severity: 'warning', optionId: null, optionItemId: null, message: 'Hallazgo general' },
    { id: 'f5', severity: 'warning', mealId: 'm1', optionId: null, optionItemId: null, message: 'Desayuno: tiene 2 opciones' },
  ];

  it('ubica cada hallazgo en su ítem, su opción, su comida o arriba, en el orden del backend', () => {
    const { byItem, byOption, byMeal, general } = groupFindings(findings);

    expect(byItem.get('i1').map((f) => f.id)).toEqual(['f1', 'f2']);
    expect(byOption.get('o1').map((f) => f.id)).toEqual(['f3']);
    expect(byMeal.get('m1').map((f) => f.id)).toEqual(['f5']);
    expect(general.map((f) => f.id)).toEqual(['f4']);
  });

  it('un ítem u opción sin hallazgos no tiene entrada', () => {
    const { byItem, byOption } = groupFindings(findings);

    expect(byItem.get('i2')).toBeUndefined();
    expect(byOption.get('o2')).toBeUndefined();
  });

  it('cuenta bloqueantes y advertencias', () => {
    expect(findingCounts(findings)).toEqual({ blocking: 2, warning: 3 });
    expect(findingCounts([])).toEqual({ blocking: 0, warning: 0 });
  });
});

describe('findingPlaces (T100)', () => {
  const option = (id, ...items) => ({ id, items: items.map((itemId) => ({ id: itemId })) });
  const meals = [
    { id: 'm1', mealType: 'breakfast', options: [option('o1', 'i1'), option('o2', 'i2', 'i3')] },
    { id: 'm2', mealType: 'dinner', options: [option('o3', 'i4')] },
  ];
  const finding = (severity, target) => ({ severity, mealId: null, optionId: null, optionItemId: null, ...target });
  const labels = (groups) => Object.fromEntries(groups.map(({ severity, places }) => [severity, places.map(({ label }) => label)]));

  it('ubica cada hallazgo en su comida u opción, con los bloqueos primero y en el orden del plan', () => {
    const groups = findingPlaces([
      finding('warning', { optionId: 'o3' }),
      finding('warning', { mealId: 'm1' }),
      finding('blocking', { optionItemId: 'i4' }),
      finding('blocking', { optionItemId: 'i3' }),
    ], meals, meals);

    expect(groups.map(({ severity, count }) => [severity, count])).toEqual([['blocking', 2], ['warning', 2]]);
    expect(labels(groups)).toEqual({ blocking: ['Desayuno, opción 2', 'Cena, opción 1'], warning: ['Desayuno', 'Cena, opción 1'] });
    expect(groups[0].places[0].targetId).toBe('opcion-o2');
    expect(groups[1].places[0].targetId).toBe('comida-breakfast');
  });

  it('junta en un solo lugar los de la misma opción y severidad, con su cantidad', () => {
    const [blocking, warning] = findingPlaces([
      finding('blocking', { optionItemId: 'i2' }),
      finding('blocking', { optionItemId: 'i3' }),
      finding('warning', { optionId: 'o2' }),
    ], meals, meals);

    expect(blocking.places).toEqual([{ key: 'o2', label: 'Desayuno, opción 2', targetId: 'opcion-o2', count: 2 }]);
    expect(warning.places[0].count).toBe(1);
  });

  it('en edición usa el número que se ve, y una opción quitada sigue en el resumen sin destino', () => {
    const shown = [{ mealType: 'breakfast', options: [{ id: null }, { id: 'o2' }, { id: null }] }, { mealType: 'dinner', options: [] }];
    const findings = [finding('blocking', { optionItemId: 'i1' }), finding('blocking', { optionItemId: 'i2' }), finding('blocking', { optionId: 'o3' })];
    const [{ places }] = findingPlaces(findings, meals, shown);

    expect(places.map(({ label, targetId }) => [label, targetId])).toEqual([
      ['Desayuno, opción quitada', null],
      ['Desayuno, opción 2', 'opcion-o2'],
      ['Cena, opción quitada', null],
    ]);
  });

  it('cuenta también los que no apuntan a ninguna comida y los de una severidad que no conoce', () => {
    const groups = findingPlaces([finding('warning'), finding('info', { mealId: 'm2' })], meals, meals);
    expect(groups.map(({ severity, count, places }) => [severity, count, places.length])).toEqual([
      ['blocking', 0, 0], ['warning', 1, 0], ['info', 1, 1],
    ]);
  });
});

describe('secciones de texto', () => {
  const plan = {
    situationalDiagnosis: 'Diagnóstico',
    introduction: null,
    objectives: 'Objetivos',
    generalRecommendations: 'Generales',
    contextualRecommendations: null,
    clinicalRecommendations: null,
    thematicRecommendations: 'Temáticas',
  };

  it('siempre devuelve diagnóstico, introducción y objetivos, aunque estén vacíos', () => {
    expect(planTextSections(plan)).toEqual([
      { name: 'situationalDiagnosis', label: 'Diagnóstico situacional', text: 'Diagnóstico' },
      { name: 'introduction', label: 'Introducción', text: null },
      { name: 'objectives', label: 'Objetivos', text: 'Objetivos' },
    ]);
  });

  it('devuelve solo las recomendaciones cargadas, en orden', () => {
    expect(recommendationSections(plan)).toEqual([
      { name: 'generalRecommendations', label: 'Generales', text: 'Generales' },
      { name: 'thematicRecommendations', label: 'Temáticas', text: 'Temáticas' },
    ]);
  });
});

describe('editableRecommendationSections', () => {
  const plan = { generalRecommendations: 'Generales', contextualRecommendations: null, thematicRecommendations: null };

  it('las que escribe la IA siempre se editan, aunque estén vacías', () => {
    expect(editableRecommendationSections({ ...plan, clinicalRecommendations: null })).toEqual([
      { name: 'generalRecommendations', label: 'Generales' },
      { name: 'contextualRecommendations', label: 'Contextuales' },
      { name: 'thematicRecommendations', label: 'Temáticas' },
    ]);
  });

  it('las clínicas aparecen solo si el plan las tiene', () => {
    expect(editableRecommendationSections({ ...plan, clinicalRecommendations: 'Del catálogo' }).map(({ name }) => name)).toEqual([
      'generalRecommendations',
      'contextualRecommendations',
      'clinicalRecommendations',
      'thematicRecommendations',
    ]);
  });
});

describe('generationErrorMessage', () => {
  const unavailable = (reason) => new ApiError({
    status: 503, code: 'IA_UNAVAILABLE', message: 'El servicio de IA no está disponible', details: { reason },
  });

  it.each(['timeout', 'provider_timeout'])('un %s de la IA avisa que tardó y que no se creó nada', (reason) => {
    expect(generationErrorMessage(unavailable(reason))).toBe(
      'La generación tardó demasiado. No se creó ningún plan. Podés reintentar.',
    );
  });

  it('una salida inválida avisa el formato', () => {
    expect(generationErrorMessage(unavailable('invalid_output'))).toBe(
      'La propuesta no tenía un formato válido. No se creó ningún plan. Podés reintentar.',
    );
  });

  it.each(['unreachable', 'provider_error', 'bad_status', 'bad_body'])('%s usa el mensaje del backend', (reason) => {
    expect(generationErrorMessage(unavailable(reason))).toBe(
      'El servicio de IA no está disponible. No se creó ningún plan. Podés reintentar.',
    );
  });

  it('un timeout del cliente pide revisar el listado antes de reintentar', () => {
    const err = new ApiError({ status: 0, code: 'TIMEOUT', message: 'El servidor tardó demasiado en responder.' });
    expect(generationErrorMessage(err)).toMatch(/pudo haberse generado: revisá el listado/);
  });

  it('cualquier otro error muestra su mensaje', () => {
    const err = new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Paciente no encontrado' });
    expect(generationErrorMessage(err)).toBe('Paciente no encontrado');
  });

  describe('límite de generaciones (DA-53)', () => {
    const limited = (details) => new ApiError({
      status: 429,
      code: 'GENERATION_RATE_LIMITED',
      message: 'Alcanzaste el límite de generaciones de planes. Probá de nuevo más tarde.',
      details,
    });

    it('avisa en cuántos minutos puede volver a generar, redondeando hacia arriba', () => {
      expect(generationErrorMessage(limited({ retryAfterSeconds: 1500 }))).toBe(
        'Alcanzaste el límite de generaciones de planes. Podés volver a generar en 25 minutos.',
      );
      expect(generationErrorMessage(limited({ retryAfterSeconds: 61 }))).toBe(
        'Alcanzaste el límite de generaciones de planes. Podés volver a generar en 2 minutos.',
      );
      expect(generationErrorMessage(limited({ retryAfterSeconds: 30 }))).toBe(
        'Alcanzaste el límite de generaciones de planes. Podés volver a generar en 1 minuto.',
      );
    });

    it('sin retryAfterSeconds usa el mensaje del backend', () => {
      expect(generationErrorMessage(limited(undefined))).toBe(
        'Alcanzaste el límite de generaciones de planes. Probá de nuevo más tarde.',
      );
    });

    it('solo ese código se trata como límite: el login usa TOO_MANY_REQUESTS', () => {
      expect(isGenerationRateLimited(limited({ retryAfterSeconds: 60 }))).toBe(true);
      expect(isGenerationRateLimited(new ApiError({ status: 429, code: 'TOO_MANY_REQUESTS', message: 'x' }))).toBe(false);
      expect(isGenerationRateLimited(null)).toBe(false);
    });
  });
});
