import { describe, expect, it } from 'vitest';
import { homePathFor, isPathAllowedFor, resolvePostLoginPath } from './roleRoutes';

describe('homePathFor', () => {
  it('lleva al administrador a /admin y al nutricionista a su inicio', () => {
    expect(homePathFor('admin')).toBe('/admin');
    expect(homePathFor('nutritionist')).toBe('/');
  });
});

describe('isPathAllowedFor', () => {
  it.each([
    ['admin', '/admin', true],
    ['admin', '/admin/cuentas', true],
    ['admin', '/pacientes', false],
    ['admin', '/', false],
    ['admin', '/administracion', false],
    ['nutritionist', '/pacientes/1', true],
    ['nutritionist', '/', true],
    ['nutritionist', '/admin', false],
    ['nutritionist', '/admin/cuentas', false],
    [null, '/', false],
  ])('%s en %s → %s', (role, pathname, expected) => {
    expect(isPathAllowedFor(role, pathname)).toBe(expected);
  });
});

describe('resolvePostLoginPath', () => {
  it('vuelve a la ruta que se quería abrir si es del rol que entró', () => {
    expect(resolvePostLoginPath('nutritionist', { pathname: '/pacientes/1', search: '' })).toBe('/pacientes/1');
    expect(resolvePostLoginPath('admin', { pathname: '/admin/cuentas' })).toBe('/admin/cuentas');
  });

  it('conserva la query, y el rol se controla solo con la ruta (T104)', () => {
    expect(resolvePostLoginPath('nutritionist', { pathname: '/pacientes/1', search: '?tab=planes' })).toBe('/pacientes/1?tab=planes');
    expect(resolvePostLoginPath('admin', { pathname: '/admin', search: '?x=1' })).toBe('/admin?x=1');
    expect(resolvePostLoginPath('nutritionist', { pathname: '/admin', search: '?x=1' })).toBe('/');
  });

  it('una ruta del otro rol lleva al inicio del rol que entró', () => {
    expect(resolvePostLoginPath('admin', { pathname: '/pacientes/1' })).toBe('/admin');
    expect(resolvePostLoginPath('nutritionist', { pathname: '/admin/cuentas' })).toBe('/');
  });

  it('sin ruta previa, o con /login, lleva al inicio del rol', () => {
    expect(resolvePostLoginPath('admin', undefined)).toBe('/admin');
    expect(resolvePostLoginPath('nutritionist', { pathname: '/login' })).toBe('/');
  });
});
