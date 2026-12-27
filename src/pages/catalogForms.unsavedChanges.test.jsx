// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import FoodForm from './FoodForm';
import RecipeForm from './RecipeForm';
import RecommendationForm from './RecommendationForm';
import AdminFoodForm from './AdminFoodForm';
import AdminPathologies from './AdminPathologies';
import { createFood, listFoodGroups, listPathologies } from '../api/catalogs';
import { getRecipe, updateRecipe } from '../api/recipes';
import { getRecommendation, updateRecommendation } from '../api/recommendations';
import { getAdminFood, listAdminFoodGroups, listAdminPathologies, updateAdminFood, updatePathology } from '../api/adminCatalog';
import { answer, questions, stubDialog } from '../test/confirmDialog';

vi.mock('../api/catalogs', () => ({ createFood: vi.fn(), listFoodGroups: vi.fn(), listFoods: vi.fn(), listPathologies: vi.fn() }));
vi.mock('../api/recipes', () => ({ createRecipe: vi.fn(), getRecipe: vi.fn(), updateRecipe: vi.fn() }));
vi.mock('../api/recommendations', () => ({ createRecommendation: vi.fn(), getRecommendation: vi.fn(), updateRecommendation: vi.fn() }));
vi.mock('../api/adminCatalog', () => ({
  createCommonFood: vi.fn(), getAdminFood: vi.fn(), listAdminFoodGroups: vi.fn(), updateAdminFood: vi.fn(),
  createPathology: vi.fn(), listAdminPathologies: vi.fn(), updatePathology: vi.fn(),
}));

const recipe = {
  id: '1', name: 'Receta ficticia', own: true, cookingMethod: null, timeMinutes: 20, purchasePlace: null, mealTypes: ['lunch'],
  ingredients: [{ food: { id: 'f1', name: 'Avena', active: true }, quantityDescription: null }],
  preparation: null, finalNote: null, availableInCatalog: true,
};
const pathology = { id: '1', name: 'Patología ficticia', description: null };

// `savedTo`: a dónde lleva guardar; null si el formulario se cierra en la misma página.
const screens = [
  { name: 'alimento', element: <FoodForm />, save: createFood, savedTo: '/catalogos/alimentos' },
  { name: 'receta', element: <RecipeForm />, save: updateRecipe, savedTo: '/catalogos/recetas/1' },
  { name: 'recomendación', element: <RecommendationForm />, save: updateRecommendation, savedTo: '/catalogos/recomendaciones' },
  { name: 'alimento del administrador', element: <AdminFoodForm />, save: updateAdminFood, savedTo: '/admin/catalogo/alimentos' },
  { name: 'patología del administrador', element: <AdminPathologies />, save: updatePathology, savedTo: null },
];

let root;
let container;
let router;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubDialog();
  listFoodGroups.mockResolvedValue([]);
  listPathologies.mockResolvedValue([]);
  listAdminFoodGroups.mockResolvedValue([]);
  listAdminPathologies.mockResolvedValue([pathology]);
  getRecipe.mockResolvedValue(recipe);
  getRecommendation.mockResolvedValue({ id: '1', own: true, pathologyId: 'p1', title: 'Título', text: 'Texto', active: true });
  getAdminFood.mockResolvedValue({ id: '1', name: 'Avena', foodGroupId: 'g1', categories: ['cereal'], common: true, active: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function open({ element, savedTo }) {
  router = createMemoryRouter([
    { path: '/form/:id', element },
    { path: '*', element: <p>Otra pantalla</p> },
  ], { initialEntries: ['/form/1'] });
  await act(async () => root.render(<RouterProvider router={router} />));
  // La patología se edita dentro de su listado.
  if (!savedTo) {
    await act(async () => [...container.querySelectorAll('button')].find((el) => el.textContent === 'Editar').click());
  }
}

const textField = () => container.querySelector('form input:not([type="checkbox"])');

async function write() {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(textField(), 'Otro nombre');
    textField().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const leave = () => act(async () => router.navigate('/menu'));
const path = () => router.state.location.pathname;

describe.each(screens)('formulario de $name (T106)', (screen) => {
  it('salir con cambios pregunta: seguir editando conserva lo escrito y salir navega', async () => {
    await open(screen);
    await write();
    await leave();
    expect(questions()).toEqual(['Hay cambios sin guardar. ¿Salir igual?']);
    await answer('Seguir editando');
    expect(path()).toBe('/form/1');
    expect(textField().value).toBe('Otro nombre');

    await leave();
    await answer('Salir');
    expect(path()).toBe('/menu');
  });

  it('salir sin cambios no pregunta', async () => {
    await open(screen);
    expect(textField()).not.toBeNull();
    await leave();
    expect(questions()).toEqual([]);
    expect(path()).toBe('/menu');
  });

  it('guardar no pregunta', async () => {
    screen.save.mockResolvedValue({ ...pathology });
    await open(screen);
    await write();
    await act(async () => container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(screen.save).toHaveBeenCalledTimes(1);
    if (screen.savedTo) expect(path()).toBe(screen.savedTo);
    else await leave();
    expect(questions()).toEqual([]);
  });
});

it('duplicar una receta sin tocar la copia no pregunta (T106)', async () => {
  router = createMemoryRouter([
    { path: '/nueva', element: <RecipeForm /> },
    { path: '*', element: <p>Otra pantalla</p> },
  ], { initialEntries: ['/nueva?base=1'] });
  await act(async () => root.render(<RouterProvider router={router} />));
  expect(textField().value).toBe('Receta ficticia (copia)');
  await leave();
  expect(questions()).toEqual([]);
  expect(path()).toBe('/menu');
});

it('"Cancelar" de un ítem del administrador pregunta antes de descartar (T106)', async () => {
  await open(screens.at(-1));
  await write();
  const cancel = () => act(async () => [...container.querySelectorAll('button')].find((el) => el.textContent === 'Cancelar').click());
  await cancel();
  expect(questions()).toEqual(['Hay cambios sin guardar. ¿Descartarlos?']);
  await answer('Seguir editando');
  expect(textField().value).toBe('Otro nombre');
  await cancel();
  await answer('Descartar');
  expect(container.querySelector('form')).toBeNull();
});
