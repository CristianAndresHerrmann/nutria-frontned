// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import AdminAccounts from './AdminAccounts';
import { createNutritionist, listNutritionists, setNutritionistActive } from '../api/adminNutritionists';

vi.mock('../api/adminNutritionists', () => ({
  createNutritionist: vi.fn(),
  listNutritionists: vi.fn(),
  resetNutritionistPassword: vi.fn(),
  setNutritionistActive: vi.fn(),
}));

const account = (id, name, email, active = true) => ({ id, name, email, active, createdAt: '2026-12-20T12:00:00.000Z' });
const SOFIA = account('a', 'Sofía Ficticia', 'consultorio@example.test');
const MARTIN = account('b', 'Martín Ficticio', 'martin@example.test', false);

let root;
let container;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('confirm', () => true);
  listNutritionists.mockResolvedValue([SOFIA, MARTIN]);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<AdminAccounts />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const rows = () => [...container.querySelectorAll('tbody tr')].map((row) => row.textContent);
const button = (text, scope = container) => [...scope.querySelectorAll('button')].find((node) => node.textContent === text);
const click = (node) => act(async () => node.click());

async function type(input, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const search = (term) => type(container.querySelector('input[type="search"]'), term);

it.each([
  ['el nombre, sin tildes', 'sofia'],
  ['el correo', 'consultorio@'],
])('busca por %s', async (_label, term) => {
  await search(term);

  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toContain('Sofía Ficticia');
  expect(container.textContent).toContain('1 cuenta');
});

it('avisa si ninguna cuenta coincide con la búsqueda', async () => {
  await search('nadie');

  expect(rows()).toEqual([]);
  expect(container.textContent).toContain('No hay cuentas que coincidan con la búsqueda.');
});

it('el alta deja ver la contraseña y muestra la cuenta nueva aunque hubiera una búsqueda', async () => {
  const created = account('c', 'Nueva Ficticia', 'nueva@example.test');
  createNutritionist.mockResolvedValue(created);
  await search('sofia');
  await click(button('+ Nueva cuenta'));

  const [name, email, password] = container.querySelectorAll('form input');
  expect(document.activeElement).toBe(name);
  expect(password.type).toBe('password');
  await click(container.querySelector('button[aria-label="Mostrar contraseña"]'));
  expect(password.type).toBe('text');

  await type(name, created.name);
  await type(email, created.email);
  await type(password, 'ClaveFicticia123');
  await click(button('Crear cuenta'));

  expect(createNutritionist).toHaveBeenCalledWith({ name: created.name, email: created.email, password: 'ClaveFicticia123' });
  expect(rows()).toHaveLength(3);
  expect(rows()[0]).toContain('Nueva Ficticia');
  expect(container.querySelector('[role="status"]').textContent).toBe('Cuenta de Nueva Ficticia creada.');
});

it('un error del alta queda en su campo y se borra al corregirlo', async () => {
  createNutritionist.mockRejectedValue({ message: 'Correo repetido', fields: { email: 'Ya existe una cuenta con ese correo' } });
  await click(button('+ Nueva cuenta'));
  await click(button('Crear cuenta'));
  expect(container.querySelector('form').textContent).toContain('Ya existe una cuenta con ese correo');

  await type(container.querySelector('form input[type="email"]'), 'otro@example.test');
  expect(container.querySelector('form').textContent).not.toContain('Ya existe una cuenta con ese correo');
});

it('desactivar cambia el estado en su lugar y el aviso se puede cerrar', async () => {
  setNutritionistActive.mockResolvedValue({ ...SOFIA, active: false });
  await click(container.querySelector('table button[aria-label="Desactivar la cuenta de Sofía Ficticia"]'));

  expect(setNutritionistActive).toHaveBeenCalledWith('a', false);
  expect(rows()[0]).toContain('Desactivada');
  expect(container.querySelector('[role="status"]').textContent).toBe('Cuenta de Sofía Ficticia desactivada.');
  await click(button('Cerrar'));
  expect(container.querySelector('[role="status"]')).toBeNull();
});
