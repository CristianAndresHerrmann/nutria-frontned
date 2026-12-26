// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import Foods from './Foods';
import { listFoodGroups, listFoods } from '../api/catalogs';

vi.mock('../api/catalogs', () => ({ listFoodGroups: vi.fn(), listFoods: vi.fn() }));

const GROUP = { id: 'g', name: 'Frutos secos', parentId: null };
const food = (id, name, own) => ({ id, name, own, active: true, foodGroupId: 'g', foodGroup: GROUP, categories: ['healthy_fat'] });

let root;
let container;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  listFoodGroups.mockResolvedValue([GROUP]);
  listFoods.mockResolvedValue([food('a', 'Maní', false), food('b', 'Pasta de maní ficticia', true)]);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<MemoryRouter><Foods /></MemoryRouter>));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

// La tabla y las tarjetas del celular salen de las mismas columnas.
it.each(['tbody tr', 'article'])('distingue los alimentos comunes de los propios (%s)', (selector) => {
  const [common, own] = [...container.querySelectorAll(selector)].map((row) => row.textContent);

  expect(common).toContain('Maní');
  expect(common).toContain('Común');
  expect(common).not.toContain('Propio');
  expect(own).toContain('Pasta de maní ficticia');
  expect(own).toContain('Propio');
  expect(own).not.toContain('Común');
});
