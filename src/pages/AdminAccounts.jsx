import { useEffect, useMemo, useState } from 'react';
import {
  createNutritionist,
  listNutritionists,
  resetNutritionistPassword,
  setNutritionistActive,
} from '../api/adminNutritionists';
import { formatDateTime } from '../utils/date';
import { includesWords, searchWords } from '../utils/search';
import { usePagination } from '../hooks/usePagination';
import Badge from '../components/Badge';
import Button from '../components/Button';
import DataTable from '../components/DataTable';
import TablePagination from '../components/TablePagination';
import NutritionistAccountForm from '../components/NutritionistAccountForm';
import PasswordResetForm from '../components/PasswordResetForm';
import { inputClass } from '../components/FormField';
import searchIcon1 from '../assets/icons/search-1.svg';
import searchIcon2 from '../assets/icons/search-2.svg';

// En las tarjetas del celular, con alto suficiente para el dedo.
const LINK_BUTTON =
  'inline-flex min-h-10 items-center text-body-sm font-medium text-primary hover:underline disabled:opacity-50 md:min-h-0';

// El resultado de una acción. Queda a la vista debajo del header aunque la cuenta
// esté más abajo en la lista.
function ActionMessage({ tone, role, children, onClose }) {
  return (
    <div className={`sticky top-20 z-10 mb-4 flex items-start justify-between gap-4 rounded-xl border border-line px-3.5 py-2.5 text-body-sm shadow-card ${tone}`}>
      <p className="min-w-0 break-words" role={role}>
        {children}
      </p>
      <button type="button" className="shrink-0 font-medium hover:underline" onClick={onClose}>
        Cerrar
      </button>
    </div>
  );
}

