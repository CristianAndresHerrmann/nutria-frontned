// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StrictMode, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Link, createMemoryRouter, RouterProvider, useNavigate } from 'react-router-dom';
import { useUnsavedChanges } from './useUnsavedChanges';
import { answer, questions, stubDialog } from '../test/confirmDialog';

const LEAVE = 'Hay cambios sin guardar. ¿Salir igual?';
const DISCARD = 'Hay cambios sin guardar. ¿Descartarlos?';

let root;
let container;
let router;

function Form() {
  const [hasChanges, setHasChanges] = useState(false);
  const { unsavedDialog, allowLeave, confirmDiscard } = useUnsavedChanges(hasChanges);
  const navigate = useNavigate();
  return (
    <div>
      <button onClick={() => setHasChanges(true)}>Cambiar</button>
      <button onClick={() => { allowLeave(); navigate('/destino'); }}>Guardar</button>
      <button onClick={() => confirmDiscard(() => setHasChanges(false))}>Descartar</button>
      <button onClick={() => setHasChanges(false)}>Terminar guardado</button>
      <Link to="/destino">Menú</Link>
      {unsavedDialog}
    </div>
  );
}

// StrictMode, como en main.jsx: monta dos veces el diálogo.
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubDialog();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  router = createMemoryRouter([
    { path: '/anterior', element: <p>Anterior</p> },
    { path: '/form', element: <Form /> },
    { path: '/destino', element: <p>Destino</p> },
    { path: '/login', element: <p>Login</p> },
  ], { initialEntries: ['/anterior', '/form?tab=a'] });
  await act(async () => root.render(<StrictMode><RouterProvider router={router} /></StrictMode>));
});

afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  vi.unstubAllGlobals();
});

const click = (text) =>
  act(async () => [...container.querySelectorAll('button, a')].find((el) => el.textContent === text).click());
const go = (to) => act(async () => router.navigate(to));
const url = () => `${router.state.location.pathname}${router.state.location.search}`;

function reload() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
}

describe('useUnsavedChanges (T106)', () => {
  const exits = [
    ['un enlace', () => click('Menú'), '/destino'],
    ['"atrás"', () => go(-1), '/anterior'],
    ['otra query (una pestaña)', () => go('/form?tab=b'), '/form?tab=b'],
  ];

  it.each(exits)('con cambios, %s pregunta: seguir editando deja todo igual y salir navega', async (_name, leave, target) => {
    await click('Cambiar');
    await leave();
    expect(questions()).toEqual([LEAVE]);
    expect(url()).toBe('/form?tab=a');
    await answer('Seguir editando');
    expect(questions()).toEqual([]);
    expect(url()).toBe('/form?tab=a');

    // Haber cancelado no desactiva el aviso.
    await leave();
    expect(questions()).toEqual([LEAVE]);
    await answer('Salir');
    expect(questions()).toEqual([]);
    expect(url()).toBe(target);
  });

  it.each([
    ['Escape', (dialog) => dialog.dispatchEvent(new Event('cancel', { cancelable: true }))],
    ['un cierre del navegador', (dialog) => dialog.close()],
  ])('%s equivale a seguir editando, y se vuelve a preguntar', async (_name, close) => {
    await click('Cambiar');
    await click('Menú');
    await act(async () => close(document.querySelector('dialog')));
    expect(questions()).toEqual([]);
    expect(url()).toBe('/form?tab=a');
    await click('Menú');
    expect(questions()).toEqual([LEAVE]);
  });

  it('si un guardado termina con la pregunta abierta, se cierra y no vuelve sola', async () => {
    await click('Cambiar');
    await click('Menú');
    await click('Terminar guardado');
    expect(questions()).toEqual([]);
    await click('Cambiar');
    expect(questions()).toEqual([]);
    expect(url()).toBe('/form?tab=a');
  });

  it.each(exits)('sin cambios, %s no pregunta', async (_name, leave, target) => {
    await leave();
    expect(questions()).toEqual([]);
    expect(url()).toBe(target);
  });

  it('no pregunta al navegar a la misma URL ni al ir al login', async () => {
    await click('Cambiar');
    await go('/form?tab=a');
    await go('/login');
    expect(questions()).toEqual([]);
    expect(url()).toBe('/login');
  });

  it('después de guardar sale sin preguntar', async () => {
    await click('Cambiar');
    await click('Guardar');
    expect(questions()).toEqual([]);
    expect(url()).toBe('/destino');
  });

  it('recargar o cerrar avisa solo con cambios, y deja de avisar al salir', async () => {
    expect(reload().defaultPrevented).toBe(false);
    await click('Cambiar');
    expect(reload().defaultPrevented).toBe(true);
    await click('Guardar');
    expect(reload().defaultPrevented).toBe(false);
  });

  it('descartar pregunta solo con cambios', async () => {
    await click('Descartar');
    expect(questions()).toEqual([]);
    await click('Cambiar');
    await click('Descartar');
    expect(questions()).toEqual([DISCARD]);
    await answer('Seguir editando');
    expect(reload().defaultPrevented).toBe(true);
    await click('Descartar');
    await answer('Descartar');
    expect(questions()).toEqual([]);
    expect(reload().defaultPrevented).toBe(false);
  });
});
