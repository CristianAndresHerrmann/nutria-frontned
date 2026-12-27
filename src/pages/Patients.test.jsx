// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import Patients from './Patients';
import { ListFiltersProvider, useClearListFilters } from '../context/ListFiltersContext';
import { listPatients } from '../api/patients';

vi.mock('../api/patients', () => ({ listPatients: vi.fn() }));

const patient = (id, firstName, lastName) => ({
  id, firstName, lastName, age: 30, goal: null, registrationComplete: true, updatedAt: '2026-12-20T12:00:00.000Z',
});

let root;
let container;
let router;

function Layout() {
  const clear = useClearListFilters();
  return <><button onClick={clear}>Menú</button><Outlet /></>;
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  listPatients.mockResolvedValue([patient('a', 'Sofía', 'Pérez Ficticia'), patient('b', 'Martín', 'Gómez Ficticio')]);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  router = createMemoryRouter([
    { element: <ListFiltersProvider><Layout /></ListFiltersProvider>, children: [
      { path: '/pacientes', element: <Patients /> },
      { path: '/pacientes/:id', element: <p>Ficha</p> },
    ] },
  ], { initialEntries: ['/pacientes'] });
  await act(async () => root.render(<RouterProvider router={router} />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  vi.unstubAllGlobals();
});

async function search(term) {
  const input = container.querySelector('input[type="search"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, term);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const rows = () => [...container.querySelectorAll('tbody tr')].map((row) => row.textContent);

it.each(['sofia', 'perez sofia'])('"%s" encuentra a Sofía Pérez y a nadie más', async (term) => {
  expect(rows()).toHaveLength(2);

  await search(term);

  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toContain('Sofía Pérez Ficticia');
});

it('el contador muestra los resultados de la búsqueda, no el total (T104)', async () => {
  expect(container.textContent).toContain('2 pacientes');
  await search('sofia');
  expect(container.textContent).toContain('1 paciente');
  expect(container.textContent).not.toContain('2 pacientes');
});

it('conserva la búsqueda al volver de una ficha y la borra al entrar por el menú (T104)', async () => {
  await search('sofia');
  await act(async () => container.querySelector('tbody button').click());
  expect(router.state.location.pathname).toBe('/pacientes/a');
  await act(async () => router.navigate('/pacientes'));
  expect(container.querySelector('input[type="search"]').value).toBe('sofia');
  expect(rows()).toHaveLength(1);
  expect(router.state.location.search).toBe('');

  await act(async () => [...container.querySelectorAll('button')].find((el) => el.textContent === 'Menú').click());
  expect(container.querySelector('input[type="search"]').value).toBe('');
  expect(rows()).toHaveLength(2);
});

it('sin coincidencias lo avisa', async () => {
  await search('nadie');

  expect(container.textContent).toContain('No hay pacientes que coincidan con la búsqueda.');
});
