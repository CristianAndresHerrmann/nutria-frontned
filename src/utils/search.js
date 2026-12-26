// Texto para comparar en una búsqueda, sin distinguir mayúsculas ni tildes: "mani"
// encuentra "Maní". La ñ se compara como n. El backend usa el mismo criterio en la
// búsqueda de alimentos (utils/searchText.js).
export function normalizeSearch(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
