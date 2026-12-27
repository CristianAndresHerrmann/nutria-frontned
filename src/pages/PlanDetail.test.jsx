// @vitest-environment jsdom
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import PlanDetail from './PlanDetail';
import { getPatient } from '../api/patients';
import { approvePlan, copyPlan, exportPlan, getPlan, updatePlan } from '../api/patientPlans';
import { downloadFile } from '../utils/download';
import { listFoodGroups } from '../api/catalogs';
import { listRecipes } from '../api/recipes';
import { ApiError } from '../api/client';
import { answer, questions, stubDialog } from '../test/confirmDialog';

vi.mock('../api/patients', () => ({ getPatient: vi.fn() }));
vi.mock('../api/patientPlans', () => ({ getPlan: vi.fn(), updatePlan: vi.fn(), approvePlan: vi.fn(), copyPlan: vi.fn(), exportPlan: vi.fn() }));
vi.mock('../utils/download', () => ({ downloadFile: vi.fn() }));
vi.mock('../api/catalogs', () => ({ listFoods: vi.fn(), listFoodGroups: vi.fn() }));
vi.mock('../api/recipes', () => ({ listRecipes: vi.fn() }));

const item = (id, fields) => ({
  id, optionId: 'o1', order: 1, foodId: null, foodName: null, foodCategories: [], foodGroupId: null,
  foodGroupName: null, recipeId: null, recipe: null, originalText: null, ...fields,
});

// Plan ficticio con la forma de la API: una comida, una opción con un alimento,
// un grupo y un ítem no reconocido, un hallazgo bloqueante en ese ítem y una
// advertencia de composición en la opción.
const plan = {
  id: 'plan-1',
  patientId: 'A',
  status: 'draft',
  version: 1,
  previousPlan: null,
  approvedAt: null,
  situationalDiagnosis: '[Propuesta simulada] Diagnóstico',
  introduction: null,
  objectives: '[Propuesta simulada] Objetivos',
  generalRecommendations: '[Propuesta simulada] Recomendación general',
  contextualRecommendations: null,
  clinicalRecommendations: null,
  thematicRecommendations: null,
  meals: [{
    id: 'm1',
    planId: 'plan-1',
    mealType: 'breakfast',
    instructions: 'Antes de las 9',
    options: [{
      id: 'o1',
      planMealId: 'm1',
      order: 1,
      description: 'Desayuno simple',
      items: [
        item('i1', { type: 'food', foodId: 'f1', foodName: 'Avena', foodCategories: ['cereal'] }),
        item('i2', { type: 'food_group', foodGroupId: 'g1', foodGroupName: 'Frutas', order: 2 }),
        item('i3', { type: 'unrecognized', originalText: 'Agua', order: 3 }),
      ],
    }],
  }],
  findings: [
    { id: 'f1', planId: 'plan-1', optionId: 'o1', optionItemId: 'i3', type: 'unrecognized_item', severity: 'blocking', message: '"Agua" no está en el catálogo' },
    { id: 'f2', planId: 'plan-1', optionId: 'o1', optionItemId: null, type: 'composition', severity: 'warning', message: 'Opción 1 del desayuno: falta proteína' },
  ],
  generation: { provider: 'fake', model: 'fake-deterministic', templateVersion: 'v1', validationResult: 'blocking', generatedAt: '2026-10-30T12:00:00Z' },
};

const patient = (fields) => ({ id: 'A', firstName: 'Paciente', lastName: 'Ficticio', missingClinicalData: false, ...fields });

let root;
let container;
let router;

async function render() {
  router = createMemoryRouter([
    { path: '/pacientes/:id/planes/:planId', element: <PlanDetail /> },
    { path: '/pacientes/:id', element: <p>Ficha</p> },
  ], { initialEntries: ['/pacientes/A/planes/plan-1'] });
  await act(async () => root.render(<RouterProvider router={router} />));
}

// El ítem del plan cuyo texto empieza con `text` (sus hallazgos van adentro).
function itemNode(text) {
  const node = [...container.querySelectorAll('li')].find((el) => el.textContent.startsWith(text));
  expect(node, `ítem ${text}`).toBeDefined();
  return node;
}

// El elemento más chico que contiene el texto.
function closest(text, selector) {
  const node = [...container.querySelectorAll(selector)].reverse().find((el) => el.textContent.includes(text));
  expect(node, `${selector} con ${text}`).toBeDefined();
  return node;
}

// El campo (input, textarea o select) de un FormField por su etiqueta.
function field(label) {
  const node = [...container.querySelectorAll('label')].find((el) => el.firstChild?.textContent.trim() === label);
  expect(node, `campo ${label}`).toBeDefined();
  return node.querySelector('input, textarea, select');
}

function button(text) {
  const node = [...container.querySelectorAll('button')].find(
    (el) => el.getAttribute('aria-label') === text || el.textContent === text,
  );
  expect(node, `botón ${text}`).toBeDefined();
  return node;
}

