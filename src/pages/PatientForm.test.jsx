// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import PatientForm from './PatientForm';
import { createPatient, getPatient, updatePatient } from '../api/patients';
import { FIELDS_NOTICE } from '../hooks/useFormErrors';
import { answer, questions, stubDialog } from '../test/confirmDialog';

vi.mock('../api/patients', () => ({ createPatient: vi.fn(), getPatient: vi.fn(), updatePatient: vi.fn() }));

const INCOMPLETE = 'Completá la fecha con el formato DD/MM/AAAA';

let root;
let container;
let router;

// El FormField por su etiqueta, sin el asterisco de obligatorio.
function fieldLabel(label) {
  return [...container.querySelectorAll('label')].find(
    (el) => el.firstChild?.textContent.replace('*', '').trim() === label,
  );
}

function field(label) {
  const node = fieldLabel(label);
  expect(node, `campo ${label}`).toBeDefined();
  return node.querySelector('input, select');
}

async function type(element, value) {
  const prototype = Object.getPrototypeOf(element);
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

async function save() {
  await act(async () => container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubDialog();
  createPatient.mockResolvedValue({ id: 'A' });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  router = createMemoryRouter([
    { path: '/pacientes/nuevo', element: <PatientForm /> },
    { path: '/pacientes/:id', element: <p>Ficha</p> },
    { path: '/pacientes/:id/editar', element: <PatientForm /> },
    { path: '/pacientes', element: <p>Listado</p> },
  ], { initialEntries: ['/pacientes/nuevo'] });
  await act(async () => root.render(<RouterProvider router={router} />));
  await type(field('Nombre'), 'Paciente');
  await type(field('Apellido'), 'Ficticio');
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('volver y cancelar (T104)', () => {
  const click = (text) =>
    act(async () => [...container.querySelectorAll('button')].find((el) => el.textContent === text).click());
  const url = () => `${router.state.location.pathname}${router.state.location.search}`;

  it.each(['Volver', 'Cancelar'])('"%s" en un alta va al listado', async (text) => {
    await click(text);
    await answer('Salir');
    expect(url()).toBe('/pacientes');
  });

  it.each(['Volver', 'Cancelar'])('"%s" al editar va a la ficha, en la pestaña de origen', async (text) => {
    getPatient.mockResolvedValue({ id: 'A', firstName: 'Paciente', lastName: 'Ficticio' });
    await act(async () => router.navigate('/pacientes/A/editar?tab=consultas'));
    await answer('Salir');
    await click(text);
    expect(url()).toBe('/pacientes/A?tab=consultas');
    expect(updatePatient).not.toHaveBeenCalled();
  });

  it('si la ficha no carga, "Volver" también va a la ficha', async () => {
    getPatient.mockRejectedValue(new Error('Sin conexión'));
    await act(async () => router.navigate('/pacientes/A/editar'));
    await answer('Salir');
    await click('Volver');
    expect(url()).toBe('/pacientes/A');
  });
});

describe('cambios sin guardar (T106)', () => {
  const LEAVE = 'Hay cambios sin guardar. ¿Salir igual?';
  const click = (text) =>
    act(async () => [...container.querySelectorAll('button')].find((el) => el.textContent === text).click());

  async function edit() {
    getPatient.mockResolvedValue({ id: 'A', firstName: 'Paciente', lastName: 'Ficticio', referenceWeight: null, goalCategories: [] });
    await act(async () => router.navigate('/pacientes/A/editar'));
    // El alta a medio escribir del beforeEach.
    await answer('Salir');
  }

  it.each([
    ['"Volver"', () => click('Volver')],
    ['"Cancelar"', () => click('Cancelar')],
    ['el menú', () => act(async () => router.navigate('/pacientes'))],
    ['"atrás"', () => act(async () => router.navigate(-1))],
  ])('editar con cambios y salir por %s pregunta, y seguir editando conserva lo escrito', async (_name, leave) => {
    await edit();
    await type(field('Nombre'), 'Otro nombre');
    await leave();
    expect(questions()).toEqual([LEAVE]);
    await answer('Seguir editando');
    expect(router.state.location.pathname).toBe('/pacientes/A/editar');
    expect(field('Nombre').value).toBe('Otro nombre');

    await leave();
    await answer('Salir');
    expect(router.state.location.pathname).not.toBe('/pacientes/A/editar');
  });

  it('sin cambios, o si se deshacen, no pregunta', async () => {
    await edit();
    await type(field('Nombre'), 'Otro nombre');
    await type(field('Nombre'), 'Paciente');
    await click('Volver');
    expect(questions()).toEqual([]);
    expect(router.state.location.pathname).toBe('/pacientes/A');
  });

  it('guardar no pregunta; si falla, los cambios siguen protegidos', async () => {
    await edit();
    await type(field('Nombre'), 'Otro nombre');
    updatePatient.mockRejectedValueOnce(new Error('Sin conexión'));
    await save();
    await click('Volver');
    expect(questions()).toEqual([LEAVE]);
    await answer('Seguir editando');

    updatePatient.mockResolvedValueOnce({ id: 'A' });
    await save();
    expect(questions()).toEqual([]);
    expect(container.textContent).toBe('Ficha');
  });
});

describe('fechas del estado fisiológico (T85)', () => {
  it.each([
    ['pregnancy', 'Desde', 'Fecha probable de parto'],
    ['pregnancy', 'Fecha probable de parto', 'Desde'],
    ['lactation', 'Hasta (opcional)', 'Desde'],
  ])('con %s, "%s" incompleta muestra su error en el campo y no llama al backend', async (state, label, other) => {
    await type(field('Estado'), state);
    await type(field(other), '01/08/2026');
    await type(field(label), '14/03');
    // A medio escribir todavía no es un error: recién al guardar.
    expect(fieldLabel(label).textContent).not.toContain(INCOMPLETE);

    await save();

    expect(fieldLabel(label).textContent).toContain(INCOMPLETE);
    expect(field(label).getAttribute('aria-invalid')).toBe('true');
    expect(fieldLabel(other).textContent).not.toContain(INCOMPLETE);
    expect(container.textContent).toContain(FIELDS_NOTICE);
    expect(createPatient).not.toHaveBeenCalled();
  });

  it('marca juntas todas las fechas incompletas, también la de nacimiento', async () => {
    await type(field('Fecha de nacimiento'), '14/03');
    await type(field('Estado'), 'pregnancy');
    await type(field('Desde'), '01/08');
    await type(field('Fecha probable de parto'), '08/05');

    await save();

    for (const label of ['Fecha de nacimiento', 'Desde', 'Fecha probable de parto']) {
      expect(fieldLabel(label).textContent, label).toContain(INCOMPLETE);
    }
    expect(createPatient).not.toHaveBeenCalled();
  });

  it('una fecha inexistente se advierte apenas se completa', async () => {
    await type(field('Estado'), 'lactation');
    await type(field('Desde'), '30/02/2026');

    expect(fieldLabel('Desde').textContent).toContain('Esa fecha no existe');
  });

  it('corregir la fecha quita el error y guarda en AAAA-MM-DD', async () => {
    await type(field('Estado'), 'pregnancy');
    await type(field('Desde'), '01/08');
    await type(field('Fecha probable de parto'), '08/05/2027');
    await save();

    await type(field('Desde'), '01/08/2026');
    expect(fieldLabel('Desde').textContent).not.toContain(INCOMPLETE);
    await save();

    expect(createPatient).toHaveBeenCalledWith(expect.objectContaining({
      physiologicalState: 'pregnancy',
      physiologicalStateSince: '2026-08-01',
      physiologicalStateUntil: '2027-05-08',
    }));
    expect(container.textContent).toBe('Ficha');
  });

  it('una fecha incompleta que quedó oculta al volver a "Ninguno" no frena el guardado', async () => {
    await type(field('Estado'), 'pregnancy');
    await type(field('Desde'), '14/03');
    await save();
    await type(field('Estado'), '');
    expect(container.textContent).not.toContain(FIELDS_NOTICE);

    await save();

    expect(createPatient).toHaveBeenCalledWith(expect.objectContaining({
      physiologicalState: '',
      physiologicalStateSince: '',
      physiologicalStateUntil: '',
    }));
  });
});
