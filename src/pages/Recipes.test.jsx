// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import Recipes from './Recipes';
import { listRecipes } from '../api/recipes';
import { ListFiltersProvider } from '../context/ListFiltersContext';

vi.mock('../api/recipes', () => ({ listRecipes: vi.fn(), setRecipeAvailability: vi.fn() }));

const recipe = (id, name, fields) => ({
  id, name, own: true, availableInCatalog: true, mealTypes: ['lunch'], ingredients: [], timeMinutes: null, ...fields,
});

let root;
let container;
let router;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  listRecipes.mockResolvedValue([recipe('r1', 'Guiso ficticio'), recipe('r2', 'Tarta ficticia', { availableInCatalog: false })]);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  router = createMemoryRouter([
    { path: '/catalogos/recetas', element: <Recipes /> },
    { path: '/catalogos/recetas/:id', element: <p>Receta</p> },
  ], { initialEntries: ['/catalogos/recetas'] });
  await act(async () => root.render(<ListFiltersProvider><RouterProvider router={router} /></ListFiltersProvider>));
});

afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const rows = () => [...container.querySelectorAll('tbody tr')].map((row) => row.textContent);

it('marca "Dada de baja", como el resto de los catálogos', () => {
  expect(rows()[0]).not.toContain('Dada de baja');
  expect(rows()[1]).toContain('Dada de baja');
  expect(container.textContent).toContain('Mostrar dadas de baja');
  expect(container.textContent).not.toMatch(/no disponible/i);
});

it('conserva la búsqueda y los filtros al volver de una receta', async () => {
  const set = (element, prototype, value, event) => act(async () => {
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
    element.dispatchEvent(new Event(event, { bubbles: true }));
  });
  await set(container.querySelector('input[type="search"]'), HTMLInputElement.prototype, 'tarta', 'input');
  await set(container.querySelector('select'), HTMLSelectElement.prototype, 'lunch', 'change');
  await act(async () => container.querySelector('input[type="checkbox"]').click());
  expect(rows()).toHaveLength(1);

  await act(async () => container.querySelector('tbody button').click());
  expect(router.state.location.pathname).toBe('/catalogos/recetas/r2');
  await act(async () => router.navigate('/catalogos/recetas'));

  expect(container.querySelector('input[type="search"]').value).toBe('tarta');
  expect(container.querySelector('select').value).toBe('lunch');
  expect(container.querySelector('input[type="checkbox"]').checked).toBe(true);
  expect(listRecipes).toHaveBeenLastCalledWith({ mealType: 'lunch', includeUnavailable: true });
  expect(rows()).toHaveLength(1);
});
