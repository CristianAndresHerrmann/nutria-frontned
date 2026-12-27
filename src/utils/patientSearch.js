import { includesWords, searchWords } from './search';

// Búsqueda de pacientes en el cliente (DA-33: el listado ya llega completo). Cada
// palabra buscada tiene que estar en el nombre completo, en cualquier orden y sin
// distinguir mayúsculas ni tildes: "sofia", "perez sofia" y "Pérez, Sofía"
// encuentran a Sofía Pérez.
export function filterPatients(patients, search) {
  const words = searchWords(search);
  if (words.length === 0) return patients;

  return patients.filter(({ firstName, lastName }) => includesWords(`${firstName} ${lastName}`, words));
}
