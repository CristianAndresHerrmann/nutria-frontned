// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import Patients from './Patients';
import { listPatients } from '../api/patients';

vi.mock('../api/patients', () => ({ listPatients: vi.fn() }));

const patient = (id, firstName, lastName) => ({
  id, firstName, lastName, age: 30, goal: null, registrationComplete: true, updatedAt: '2026-12-20T12:00:00.000Z',
});

let root;
let container;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  listPatients.mockResolvedValue([patient('a', 'Sofía', 'Pérez Ficticia'), patient('b', 'Martín', 'Gómez Ficticio')]);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<MemoryRouter><Patients /></MemoryRouter>));
});

afterEach(async () => {
  await act(async () => root.unmount());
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

it('sin coincidencias lo avisa', async () => {
  await search('nadie');

  expect(container.textContent).toContain('No hay pacientes que coincidan con la búsqueda.');
});
