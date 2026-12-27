import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listPatients } from '../api/patients';
import { useAuth } from '../context/AuthContext';
import { useClearListFilters } from '../context/ListFiltersContext';
import { formatDateTime } from '../utils/date';
import { initialsOf } from '../utils/initials';
import SectionCard from '../components/SectionCard';
import Avatar from '../components/Avatar';
import Button from '../components/Button';

function firstNameOf(fullName) {
  return fullName ? fullName.trim().split(/\s+/)[0] : '';
}

function Home() {
  const { nutritionist } = useAuth();
  const navigate = useNavigate();
  const clearListFilters = useClearListFilters();
  const [patients, setPatients] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    listPatients()
      .then((data) => {
        if (!cancelled) setPatients(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function handleRetry() {
    setError('');
    setAttempt((current) => current + 1);
  }

  // El enlace promete la lista completa: no conserva una búsqueda anterior.
  function openAllPatients() {
    clearListFilters();
    navigate('/pacientes');
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
        <Button variant="secondary" onClick={handleRetry}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (!patients) {
    return <p className="text-sm text-muted">Cargando...</p>;
  }

  const recentPatients = patients.slice(0, 3);

  return (
    <div>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-ink">Hola, {firstNameOf(nutritionist?.name) || 'Nutricionista'}</h1>
        </div>
        <Button onClick={() => navigate('/pacientes/nuevo')}>+ Nuevo paciente</Button>
      </div>

      <SectionCard title="Pacientes recientes" subtitle="Últimas fichas actualizadas">
        {recentPatients.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay pacientes cargados.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {recentPatients.map((patient) => (
              <li key={patient.id} className="flex min-w-0 flex-col items-start justify-between gap-2 py-2 sm:flex-row sm:items-center xl:gap-0">
                <button type="button" className="group inline-flex min-w-0 items-center gap-3 text-left" onClick={() => navigate(`/pacientes/${patient.id}`)}>
                  <Avatar>{initialsOf(patient)}</Avatar>
                  <span className="flex min-w-0 flex-col items-start">
                    <span className="text-sm font-semibold text-ink group-hover:text-primary">
                      {patient.firstName} {patient.lastName}
                    </span>
                    <span className="text-note text-muted">{patient.goal || 'Sin dato'}</span>
                  </span>
                </button>
                <span className="text-body-sm text-muted sm:shrink-0 sm:whitespace-nowrap">Actualizado {formatDateTime(patient.updatedAt)}</span>
              </li>
            ))}
          </ul>
        )}
        {patients.length > 0 && (
          <button type="button" className="mt-4 text-body-sm font-semibold text-primary hover:underline" onClick={openAllPatients}>
            {patients.length === 1 ? 'Ver pacientes' : `Ver los ${patients.length} pacientes`} →
          </button>
        )}
      </SectionCard>
    </div>
  );
}

export default Home;
