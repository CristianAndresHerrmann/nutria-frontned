// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';
import MainLayout from '../layouts/MainLayout';
import Login from '../pages/Login';
import PatientForm from '../pages/PatientForm';
import { setNutritionist, setToken } from '../api/client';
import { answer, questions, stubDialog } from '../test/confirmDialog';

let root;
let container;
let router;

// Sesión, layout y formulario reales, con cambios sin guardar.
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  stubDialog();
  setToken(`x.${btoa(JSON.stringify({ role: 'nutritionist', exp: Date.now() / 1000 + 60 }))}.x`);
  setNutritionist({ name: 'Profesional Ficticia', email: 'profesional.ficticia@example.test' });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  router = createMemoryRouter([
    { path: '/login', element: <Login /> },
    {
      element: <ProtectedRoute role="nutritionist" />,
      children: [{ element: <MainLayout />, children: [{ path: '/pacientes/nuevo', element: <PatientForm /> }] }],
    },
  ], { initialEntries: ['/pacientes/nuevo'] });
  await act(async () => root.render(<AuthProvider><RouterProvider router={router} /></AuthProvider>));
  const input = container.querySelector('form input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Paciente');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // El formulario está protegido: sin esto, las pruebas de abajo no dirían nada.
  await act(async () => router.navigate('/pacientes'));
  expect(questions()).toHaveLength(1);
});

afterEach(async () => {
  await act(async () => root.unmount());
  router.dispose();
  container.remove();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sesión con cambios sin guardar (T106)', () => {
  it.each([
    ['un 401 del backend', () => window.dispatchEvent(new Event('nutria:unauthorized')), true],
    ['el token vencido', () => vi.advanceTimersByTime(90_000), true],
    ['"Cerrar sesión"', () => [...container.querySelectorAll('header button')].find((el) => el.textContent === 'Cerrar sesión').click(), false],
  ])('%s lleva al login sin preguntar', async (_name, end, expired) => {
    await answer('Seguir editando');
    await act(async () => end());
    expect(questions()).toEqual([]);
    expect(router.state.location.pathname).toBe('/login');
    expect(container.querySelector('h1').textContent).toBe('Iniciar sesión');
    expect(container.textContent.includes('Tu sesión expiró')).toBe(expired);
  });

  it('si vence con la pregunta abierta, el diálogo se cierra y la página queda usable', async () => {
    await act(async () => window.dispatchEvent(new Event('nutria:unauthorized')));
    expect(questions()).toEqual([]);
    expect(router.state.location.pathname).toBe('/login');
    expect(document.body.style.overflow).toBe('');
  });
});
