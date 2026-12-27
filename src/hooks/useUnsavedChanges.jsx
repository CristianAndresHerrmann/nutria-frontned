import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';

const urlOf = ({ pathname, search }) => `${pathname}${search}`;

// Pide confirmación al salir de un formulario con cambios sin guardar (T106), por
// cualquier navegación, "atrás" del navegador, recarga o cierre de la pestaña. React
// Router admite un solo bloqueo a la vez: no puede haber dos formularios que lo usen
// montados juntos.
//
// - `unsavedDialog`: el diálogo de confirmación; el formulario lo incluye en su JSX.
// - `allowLeave()`: después de guardar y antes de navegar, porque el formulario
//   todavía tiene los cambios en ese momento.
// - `confirmDiscard(onDiscard)`: para un "Cancelar" que cierra el formulario sin
//   navegar. Sin cambios, descarta sin preguntar.
export function useUnsavedChanges(hasChanges) {
  const leaving = useRef(false);
  // `{ onDiscard }` mientras se pregunta si descartar.
  const [discarding, setDiscarding] = useState(null);

  // Al login se llega solo sin sesión (cerrada o vencida): quedarse en el formulario
  // ya no es posible.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    hasChanges &&
    !leaving.current &&
    nextLocation.pathname !== '/login' &&
    urlOf(nextLocation) !== urlOf(currentLocation));

  // Un guardado en curso puede terminar con la pregunta abierta: ya no hay qué perder.
  useEffect(() => {
    if (blocker.state === 'blocked' && !hasChanges) blocker.reset();
  }, [blocker, hasChanges]);

  // Al recargar o cerrar, el navegador muestra su propio aviso: no admite otro.
  useEffect(() => {
    if (!hasChanges) return undefined;
    function warn(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasChanges]);

  let unsavedDialog = null;
  if (hasChanges && blocker.state === 'blocked') {
    unsavedDialog = (
      <ConfirmDialog
        title="Hay cambios sin guardar"
        message="¿Salir igual?"
        confirmLabel="Salir"
        cancelLabel="Seguir editando"
        onConfirm={() => blocker.proceed()}
        onCancel={() => blocker.reset()}
      />
    );
  } else if (hasChanges && discarding) {
    unsavedDialog = (
      <ConfirmDialog
        title="Hay cambios sin guardar"
        message="¿Descartarlos?"
        confirmLabel="Descartar"
        cancelLabel="Seguir editando"
        onConfirm={() => {
          setDiscarding(null);
          discarding.onDiscard();
        }}
        onCancel={() => setDiscarding(null)}
      />
    );
  }

  return {
    unsavedDialog,
    allowLeave: () => { leaving.current = true; },
    confirmDiscard: (onDiscard) => {
      if (hasChanges) setDiscarding({ onDiscard });
      else onDiscard();
    },
  };
}
