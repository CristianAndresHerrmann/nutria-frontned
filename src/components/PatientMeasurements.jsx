import { listMeasurements } from '../api/patientMeasurements';
import { formatBmi, formatMeasurementValue, measurementLabel, splitMeasurements } from '../pages/patientMeasurements';
import { formatDate } from '../utils/date';
import { usePatientData } from '../hooks/usePatientData';
import SectionCard from './SectionCard';
import Button from './Button';

const TH = 'px-4 py-3 text-left text-xs font-bold tracking-[0.3px] text-muted uppercase';
const TD = 'px-4 py-3 text-body-sm text-ink';

// Tabla del histórico: fecha, tipo, valor y unidad. `withBmi` suma la columna
// IMC, que solo tiene valor en los pesos con una talla anterior o del mismo día.
function MeasurementTable({ measurements, withBmi = false, emptyMessage }) {
  if (measurements.length === 0) return <p className="text-sm text-muted">{emptyMessage}</p>;

  return (
    <>
      <span aria-hidden="true" className="mb-1 block text-right text-sm text-muted xl:hidden">↔</span>
      <div tabIndex={0} role="region" aria-label={withBmi ? 'Antropometría' : 'Laboratorio'} className="max-w-full overflow-x-auto overscroll-x-contain rounded-lg border-x border-line focus-visible:outline-2 focus-visible:outline-primary xl:border-0">
        <table className="w-full">
          <thead>
            <tr className="bg-neutral-soft/45">
              <th className={TH}>Fecha</th>
              <th className={TH}>Tipo</th>
              <th className={TH}>Valor</th>
              <th className={TH}>Unidad</th>
              {withBmi && <th className={TH}>IMC</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {measurements.map((measurement) => (
              <tr key={measurement.id}>
                <td className={TD}>{formatDate(measurement.date)}</td>
                <td className={TD}>{measurementLabel(measurement)}</td>
                <td className={TD}>{formatMeasurementValue(measurement.value)}</td>
                <td className={TD}>{measurement.unit || '—'}</td>
                {withBmi && <td className={TD}>{formatBmi(measurement.bmi)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Pestaña Mediciones de la ficha (T20; RF-11, RF-12): histórico de solo
// lectura, con antropometría y laboratorio separados. El orden (de la más
// reciente a la más antigua) y el IMC los da el backend. Las mediciones se
// cargan desde el formulario de consulta: el aviso lleva a esa pestaña (T104). Gráficos y variación entre consultas
// son del Incremento 5.
function PatientMeasurements({ patientId, onOpenConsultations }) {
  const { data: measurements, error } = usePatientData(patientId, listMeasurements);

  if (error) {
    return (
      <SectionCard>
        <p className="text-body-sm text-danger" role="alert">
          {error}
        </p>
      </SectionCard>
    );
  }

  if (!measurements) {
    return (
      <SectionCard>
        <p className="text-sm text-muted">Cargando mediciones...</p>
      </SectionCard>
    );
  }

  const { anthropometry, laboratory } = splitMeasurements(measurements);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-sm text-muted">Las mediciones se cargan desde una consulta.</p>
        <Button variant="secondary" onClick={onOpenConsultations}>
          Ir a Consultas
        </Button>
      </div>
      <SectionCard title="Antropometría" subtitle="Peso, talla, pliegues y circunferencias. El IMC se calcula con la talla más reciente a la fecha del peso.">
        <MeasurementTable measurements={anthropometry} withBmi emptyMessage="Sin mediciones registradas" />
      </SectionCard>
      <SectionCard title="Laboratorio" subtitle="Colesterol, triglicéridos, glucemia y otros parámetros. Ninguno es obligatorio.">

        <MeasurementTable measurements={laboratory} emptyMessage="Sin valores de laboratorio registrados" />
      </SectionCard>
    </div>
  );
}

export default PatientMeasurements;
