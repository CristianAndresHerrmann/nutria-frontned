// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import PatientDetail from './PatientDetail';
import { getPatient } from '../api/patients';
import { createCondition, listConditions } from '../api/patientConditions';
import { createConsultation, listConsultations } from '../api/patientConsultations';
import { listFoodGroups, listPathologies } from '../api/catalogs';
import { answer, questions, stubDialog } from '../test/confirmDialog';

vi.mock('../api/patients', () => ({ getPatient: vi.fn() }));
vi.mock('../api/patientConditions', () => ({ listConditions: vi.fn(), createCondition: vi.fn(), updateCondition: vi.fn(), deleteCondition: vi.fn() }));
vi.mock('../api/patientConsultations', () => ({ listConsultations: vi.fn(), createConsultation: vi.fn() }));
vi.mock('../api/catalogs', () => ({ listFoodGroups: vi.fn(), listFoods: vi.fn(), listPathologies: vi.fn() }));

const LEAVE = 'Hay cambios sin guardar. ¿Salir igual?';
const DISCARD = 'Hay cambios sin guardar. ¿Descartarlos?';

// Con los formularios reales; PatientDetail.test.jsx los reemplaza por simulados.
const forms = [
  { tab: 'consultas', add: '+ Nueva consulta', title: 'Nueva consulta', create: createConsultation },
  { tab: 'clinica', add: '+ Agregar condición', title: 'Nueva condición', create: createCondition },
];

let root;
let container;
let router;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubDialog();
  getPatient.mockResolvedValue({ id: 'A', firstName: 'Paciente', lastName: 'Ficticio', age: 30, registrationComplete: true, updatedAt: '2026-01-01T00:00:00Z' });
  listConditions.mockResolvedValue([]);
  listConsultations.mockResolvedValue([]);
  listFoodGroups.mockResolvedValue([]);
  listPathologies.mockResolvedValue([]);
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

async function open({ tab, add }) {
  router = createMemoryRouter([
    { path: '/pacientes/:id', element: <PatientDetail /> },
    { path: '/pacientes', element: <p>Listado</p> },
  ], { initialEntries: ['/pacientes', `/pacientes/A?tab=${tab}`] });
  await act(async () => root.render(<RouterProvider router={router} />));
  await click(add);
}

async function click(text) {
  const button = [...container.querySelectorAll('button')].find((el) => el.textContent === text);
  expect(button, `botón ${text}`).toBeDefined();
  await act(async () => button.click());
}

const observations = () =>
  [...container.querySelectorAll('label')].find((el) => el.firstChild.textContent.trim() === 'Observaciones').querySelector('textarea');

async function write(value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(observations(), value);
    observations().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const isOpen = ({ title }) => [...container.querySelectorAll('form h3')].some((el) => el.textContent === title);

describe.each(forms)('$title en la ficha (T106)', (form) => {
  it('con cambios, cambiar de pestaña pregunta: seguir editando conserva lo escrito y salir la cambia', async () => {
    await open(form);
    await write('Texto ficticio');
    await click('Resumen');
    expect(questions()).toEqual([LEAVE]);
    await answer('Seguir editando');
    expect(router.state.location.search).toBe(`?tab=${form.tab}`);
    expect(observations().value).toBe('Texto ficticio');

    await click('Resumen');
    await answer('Salir');
    expect(router.state.location.search).toBe('');
    expect(isOpen(form)).toBe(false);
  });

  it('"atrás" del navegador también pregunta', async () => {
    await open(form);
    await write('Texto ficticio');
    await act(async () => router.navigate(-1));
    expect(questions()).toEqual([LEAVE]);
    await answer('Seguir editando');
    expect(observations().value).toBe('Texto ficticio');
  });

  it('sin cambios, o si se deshacen, no pregunta', async () => {
    await open(form);
    await write('Texto ficticio');
    await write('');
    await click('Resumen');
    expect(questions()).toEqual([]);
    expect(isOpen(form)).toBe(false);
  });

  it('"Cancelar" pregunta antes de descartar, solo con cambios', async () => {
    await open(form);
    await click('Cancelar');
    expect(questions()).toEqual([]);
    expect(isOpen(form)).toBe(false);

    await click(form.add);
    await write('Texto ficticio');
    await click('Cancelar');
    expect(questions()).toEqual([DISCARD]);
    await answer('Seguir editando');
    expect(observations().value).toBe('Texto ficticio');

    await click('Cancelar');
    await answer('Descartar');
    expect(isOpen(form)).toBe(false);
  });

  it('después de guardar no pregunta', async () => {
    form.create.mockResolvedValue({ id: 'nueva' });
    await open(form);
    await write('Texto ficticio');
    await act(async () => container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(form.create).toHaveBeenCalledTimes(1);
    await click('Resumen');
    expect(questions()).toEqual([]);
    expect(router.state.location.search).toBe('');
  });
});

it('una fila de hábito vacía no cuenta como cambio (T106)', async () => {
  await open(forms[0]);
  await click('+ Agregar hábito');
  await click('Resumen');
  expect(questions()).toEqual([]);
});
