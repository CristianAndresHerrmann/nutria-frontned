// Cómo terminó la búsqueda en la bibliografía al generar el plan (T50; DA-55,
// punto 5). Si falló (o el RAG estaba apagado) la propuesta salió sin
// bibliografía; con `empty` no hubo fragmentos que aplicaran. Con `ok` o un plan
// anterior a T50 no se muestra nada. El estado completo, con su motivo, queda en
// la traza del backend.
const MESSAGES = {
  unavailable: 'Generado sin bibliografía: no se pudo consultar la bibliografía y la propuesta no tiene fuentes.',
  disabled: 'Generado sin bibliografía: no se pudo consultar la bibliografía y la propuesta no tiene fuentes.',
  empty: 'No hubo fragmentos de la bibliografía que aplicaran a este paciente: la propuesta no tiene fuentes.',
};

function RetrievalNotice({ status }) {
  const message = MESSAGES[status];
  if (!message) return null;

  return (
    <p className="mb-6 rounded-xl bg-warning-bg px-3.5 py-2.5 text-body-sm text-warning" role="status">
      {message}
    </p>
  );
}

export default RetrievalNotice;
