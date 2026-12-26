// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import Home from './Home';
import { listPatients } from '../api/patients';
import { ListFiltersProvider, useListFilters } from '../context/ListFiltersContext';

vi.mock('../api/patients', () => ({ listPatients: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ nutritionist: { name: 'Profesional Ficticia' } }) }));

const patients = (count) => Array.from({ length: count }, (_, index) => ({
  id: `p${index}`, firstName: 'Paciente', lastName: `Ficticio ${index}`, goal: null, updatedAt: '2026-12-20T12:00:00.000Z',
}));

let root;
let container;
let router;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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

function Listado() {
  const [{ search }, setFilters] = useListFilters('patients', { search: '' });
  return <button onClick={() => setFilters({ search: 'perez' })}>{`búsqueda:${search}`}</button>;
}

async function render(initial = '/') {
  router = createMemoryRouter([
    { path: '/', element: <Home /> },
    { path: '/pacientes', element: <Listado /> },
  ], { initialEntries: [initial] });
  await act(async () => root.render(<ListFiltersProvider><RouterProvider router={router} /></ListFiltersProvider>));
}

const button = (text) => [...container.querySelectorAll('button')].find((el) => el.textContent.startsWith(text));

it('muestra los tres más recientes y el enlace dice cuántos hay en total', async () => {
  listPatients.mockResolvedValue(patients(5));
  await render();
  expect(container.querySelectorAll('li')).toHaveLength(3);
  expect(container.textContent).not.toContain('Total de pacientes');
  expect(button('Ver los 5 pacientes')).toBeDefined();
});

it('"Ver los N pacientes" abre la lista completa, sin una búsqueda anterior', async () => {
  listPatients.mockResolvedValue(patients(5));
  await render('/pacientes');
  await act(async () => button('búsqueda:').click());
  await act(async () => router.navigate('/'));
  await act(async () => button('Ver los 5 pacientes').click());
  expect(router.state.location.pathname).toBe('/pacientes');
  expect(container.textContent).toBe('búsqueda:');
});

it.each([[0, false], [1, true]])('con %i pacientes no arma un plural incorrecto', async (count, hasLink) => {
  listPatients.mockResolvedValue(patients(count));
  await render();
  expect(Boolean(button('Ver pacientes'))).toBe(hasLink);
  expect(button('Ver los')).toBeUndefined();
});

it('con un error permite reintentar', async () => {
  listPatients.mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce(patients(2));
  await render();
  expect(container.querySelector('[role="alert"]').textContent).toBe('Sin conexión');
  await act(async () => button('Reintentar').click());
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelectorAll('li')).toHaveLength(2);
});
