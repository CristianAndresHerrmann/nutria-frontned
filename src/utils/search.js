// Texto para comparar en una búsqueda, sin distinguir mayúsculas ni tildes: "mani"
// encuentra "Maní". La ñ se compara como n. El backend usa el mismo criterio en la
// búsqueda de alimentos (utils/searchText.js).
export function normalizeSearch(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

// Las palabras de una búsqueda. Una coma también separa: "Pérez, Sofía".
export function searchWords(search) {
  return normalizeSearch(search).split(/[\s,]+/).filter(Boolean);
}

// Si el texto tiene todas las palabras, en cualquier orden.
export function includesWords(text, words) {
  const normalized = normalizeSearch(text);
  return words.every((word) => normalized.includes(word));
}