async function type(element, value) {
  const prototype = Object.getPrototypeOf(element);
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

async function click(text) {
  await act(async () => button(text).click());
}

function hasButton(text) {
  return [...container.querySelectorAll('button')].some((el) => el.textContent === text);
}

// La propuesta se abre en lectura: la edición empieza con "Editar propuesta".
async function renderEditing() {
  await render();
  await click('Editar propuesta');
}

async function chooseKind(label) {
  const radio = [...container.querySelectorAll('input[type="radio"]')].find((el) => el.parentElement.textContent === label);
  await act(async () => radio.click());
}

async function save() {
  await act(async () => container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
}

// Lo que responde el backend al guardar: ids nuevos y hallazgos recalculados.
function savedPlan(items, findings = []) {
  const option = {
    ...plan.meals[0].options[0],
    id: 'o9',
    items: items.map((fields, index) => item(`n${index}`, { order: index + 1, optionId: 'o9', ...fields })),
  };
  return { ...plan, meals: [{ ...plan.meals[0], id: 'm9', options: [option] }], findings };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('scrollTo', vi.fn());
  getPlan.mockResolvedValue(plan);
  getPatient.mockResolvedValue(patient());
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  vi.unstubAllGlobals();
});

describe('vista de la propuesta (T39)', () => {
  it('se abre en lectura, con la leyenda de borrador a revisar y las secciones del plan', async () => {
    await render();

    expect(getPlan).toHaveBeenCalledWith('A', 'plan-1');
    expect(container.querySelector('[role="note"]').textContent).toContain('Borrador generado con IA. Revisalo y validalo');
    expect(container.textContent).toContain('Paciente Ficticio');
    for (const text of ['Diagnóstico situacional', '[Propuesta simulada] Diagnóstico', 'Introducción', 'Sin dato', '[Propuesta simulada] Objetivos', 'Generales', '[Propuesta simulada] Recomendación general']) {
      expect(container.textContent).toContain(text);
    }
    expect(container.textContent).not.toContain('Clínicas');
    expect(container.querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(hasButton('Editar propuesta')).toBe(true);
    expect(hasButton('Guardar cambios')).toBe(false);
  });

  it('muestra comidas, opciones e ítems según su tipo, sin acciones', async () => {
    await render();

    expect(container.textContent).toContain('Desayuno');
    expect(container.textContent).toContain('Antes de las 9');
    const option = closest('Opción 1', 'article');
    expect(option.textContent).toContain('Desayuno simple');
    expect(itemNode('Avena').textContent).toBe('Avena');
    expect(itemNode('Frutas').textContent).toBe('FrutasGrupo');
  });

  it('muestra cada hallazgo junto a su ítem u opción y destaca el no reconocido', async () => {
    await render();

    const unrecognized = itemNode('Agua');
    expect(unrecognized.className).toContain('border-danger');
    expect(unrecognized.textContent).toContain('No reconocido');
    expect(unrecognized.textContent).toContain('Bloqueante');
    expect(unrecognized.textContent).toContain('"Agua" no está en el catálogo');

    expect(itemNode('Avena').textContent).not.toContain('Bloqueante');
    const composition = closest('falta proteína', 'li');
    expect(composition.textContent).toContain('Advertencia');
    expect(closest('Opción 1', 'article').textContent).toContain('falta proteína');

    expect(container.textContent).toContain('1 bloqueante');
    expect(container.textContent).toContain('1 advertencia');
  });

  it('el aviso de pocas opciones se ve una sola vez, al principio de su comida, en lectura y en edición (R-09, T84)', async () => {
    const message = 'Desayuno: tiene 1 opción y se esperan al menos 3 para intercambiar';
    getPlan.mockResolvedValue({
      ...plan,
      findings: [...plan.findings, { id: 'f3', planId: 'plan-1', mealId: 'm1', optionId: null, optionItemId: null, type: 'few_options', severity: 'warning', message }],
    });
    const expectAboveOptions = () => {
      const notices = [...container.querySelectorAll('span')].filter((el) => el.textContent === message);
      expect(notices).toHaveLength(1);
      const [option] = container.querySelectorAll('article');
      expect(option.contains(notices[0])).toBe(false);
      expect(notices[0].compareDocumentPosition(option) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(closest('Desayuno', 'section').contains(notices[0])).toBe(true);
    };

    await render();
    expect(container.textContent).toContain('2 advertencias');
    expectAboveOptions();

    await click('Editar propuesta');
    expectAboveOptions();
  });

  it('el resumen dice dónde está cada hallazgo y lleva a su opción, en lectura y en edición (T100)', async () => {
    const places = () => [...container.querySelectorAll('ul[aria-label$="dónde está"]')].map((el) => [el.getAttribute('aria-label'), el.textContent]);
    const expected = [['Bloqueante: dónde está', 'Desayuno, opción 1'], ['Advertencia: dónde está', 'Desayuno, opción 1']];

    await render();
    expect(places()).toEqual(expected);
    await click('Desayuno, opción 1');
    expect(document.activeElement).toBe(container.querySelector('article'));

    await click('Editar propuesta');
    expect(places()).toEqual(expected);
    await click('Desayuno, opción 1');
    expect(document.activeElement).toBe(container.querySelector('article'));
    // Al salir deja de ser enfocable: un clic en la opción no la marca.
    await act(async () => document.activeElement.blur());
    expect(container.querySelector('article').hasAttribute('tabindex')).toBe(false);
  });

  it('un bloqueo sigue en el resumen al quitar su opción sin guardar (T100)', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    await renderEditing();
    await click('Quitar opción');

    expect(container.querySelector('ul[aria-label="Bloqueante: dónde está"]').textContent).toBe('Desayuno, opción quitada');
    expect(hasButton('Desayuno, opción 1')).toBe(false);
    expect(container.textContent).toContain('1 bloqueante');
  });

  it('los accesos llevan a cada comida, y los textos siguen antes (T100)', async () => {
    getPlan.mockResolvedValue({ ...plan, meals: [...plan.meals, { id: 'm2', planId: 'plan-1', mealType: 'dinner', instructions: null, options: [] }] });
    await render();

    const nav = container.querySelector('nav[aria-label="Ir a una comida"]');
    expect([...nav.querySelectorAll('button')].map((el) => el.textContent)).toEqual(['Desayuno', 'Cena']);
    await click('Cena');
    expect(document.activeElement.querySelector('h2').textContent).toBe('Cena');
    expect([...container.querySelectorAll('h2')].map((el) => el.textContent)).toEqual([
      'Hallazgos', 'Presentación', 'Recomendaciones', 'Desayuno', 'Cena',
    ]);
  });

  it('cada hallazgo se lee completo una sola vez y sin nada plegado; el que no apunta a una comida, en el resumen (T100)', async () => {
    const general = { id: 'f4', planId: 'plan-1', mealId: null, optionId: null, optionItemId: null, type: 'other', severity: 'warning', message: 'Aviso general ficticio' };
    const findings = [...plan.findings, general];
    getPlan.mockResolvedValue({ ...plan, findings });
    const expectVisible = () => {
      expect(container.querySelector('details, [hidden]')).toBeNull();
      for (const { message } of findings) {
        expect([...container.querySelectorAll('span')].filter((el) => el.textContent === message), message).toHaveLength(1);
      }
      expect(closest('Aviso general ficticio', 'section').querySelector('h2').textContent).toBe('Hallazgos');
      expect(container.textContent).toContain('2 advertencias');
    };

    await render();
    expectVisible();
    await click('Editar propuesta');
    expectVisible();
  });

  it('explica cómo resolver un bloqueo solo si hay bloqueos; las advertencias siguen a la vista (T104)', async () => {
    const hint = 'Para resolver un bloqueo, corregí la propuesta';
    await render();
    expect(container.textContent).toContain(hint);

    await act(async () => root.unmount());
    router.dispose();
    root = createRoot(container);
    getPlan.mockResolvedValue({ ...plan, findings: plan.findings.filter(({ severity }) => severity === 'warning') });
    await render();
    expect(container.textContent).not.toContain(hint);
    expect(container.textContent).toContain('1 advertencia');
    expect(container.textContent).toContain('falta proteína');
  });

  it('muestra el aviso de datos clínicos faltantes solo cuando corresponde (RF-45)', async () => {
    await render();
    expect(container.textContent).not.toContain('No hay patologías');

    await act(async () => root.unmount());
    router.dispose();
    root = createRoot(container);
    getPatient.mockResolvedValue(patient({ missingClinicalData: true }));
    await render();
    expect(container.textContent).toContain('No hay patologías, alergias, intolerancias ni medicación registradas');
  });

  it('un error al cargar el plan se muestra y deja volver a la ficha', async () => {
    getPlan.mockRejectedValue(new Error('Plan no encontrado'));
    await render();

    expect(container.querySelector('[role="alert"]').textContent).toBe('Plan no encontrado');
    const back = [...container.querySelectorAll('button')].find((node) => node.textContent === 'Volver a la ficha');
    await act(async () => back.click());
    expect(router.state.location.pathname).toBe('/pacientes/A');
    expect(router.state.location.search).toBe('?tab=planes');
  });

  it('volver a la ficha desde la lectura no pide confirmación', async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    await render();

    await click('Volver a la ficha');
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/pacientes/A');
  });
});

describe('edición del borrador (T40)', () => {
  it('"Editar propuesta" muestra los textos, las comidas y los ítems en campos editables', async () => {
    await renderEditing();

    expect(hasButton('Editar propuesta')).toBe(false);
    // La leyenda de borrador sigue a la vista mientras se edita (RNF-10).
    expect(container.querySelector('[role="note"]').textContent).toContain('Borrador generado con IA. Revisalo y validalo');
    expect(field('Diagnóstico situacional').value).toBe('[Propuesta simulada] Diagnóstico');
    expect(field('Introducción').value).toBe('');
    expect(field('Objetivos').value).toBe('[Propuesta simulada] Objetivos');
    expect(field('Generales').value).toBe('[Propuesta simulada] Recomendación general');
    expect(field('Contextuales').value).toBe('');
    expect(field('Temáticas').value).toBe('');
    // La IA no escribe las clínicas y elegirlas del catálogo es otra tarea.
    expect(container.textContent).not.toContain('Clínicas');
    expect(field('Indicación de la comida').value).toBe('Antes de las 9');
    expect(closest('Opción 1', 'article').contains(field('Descripción de la opción'))).toBe(true);
    expect(field('Descripción de la opción').value).toBe('Desayuno simple');
    expect(itemNode('Avena').textContent).toBe('AvenaReemplazarQuitar');
    expect(itemNode('Frutas').textContent).toBe('FrutasGrupoReemplazarQuitar');
    expect(itemNode('Agua').textContent).toContain('Bloqueante');
    expect(button('Guardar cambios').disabled).toBe(true);
  });

  it('edita la introducción y guarda: manda el plan completo y vuelve a la lectura con los hallazgos revalidados', async () => {
    updatePlan.mockResolvedValue({ ...savedPlan(plan.meals[0].options[0].items), introduction: 'Introducción nueva' });
    await renderEditing();

    await type(field('Introducción'), 'Introducción nueva');
    expect(container.textContent).toContain('Hay cambios sin guardar');
    expect(button('Guardar cambios').disabled).toBe(false);
    await save();

    expect(updatePlan).toHaveBeenCalledWith('A', 'plan-1', {
      situationalDiagnosis: '[Propuesta simulada] Diagnóstico',
      introduction: 'Introducción nueva',
      objectives: '[Propuesta simulada] Objetivos',
      generalRecommendations: '[Propuesta simulada] Recomendación general',
      contextualRecommendations: '',
      clinicalRecommendations: '',
      thematicRecommendations: '',
      meals: [{
        mealType: 'breakfast',
        instructions: 'Antes de las 9',
        options: [{
          description: 'Desayuno simple',
          items: [
            { type: 'food', foodId: 'f1' },
            { type: 'food_group', foodGroupId: 'g1' },
            { type: 'unrecognized', originalText: 'Agua' },
          ],
        }],
      }],
      citationIds: [],
    });
    expect(container.querySelector('[role="status"]').textContent).toBe('Cambios guardados.');
    // El aviso y "Aprobar" están arriba; se guarda desde el pie (T104).
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(container.textContent).not.toContain('Hay cambios sin guardar');
    expect(container.textContent).toContain('0 bloqueantes');
    expect(container.querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(container.textContent).toContain('Introducción nueva');
    expect(hasButton('Editar propuesta')).toBe(true);
  });

  it('cancelar descarta los cambios y vuelve a la lectura, con confirmación si hay cambios', async () => {
    stubDialog();
    await renderEditing();

    await type(field('Objetivos'), 'Otros objetivos');
    await click('Cancelar');
    expect(questions()).toEqual(['Hay cambios sin guardar. ¿Descartarlos?']);
    await answer('Seguir editando');
    expect(field('Objetivos').value).toBe('Otros objetivos');

    await click('Cancelar');
    await answer('Descartar');
    expect(container.querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(container.textContent).toContain('[Propuesta simulada] Objetivos');
    expect(container.textContent).not.toContain('Otros objetivos');
    expect(updatePlan).not.toHaveBeenCalled();

    // Sin cambios, cancelar no pregunta y la edición vuelve a empezar del guardado.
    await click('Editar propuesta');
    expect(field('Objetivos').value).toBe('[Propuesta simulada] Objetivos');
    await click('Cancelar');
    expect(questions()).toEqual([]);
    expect(hasButton('Editar propuesta')).toBe(true);
  });

  it('reemplazar el ítem no reconocido por un grupo lo resuelve al guardar', async () => {
    listFoodGroups.mockResolvedValue([{ id: 'g2', name: 'Bebidas', parentId: null }]);
    const items = [
      { type: 'food', foodId: 'f1', foodName: 'Avena' },
      { type: 'food_group', foodGroupId: 'g1', foodGroupName: 'Frutas' },
      { type: 'food_group', foodGroupId: 'g2', foodGroupName: 'Bebidas' },
    ];
    updatePlan.mockResolvedValue(savedPlan(items));
    await renderEditing();

    await click('Reemplazar Agua');
    await chooseKind('Grupo');
    await type(container.querySelector('select[aria-label="Grupo de alimentos para el plan"]'), 'g2');

    expect(itemNode('Bebidas').textContent).toContain('Grupo');
    expect(container.textContent).not.toContain('No reconocido');
    // Hasta guardar, el bloqueo sigue contado: es de la última versión guardada.
    expect(container.textContent).toContain('1 bloqueante');

    await save();
    expect(updatePlan.mock.calls[0][2].meals[0].options[0].items[2]).toEqual({ type: 'food_group', foodGroupId: 'g2' });
    expect(container.textContent).toContain('0 bloqueantes');
    expect(itemNode('Bebidas').textContent).toBe('BebidasGrupo');
  });

  it('asigna una receta filtrada por el paciente y muestra el bloqueo que devuelve el backend', async () => {
    listRecipes.mockResolvedValue([
      { id: 'r1', name: 'Licuado de banana', availableInCatalog: true, ingredients: [{ food: { name: 'Banana' } }] },
      { id: 'r2', name: 'Tostadas', availableInCatalog: true, ingredients: [{ food: { name: 'Pan' } }] },
    ]);
    await renderEditing();

    await click('Agregar ítem');
    await chooseKind('Receta');
    expect(listRecipes).toHaveBeenCalledWith({ patientId: 'A', mealType: 'breakfast' });
    await type(container.querySelector('input[aria-label="Buscar receta para el plan"]'), 'banana');
    expect(container.textContent).not.toContain('Tostadas');
    await click('Licuado de banana');
    expect(itemNode('Licuado de banana').textContent).toContain('Receta');

    const recipe = { id: 'r1', name: 'Licuado de banana', availableInCatalog: true };
    const items = [...plan.meals[0].options[0].items, { type: 'recipe', recipeId: 'r1', recipe }];
    const blocking = {
      id: 'f9', planId: 'plan-1', optionId: null, optionItemId: 'n3', type: 'direct_condition', severity: 'blocking',
      message: 'Receta Licuado de banana, ingrediente Banana: alergia del paciente (Banana)',
    };
    updatePlan.mockResolvedValue(savedPlan(items, [blocking]));
    await save();

    expect(updatePlan.mock.calls[0][2].meals[0].options[0].items[3]).toEqual({ type: 'recipe', recipeId: 'r1' });
    expect(itemNode('Licuado de banana').textContent).toContain('Bloqueante');
    expect(itemNode('Licuado de banana').textContent).toContain('alergia del paciente (Banana)');
  });

  it('quita un ítem y agrega una opción vacía', async () => {
    updatePlan.mockResolvedValue(savedPlan([]));
    await renderEditing();

    await click('Quitar Avena');
    await click('Agregar opción');
    expect(container.textContent).toContain('Opción 2');
    await save();

    expect(updatePlan.mock.calls[0][2].meals[0].options).toEqual([
      { description: 'Desayuno simple', items: [{ type: 'food_group', foodGroupId: 'g1' }, { type: 'unrecognized', originalText: 'Agua' }] },
      { description: '', items: [] },
    ]);
  });

  it('muestra el error de un texto junto a su campo y el de un ítem arriba de las comidas (T29)', async () => {
    updatePlan.mockRejectedValueOnce(new ApiError({
      status: 400, code: 'VALIDATION_ERROR', message: 'Datos inválidos',
      details: { fields: { introduction: 'No puede superar los 4000 caracteres' } },
    }));
    await renderEditing();

    await type(field('Introducción'), 'Texto ficticio');
    await save();
    expect(field('Introducción').getAttribute('aria-invalid')).toBe('true');
    expect(closest('No puede superar', 'label').textContent).toContain('Introducción');
    expect(container.textContent).toContain('Revisá los campos marcados antes de guardar.');

    const message = 'Opción 1 del desayuno, ítem 1: el alimento está dado de baja';
    updatePlan.mockRejectedValueOnce(new ApiError({
      status: 400, code: 'VALIDATION_ERROR', message, details: { fields: { meals: message } },
    }));
    await save();
    expect(field('Introducción').getAttribute('aria-invalid')).toBe('false');
    expect([...container.querySelectorAll('[role="alert"]')].map((el) => el.textContent)).toContain(message);
    // Un error no saca de la edición ni pierde cambios.
    expect(field('Introducción').value).toBe('Texto ficticio');
    expect(button('Guardar cambios').disabled).toBe(false);
  });

  it('volver a la ficha con cambios sin guardar pide confirmación', async () => {
    stubDialog();
    await renderEditing();

    await type(field('Objetivos'), 'Otros objetivos');
    await click('Volver a la ficha');
    expect(questions()).toEqual(['Hay cambios sin guardar. ¿Salir igual?']);
    await answer('Seguir editando');
    expect(router.state.location.pathname).toBe('/pacientes/A/planes/plan-1');

    await click('Volver a la ficha');
    await answer('Salir');
    expect(router.state.location.pathname).toBe('/pacientes/A');
  });

  it('salir por el menú o con "atrás" pide confirmación con cambios, y no después de guardar (T106)', async () => {
    stubDialog();
    updatePlan.mockResolvedValue({ ...savedPlan(plan.meals[0].options[0].items), objectives: 'Otros objetivos' });
    await render();
    await act(async () => router.navigate('/pacientes/A'));
    await act(async () => router.navigate('/pacientes/A/planes/plan-1'));
    await click('Editar propuesta');

    await type(field('Objetivos'), 'Otros objetivos');
    for (const to of ['/pacientes/A', -1]) {
      await act(async () => router.navigate(to));
      expect(questions()).toEqual(['Hay cambios sin guardar. ¿Salir igual?']);
      await answer('Seguir editando');
      expect(router.state.location.pathname).toBe('/pacientes/A/planes/plan-1');
      expect(field('Objetivos').value).toBe('Otros objetivos');
    }

    await save();
    await act(async () => router.navigate(-1));
    expect(questions()).toEqual([]);
    expect(router.state.location.pathname).toBe('/pacientes/A');
  });
});

describe('citas y recuperación del RAG (T50)', () => {
  // Las citas quedan como traza en el backend: el editor no las muestra.
  const withCitations = {
    ...plan,
    citations: [
      { id: 'c1', field: 'situationalDiagnosis', title: 'Guía alimentaria ficticia', organization: 'Organismo ficticio', year: 2020, page: 12, sentences: ['Oración ficticia.'] },
      { id: 'c2', field: 'contextualRecommendations', title: 'Manual ficticio', organization: 'Organismo ficticio', year: 2018, page: 40, sentences: ['Oración contextual.'] },
    ],
    generation: { ...plan.generation, retrievalStatus: 'ok' },
  };
  const NO_BIBLIOGRAPHY = 'Generado sin bibliografía';
  const EMPTY = 'No hubo fragmentos de la bibliografía que aplicaran';

  it('no muestra las fuentes ni en lectura ni en edición', async () => {
    getPlan.mockResolvedValue(withCitations);
    await render();
    for (const text of ['Guía alimentaria ficticia', 'Manual ficticio', 'Oración ficticia.', 'pág.', 'Fuentes']) {
      expect(container.textContent).not.toContain(text);
    }

    await click('Editar propuesta');
    expect(container.textContent).not.toContain('Guía alimentaria ficticia');
    expect(hasButton('Quitar cita')).toBe(false);
  });

  it('editar un texto y guardar conserva todas las citas', async () => {
    getPlan.mockResolvedValue(withCitations);
    updatePlan.mockResolvedValue({ ...withCitations, situationalDiagnosis: 'Diagnóstico editado' });
    await renderEditing();

    await type(field('Diagnóstico situacional'), 'Diagnóstico editado');
    await save();

    const payload = updatePlan.mock.calls[0][2];
    expect(payload.situationalDiagnosis).toBe('Diagnóstico editado');
    expect(payload.citationIds).toEqual(['c1', 'c2']);
  });

  it.each([
    ['unavailable', NO_BIBLIOGRAPHY],
    ['disabled', NO_BIBLIOGRAPHY],
    ['empty', EMPTY],
  ])('con la recuperación %s avisa que la propuesta no tiene fuentes', async (retrievalStatus, message) => {
    getPlan.mockResolvedValue({ ...plan, generation: { ...plan.generation, retrievalStatus } });
    await render();

    expect(container.textContent).toContain(message);
  });

  it.each([['ok'], [null], [undefined]])('con la recuperación %s no avisa nada', async (retrievalStatus) => {
    getPlan.mockResolvedValue({ ...plan, generation: { ...plan.generation, retrievalStatus } });
    await render();

    expect(container.textContent).not.toContain(NO_BIBLIOGRAPHY);
    expect(container.textContent).not.toContain(EMPTY);
  });
});

// T63: aprobación, vista del aprobado y plan nuevo a partir de otro.
describe('aprobación y versionado del plan (T63)', () => {
  const originalShow = HTMLDialogElement.prototype.showModal;
  const originalClose = HTMLDialogElement.prototype.close;
  // Solo advertencias: se puede aprobar.
  const approvable = { ...plan, findings: [plan.findings[1]] };
  const approvedPlan = {
    ...approvable,
    id: 'plan-1',
    status: 'approved',
    version: 2,
    approvedAt: '2026-12-01T15:30:00Z',
    previousPlan: { id: 'plan-0', version: 1 },
  };

  function dialog() {
    return document.body.querySelector('dialog');
  }

  async function submitDialog() {
    await act(async () => dialog().querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  }

  function dialogSubmit() {
    return [...dialog().querySelectorAll('button')].find((el) => el.type === 'submit');
  }

  beforeEach(() => {
    // jsdom no implementa dialog: se simula su apertura y cierre.
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  });

  // Después del desmontaje del afterEach general, que cierra el diálogo abierto.
  afterAll(() => {
    HTMLDialogElement.prototype.showModal = originalShow;
    HTMLDialogElement.prototype.close = originalClose;
    document.body.style.overflow = '';
  });

  it('con bloqueos, "Aprobar" está deshabilitado y el motivo se ve junto al botón', async () => {
    await render();

    const approve = button('Aprobar');
    expect(approve.disabled).toBe(true);
    const reason = document.getElementById(approve.getAttribute('aria-describedby'));
    expect(reason.textContent).toBe('No se puede aprobar: hay un bloqueo. Corregí la propuesta y guardá los cambios.');
    expect(container.textContent).toContain('Versión 1');
  });

  it('con solo advertencias aprueba desde el diálogo y pasa a la vista del aprobado', async () => {
    getPlan.mockResolvedValue(approvable);
    approvePlan.mockResolvedValue({ ...approvedPlan, previousPlan: null, version: 1 });
    await render();

    expect(button('Aprobar').disabled).toBe(false);
    await click('Aprobar');
    expect(dialog().open).toBe(true);
    expect(dialog().textContent).toContain('Un plan aprobado no se puede modificar');
    expect(dialog().querySelector('input[type="checkbox"]')).toBeNull();
    await submitDialog();

    expect(approvePlan).toHaveBeenCalledWith('A', 'plan-1', { confirmMissingClinicalData: false });
    expect(dialog()).toBeNull();
    // Un solo aviso: el de la aprobación.
    expect(container.querySelector('[role="status"]').textContent).toBe('Plan aprobado.');
    expect(container.querySelector('[role="note"]')).toBeNull();
    expect(container.textContent).toContain('Aprobado el');
    expect(hasButton('Aprobar')).toBe(false);
    expect(hasButton('Editar propuesta')).toBe(false);
  });

  it('sin datos clínicos pide la confirmación de RF-45 antes de aprobar', async () => {
    getPlan.mockResolvedValue(approvable);
    getPatient.mockResolvedValue(patient({ missingClinicalData: true }));
    approvePlan.mockResolvedValue(approvedPlan);
    await render();

    await click('Aprobar');
    const checkbox = dialog().querySelector('input[type="checkbox"]');
    expect(dialog().textContent).toContain('No hay patologías, alergias, intolerancias ni medicación registradas');
    expect(dialogSubmit().disabled).toBe(true);

    await act(async () => checkbox.click());
    expect(dialogSubmit().disabled).toBe(false);
    await submitDialog();

    expect(approvePlan).toHaveBeenCalledWith('A', 'plan-1', { confirmMissingClinicalData: true });
  });

  it('si el backend exige la confirmación, la muestra en el campo y el diálogo sigue abierto', async () => {
    getPlan.mockResolvedValue(approvable);
    approvePlan.mockRejectedValueOnce(new ApiError({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Confirmalo para aprobar el plan.',
      details: { fields: { confirmMissingClinicalData: 'Confirmalo para aprobar el plan.' } },
    }));
    await render();

    await click('Aprobar');
    await submitDialog();

    expect(dialog().open).toBe(true);
    expect(dialog().querySelector('[role="alert"]').textContent).toBe('Confirmalo para aprobar el plan.');
    const checkbox = dialog().querySelector('input[type="checkbox"]');
    await act(async () => checkbox.click());
    expect(dialog().querySelector('input[type="checkbox"]').checked).toBe(true);
  });

  it('si al aprobar el backend encuentra bloqueos, vuelve a leer el plan y muestra el motivo', async () => {
    getPlan.mockResolvedValueOnce(approvable).mockResolvedValueOnce(plan);
    approvePlan.mockRejectedValueOnce(new ApiError({
      status: 409,
      code: 'PLAN_HAS_BLOCKING_FINDINGS',
      message: 'El plan tiene un bloqueo. Corregilo antes de aprobar.',
      details: { blockingCount: 1 },
    }));
    await render();

    await click('Aprobar');
    await submitDialog();

    expect(dialog()).toBeNull();
    expect(getPlan).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[role="alert"]').textContent).toBe('El plan tiene un bloqueo. Corregilo antes de aprobar.');
    expect(button('Aprobar').disabled).toBe(true);
  });

  it('un plan aprobado se muestra en lectura, con su fecha, su versión y su origen', async () => {
    getPlan.mockResolvedValue(approvedPlan);
    await render();

    expect(container.querySelector('h1').textContent).toBe('Plan alimentario');
    expect(container.textContent).toContain('Aprobado');
    expect(container.textContent).toContain('Aprobado el');
    expect(container.textContent).toContain('Versión 2');
    expect(container.textContent).toContain('Creado a partir de la versión 1');
    expect(container.textContent).toContain('Al momento de la aprobación.');
    expect(container.querySelector('[role="note"]')).toBeNull();
    expect(hasButton('Editar propuesta')).toBe(false);
    expect(hasButton('Aprobar')).toBe(false);
    expect(container.querySelectorAll('input, textarea, select')).toHaveLength(0);

    await click('versión 1');
    expect(router.state.location.pathname).toBe('/pacientes/A/planes/plan-0');
  });

  it('"Crear plan nuevo a partir de este" copia el aprobado y abre el plan nuevo', async () => {
    getPlan.mockResolvedValue(approvedPlan);
    copyPlan.mockResolvedValue({ ...approvedPlan, id: 'plan-9', status: 'draft', version: 3 });
    await render();

    await click('Crear plan nuevo a partir de este');

    expect(copyPlan).toHaveBeenCalledWith('A', 'plan-1');
    expect(router.state.location.pathname).toBe('/pacientes/A/planes/plan-9');
  });

  describe('exportar a PDF (T64)', () => {
    const pdf = { blob: new Blob(['%PDF']), fileName: 'plan-alimentario-paciente-ficticio-2026-12-01.pdf' };
    // La sopa cambió después de la aprobación; la tarta, antes.
    const withRecipes = {
      ...approvedPlan,
      meals: [{
        ...plan.meals[0],
        options: [{
          ...plan.meals[0].options[0],
          items: [
            item('i1', { type: 'recipe', recipeId: 'r1', recipe: { id: 'r1', name: 'Tarta ficticia', updatedAt: '2026-11-30T10:00:00Z' } }),
            item('i2', { type: 'recipe', recipeId: 'r2', recipe: { id: 'r2', name: 'Sopa ficticia', updatedAt: '2026-12-02T10:00:00Z' }, order: 2 }),
          ],
        }],
      }],
    };

    function checkbox(label) {
      return [...dialog().querySelectorAll('label')].find((el) => el.textContent === label)?.querySelector('input');
    }

    beforeEach(() => {
      exportPlan.mockReset();
      downloadFile.mockReset();
    });

    it('descarga el PDF con todo incluido por defecto', async () => {
      getPlan.mockResolvedValue(withRecipes);
      exportPlan.mockResolvedValue(pdf);
      await render();

      await click('Exportar PDF');
      expect(checkbox('Incluir las recetas del plan').checked).toBe(true);
      expect(checkbox('Incluir tu nombre en la carátula').checked).toBe(true);
      await submitDialog();

      expect(exportPlan).toHaveBeenCalledWith('A', 'plan-1', { includeRecipes: true, includeNutritionist: true, season: 'auto' });
      expect(downloadFile).toHaveBeenCalledWith(pdf);
      expect(dialog()).toBeNull();
      expect(container.querySelector('[role="status"]').textContent).toBe('PDF descargado.');
    });

    it('avisa qué receta cambió después de aprobar, solo si se incluyen las recetas', async () => {
      getPlan.mockResolvedValue(withRecipes);
      exportPlan.mockResolvedValue(pdf);
      await render();
      await click('Exportar PDF');

      const notice = () => dialog().querySelector('[role="note"]');
      expect(notice().textContent).toContain('Sopa ficticia');
      expect(notice().textContent).not.toContain('Tarta ficticia');

      await act(async () => checkbox('Incluir las recetas del plan').click());
      expect(notice()).toBeNull();
      await act(async () => checkbox('Incluir tu nombre en la carátula').click());
      await type(dialog().querySelector('select'), 'none');
      await submitDialog();

      expect(exportPlan).toHaveBeenCalledWith('A', 'plan-1', { includeRecipes: false, includeNutritionist: false, season: 'none' });
    });

    it('un plan sin recetas no ofrece incluirlas', async () => {
      getPlan.mockResolvedValue(approvedPlan);
      await render();
      await click('Exportar PDF');

      expect(checkbox('Incluir las recetas del plan')).toBeUndefined();
      expect(checkbox('Incluir tu nombre en la carátula')).toBeDefined();
    });

    it('si falla, muestra el error en el diálogo y deja reintentar', async () => {
      getPlan.mockResolvedValue(approvedPlan);
      exportPlan.mockRejectedValue(new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Error interno del servidor' }));
      await render();
      await click('Exportar PDF');
      await submitDialog();

      expect(dialog().textContent).toContain('Error interno del servidor');
      expect(dialogSubmit().disabled).toBe(false);
      expect(downloadFile).not.toHaveBeenCalled();
    });

    it('un borrador no se puede exportar (RF-49)', async () => {
      getPlan.mockResolvedValue(approvable);
      await render();

      expect(hasButton('Exportar PDF')).toBe(false);
    });
  });

  it('un borrador no ofrece crear un plan nuevo a partir de él: se edita', async () => {
    getPlan.mockResolvedValue(approvable);
    await render();

    expect(hasButton('Crear plan nuevo a partir de este')).toBe(false);
    expect(hasButton('Editar propuesta')).toBe(true);
  });

  it('un borrador creado a partir de otro plan no muestra el aviso de generado con IA', async () => {
    getPlan.mockResolvedValue({ ...approvable, version: 3, previousPlan: { id: 'plan-0', version: 2 } });
    await render();

    expect(container.querySelector('[role="note"]')).toBeNull();
    expect(container.textContent).toContain('Creado a partir de la versión 2');
    expect(hasButton('Aprobar')).toBe(true);
  });

  it('mientras se edita no se ofrece aprobar ni copiar', async () => {
    await renderEditing();

    expect(hasButton('Aprobar')).toBe(false);
    expect(hasButton('Crear plan nuevo a partir de este')).toBe(false);
  });
});

