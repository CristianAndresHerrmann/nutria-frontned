import { describe, expect, it } from 'vitest';
import { filterPatients } from './patientSearch';

const PATIENTS = [
  { firstName: 'Sofía', lastName: 'Pérez Ficticia' },
  { firstName: 'Martín', lastName: 'Núñez Ficticio' },
  { firstName: 'Ana Sofía', lastName: 'Gómez Ficticia' },
];
const search = (term) => filterPatients(PATIENTS, term).map(({ firstName }) => firstName);

describe('filterPatients', () => {
  it.each(['', '   ', ' , '])('sin búsqueda ("%s") devuelve todos', (term) => {
    expect(filterPatients(PATIENTS, term)).toBe(PATIENTS);
  });

  it.each(['sofia', 'Sofía', 'SOFIA'])('"%s" no distingue mayúsculas ni tildes', (term) => {
    expect(search(term)).toEqual(['Sofía', 'Ana Sofía']);
  });

  it.each(['sofia perez', 'perez sofia', 'Pérez, Sofía', 'per sof'])('"%s" acepta nombre y apellido en cualquier orden', (term) => {
    expect(search(term)).toEqual(['Sofía']);
  });

  it('la ñ se encuentra escribiendo n', () => {
    expect(search('nunez')).toEqual(['Martín']);
  });

  it('todas las palabras tienen que coincidir', () => {
    expect(search('sofia nunez')).toEqual([]);
  });
});
