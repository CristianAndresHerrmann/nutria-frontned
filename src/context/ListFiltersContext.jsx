import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ListFiltersContext = createContext(null);

// Búsqueda y filtros de los listados, para conservarlos al volver de una ficha o
// de una receta (T104). Viven en memoria mientras está montado el layout, así que
// se borran al cerrar la sesión. No van a la URL ni al almacenamiento del
// navegador: lo que se busca puede ser el nombre de un paciente.
export function ListFiltersProvider({ children }) {
  const [filters, setFilters] = useState({});

  const update = useCallback((key, changes) => {
    setFilters((current) => ({ ...current, [key]: { ...current[key], ...changes } }));
  }, []);
  const clear = useCallback(() => setFilters({}), []);

  const value = useMemo(() => ({ filters, update, clear }), [filters, update, clear]);
  return <ListFiltersContext.Provider value={value}>{children}</ListFiltersContext.Provider>;
}

function useListFiltersContext() {
  const context = useContext(ListFiltersContext);
  if (!context) throw new Error('Los filtros de los listados deben usarse dentro de ListFiltersProvider');
  return context;
}

// Filtros de un listado: `[filtros, cambiar]`. `cambiar` recibe solo lo que cambia.
export function useListFilters(key, defaults) {
  const { filters, update } = useListFiltersContext();
  return [{ ...defaults, ...filters[key] }, (changes) => update(key, changes)];
}

export function useClearListFilters() {
  return useListFiltersContext().clear;
}
