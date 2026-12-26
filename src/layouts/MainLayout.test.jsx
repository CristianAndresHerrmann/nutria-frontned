// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import MainLayout from './MainLayout';
import { useAuth } from '../context/AuthContext';
import { useListFilters } from '../context/ListFiltersContext';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));

let container;
let root;
let router;
const originalShow = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;
const logout = vi.fn();

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom no implementa dialog: se simula su apertura/cierre. La contención
  // nativa del foco y el backdrop real se comprueban en navegador.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  useAuth.mockReturnValue({ logout, role: 'nutritionist', nutritionist: { name: 'Profesional Ficticia', email: 'profesional.ficticia@example.test' } });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  router?.dispose();
  container.remove();
  HTMLDialogElement.prototype.showModal = originalShow;
  HTMLDialogElement.prototype.close = originalClose;
  document.body.style.overflow = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Listado() {
  const [{ search }, setFilters] = useListFilters('prueba', { search: '' });
  return <button data-listado onClick={() => setFilters({ search: 'perez' })}>{`búsqueda:${search}`}</button>;
}

async function render(role = 'nutritionist') {
  useAuth.mockReturnValue({ logout, role, nutritionist: { name: 'Profesional Ficticia', email: 'profesional.ficticia@example.test' } });
  router = createMemoryRouter([
    { element: <MainLayout />, children: [{ path: '*', element: <Listado /> }] },
    { path: '/login', element: <p>Login</p> },
  ], { initialEntries: [role === 'admin' ? '/admin/cuentas' : '/'] });
  await act(async () => root.render(<RouterProvider router={router} />));
}

const menuButton = () => container.querySelector('[aria-controls="mobile-navigation"]');
const panel = () => container.querySelector('dialog');
const logoutButtons = (node) => [...node.querySelectorAll('button')].filter((el) => el.textContent === 'Cerrar sesión');
async function open() {
  menuButton().focus();
  await act(async () => menuButton().click());
}

// Las dos variantes están en el DOM y CSS elige una: header desde lg, panel debajo.
describe('identidad y cierre de sesión (T104)', () => {
  it.each([['nutritionist', 'Nutricionista'], ['admin', 'Administrador']])(
    'están completos una vez en el header y una en el panel, no en el sidebar: %s',
    async (role, label) => {
      await render(role);
      const header = container.querySelector('header');
      for (const node of [header, panel()]) {
        for (const text of ['Profesional Ficticia', 'profesional.ficticia@example.test', label]) {
          expect(node.textContent.split(text), text).toHaveLength(2);
        }
        expect(logoutButtons(node)).toHaveLength(1);
      }
      const sidebar = container.querySelector('aside');
      expect(sidebar.textContent).not.toContain('Profesional Ficticia');
      expect(logoutButtons(sidebar)).toHaveLength(0);

      await act(async () => logoutButtons(header)[0].click());
      expect(logout).toHaveBeenCalled();
      expect(router.state.location.pathname).toBe('/login');
    },
  );

  it('no antepone "Lic.", no repite el título de la página ni anuncia funciones futuras', async () => {
    await render();
    expect(container.textContent).not.toContain('Lic.');
    expect(container.querySelector('header').textContent).not.toContain('Inicio');
    expect(container.textContent).not.toMatch(/Próximamente|Pronto/);
  });
});

describe('filtros de los listados (T104)', () => {
  const list = () => container.querySelector('[data-listado]');

  it('se conservan al navegar y se borran desde los enlaces del menú', async () => {
    await render();
    await act(async () => list().click());
    await act(async () => router.navigate('/otra'));
    expect(list().textContent).toBe('búsqueda:perez');
    await act(async () => container.querySelector('aside a[href="/pacientes"]').click());
    expect(router.state.location.pathname).toBe('/pacientes');
    expect(list().textContent).toBe('búsqueda:');
  });

  it('se borran al cerrar la sesión', async () => {
    await render();
    await act(async () => list().click());
    await act(async () => logoutButtons(container.querySelector('header'))[0].click());
    await act(async () => router.navigate('/'));
    expect(list().textContent).toBe('búsqueda:');
  });
});

describe('navegación móvil', () => {
  it('abre con foco en el panel, anuncia el estado y restaura scroll y foco', async () => {
    document.body.style.overflow = 'auto';
    await render();
    await open();
    expect(panel().open).toBe(true);
    expect(document.activeElement).toBe(panel());
    expect(menuButton().getAttribute('aria-expanded')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');
    await act(async () => panel().querySelector('[aria-label="Cerrar menú"]').click());
    expect(panel().open).toBe(false);
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menuButton());
    expect(document.body.style.overflow).toBe('auto');
  });

  it('cierra con la cancelación nativa de Escape y al tocar el overlay', async () => {
    await render();
    await open();
    await act(async () => panel().dispatchEvent(new Event('cancel', { cancelable: true })));
    expect(panel().open).toBe(false);
    await open();
    await act(async () => panel().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 350 })));
    expect(panel().open).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('cierra al navegar, incluso al seleccionar la ruta actual', async () => {
    await render();
    await open();
    await act(async () => panel().querySelector('a[href="/"]').click());
    expect(panel().open).toBe(false);
    await open();
    await act(async () => router.navigate('/pacientes'));
    expect(panel().open).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it.each(['nutritionist', 'admin'])('conserva identidad, navegación por rol y logout: %s', async (role) => {
    await render(role);
    await open();
    expect(panel().textContent).toContain('Profesional Ficticia');
    expect(panel().textContent).toContain('profesional.ficticia@example.test');
    if (role === 'admin') {
      expect(panel().textContent).toContain('Administrador');
      expect(panel().querySelector('a[href="/admin/cuentas"]')).not.toBeNull();
      expect(panel().querySelector('a[href="/admin/catalogo"]')).not.toBeNull();
      expect(panel().querySelector('a[href="/pacientes"]')).toBeNull();
    } else {
      expect(panel().textContent).toContain('Nutricionista');
      expect(panel().querySelectorAll('a')).toHaveLength(3);
    }
    await act(async () => logoutButtons(panel())[0].click());
    expect(logout).toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/login');
    expect(document.body.style.overflow).toBe('');
  });

  it('libera el scroll al pasar a escritorio o desmontarse', async () => {
    await render();
    await open();
    await act(async () => window.dispatchEvent(new Event('resize')));
    expect(panel().open).toBe(false);
    expect(document.body.style.overflow).toBe('');
    await open();
    await act(async () => router.navigate('/login'));
    expect(document.body.style.overflow).toBe('');
  });
});