// Panel del administrador (T31): alta, baja lógica, reactivación y
// restablecimiento de contraseña de las cuentas de nutricionista. No muestra
// nada de sus pacientes.
function AdminAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [resettingId, setResettingId] = useState(null);
  const [resetForm, setResetForm] = useState({ password: '', isSubmitting: false, formError: '', fieldErrors: {} });
  const [togglingId, setTogglingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const visibleAccounts = useMemo(() => {
    const words = searchWords(search);
    return accounts.filter(({ name, email }) => includesWords(`${name} ${email}`, words));
  }, [accounts, search]);
  // Activar, desactivar o restablecer una cuenta la reemplaza en el lugar y la
  // página se mantiene: solo la búsqueda vuelve a la 1.
  const pagination = usePagination(visibleAccounts, { resetKey: search.trim().toLowerCase() });

  useEffect(() => {
    let cancelled = false;

    listNutritionists()
      .then((data) => {
        if (!cancelled) setAccounts(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function replaceAccount(updated) {
    setAccounts((current) => current.map((account) => (account.id === updated.id ? updated : account)));
  }

  function startCreating() {
    setNotice('');
    setActionError('');
    setResettingId(null);
    setIsCreating(true);
  }

  // Si falla, el error vuelve al formulario y se muestra en su campo.
  async function handleCreate(payload) {
    const created = await createNutritionist(payload);
    setAccounts((current) => [created, ...current]);
    // La cuenta nueva queda primera: sin búsqueda y en la página 1 para que se vea.
    setSearch('');
    pagination.setPage(1);
    setIsCreating(false);
    setNotice(`Cuenta de ${created.name} creada.`);
  }

  async function handleToggleActive(account) {
    const deactivating = account.active;
    const question = deactivating
      ? `¿Desactivar la cuenta de ${account.name}? No va a poder iniciar sesión y su sesión abierta se cierra.`
      : `¿Reactivar la cuenta de ${account.name}?`;
    if (!window.confirm(question)) return;

    setNotice('');
    setActionError('');
    setTogglingId(account.id);
    try {
      replaceAccount(await setNutritionistActive(account.id, !deactivating));
      setNotice(`Cuenta de ${account.name} ${deactivating ? 'desactivada' : 'reactivada'}.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setTogglingId(null);
    }
  }

  async function handleResetPassword(account, password) {
    await resetNutritionistPassword(account.id, password);
    setResettingId(null);
    setNotice(`Contraseña de ${account.name} restablecida.`);
  }

  const isBusy = isCreating || Boolean(resettingId) || Boolean(togglingId);

  const columns = [
    {
      key: 'account',
      header: 'Cuenta',
      cell: (account) => (
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="min-w-0 break-words text-sm font-semibold text-ink">{account.name}</span>
            {account.active ? <Badge tone="mint">Activa</Badge> : <Badge tone="warning">Desactivada</Badge>}
          </div>
          <span className="min-w-0 break-words text-muted">{account.email}</span>
        </div>
      ),
    },
    { key: 'createdAt', header: 'Alta', headClassName: 'w-32 xl:w-48', cell: (account) => formatDateTime(account.createdAt) },
    {
      key: 'actions',
      header: 'Acciones',
      hideHeader: true,
      headClassName: 'w-72',
      cell: (account) => (
        <div className="flex flex-wrap items-center gap-4 md:justify-end xl:flex-nowrap">
          <button
            type="button"
            className={LINK_BUTTON}
            aria-label={`Restablecer contraseña de ${account.name}`}
            disabled={isBusy}
            onClick={() => {
              setNotice('');
              setActionError('');
              setResetForm({ password: '', isSubmitting: false, formError: '', fieldErrors: {} });
              setResettingId(account.id);
            }}
          >
            Restablecer contraseña
          </button>
          <button
            type="button"
            className={LINK_BUTTON}
            aria-label={togglingId === account.id ? undefined : `${account.active ? 'Desactivar' : 'Reactivar'} la cuenta de ${account.name}`}
            onClick={() => handleToggleActive(account)}
            disabled={isBusy}
          >
            {togglingId === account.id ? 'Guardando...' : account.active ? 'Desactivar' : 'Reactivar'}
          </button>
        </div>
      ),
    },
  ];

  function renderPasswordReset(account) {
    if (resettingId !== account.id) return null;
    return (
      <PasswordResetForm
        accountName={account.name}
        state={resetForm}
        onStateChange={setResetForm}
        onSubmit={(password) => handleResetPassword(account, password)}
        onCancel={() => setResettingId(null)}
      />
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-ink">Cuentas</h1>
        </div>
        <Button onClick={startCreating} disabled={isBusy}>
          + Nueva cuenta
        </Button>
      </div>

      {isCreating && (
        <div className="mb-6">
          <NutritionistAccountForm onSubmit={handleCreate} onCancel={() => setIsCreating(false)} />
        </div>
      )}

      {notice && (
        <ActionMessage tone="bg-mint-50 text-mint-700" role="status" onClose={() => setNotice('')}>
          {notice}
        </ActionMessage>
      )}
      {actionError && (
        <ActionMessage tone="bg-danger-bg text-danger" role="alert" onClose={() => setActionError('')}>
          {actionError}
        </ActionMessage>
      )}

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-line p-5 sm:flex-row sm:items-center">
          <div className="relative w-full min-w-0 sm:max-w-96">
            <span className="absolute top-1/2 left-3.5 size-4.25 -translate-y-1/2">
              <img src={searchIcon1} alt="" style={{ position: 'absolute', inset: '69.42% 12.5% 12.5% 69.42%' }} />
              <img src={searchIcon2} alt="" style={{ position: 'absolute', inset: '12.5% 20.83% 20.83% 12.5%' }} />
            </span>
            <input
              type="search"
              className={`${inputClass} pl-10`}
              placeholder="Buscar por nombre o correo..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Buscar cuenta por nombre o correo"
            />
          </div>
          {!isLoading && !loadError && (
            <span className="text-body-sm whitespace-nowrap text-muted">{visibleAccounts.length} {visibleAccounts.length === 1 ? 'cuenta' : 'cuentas'}</span>
          )}
        </div>

        {isLoading && <p className="p-5 text-sm text-muted">Cargando cuentas...</p>}
        {loadError && (
          <p className="p-5 text-sm text-danger" role="alert">
            {loadError}
          </p>
        )}

        {!isLoading && !loadError && visibleAccounts.length === 0 && (
          <p className="p-5 text-sm text-muted">
            {accounts.length === 0 ? 'Todavía no hay cuentas de nutricionista.' : 'No hay cuentas que coincidan con la búsqueda.'}
          </p>
        )}

        {!isLoading && !loadError && visibleAccounts.length > 0 && (
          <>
            <DataTable
              columns={columns}
              rows={pagination.pageItems}
              rowKey={(account) => account.id}
              renderExpanded={renderPasswordReset}
            />
            <TablePagination {...pagination} />
          </>
        )}
      </div>
    </div>
  );
}

export default AdminAccounts;
