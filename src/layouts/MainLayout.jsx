import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ListFiltersProvider, useClearListFilters } from '../context/ListFiltersContext';
import logoMark from '../assets/icons/logo-mark.svg';
import navInicio from '../assets/icons/nav-inicio.svg';
import navPacientes from '../assets/icons/nav-pacientes.svg';
import navCatalogos from '../assets/icons/nav-catalogos.svg';
import logout1 from '../assets/icons/logout-1.svg';
import logout2 from '../assets/icons/logout-2.svg';
import logout3 from '../assets/icons/logout-3.svg';
import Avatar from '../components/Avatar';

function initialsOf(name) {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
}

const NAV_LINK = 'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium [&>img]:size-4.5 [&>img]:shrink-0';

function navLinkClass({ isActive }) {
  return isActive ? `${NAV_LINK} bg-mint-50 text-primary` : `${NAV_LINK} text-muted hover:bg-surface`;
}

function NavHeading({ children }) {
  return <p className="mb-2 px-3 text-2xs font-bold tracking-[1.4px] text-muted uppercase">{children}</p>;
}

// Ícono compuesto de varios fragmentos vectoriales exportados de Figma
// (el diseño original los guarda como paths separados, no como un solo SVG).
function LogoutIcon() {
  return (
    <span className="relative block size-4.5 shrink-0">
      <img src={logout1} alt="" style={{ position: 'absolute', inset: '29.17% 12.5% 29.17% 66.67%' }} />
      <img src={logout2} alt="" style={{ position: 'absolute', top: '50%', left: '37.5%', right: '12.5%', height: '1px' }} />
      <img src={logout3} alt="" style={{ position: 'absolute', inset: '12.5% 62.5% 12.5% 12.5%' }} />
    </span>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-primary">
        <img src={logoMark} alt="" className="size-4.75" />
      </span>
      <span className="text-xl font-semibold tracking-[-0.5px] text-ink">
        Nutr<span className="text-primary">IA</span>
      </span>
    </div>
  );
}

// Nombre, rol y email completos, sin recortar: un texto largo ocupa más líneas.
function Identity({ nutritionist, label }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar>{initialsOf(nutritionist?.name)}</Avatar>
      <div className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
        <span className="text-sm font-semibold text-ink">{nutritionist?.name || label}</span>
        <span className="text-caption text-muted">{label}</span>
        {nutritionist?.email && <span className="text-caption text-muted">{nutritionist.email}</span>}
      </div>
    </div>
  );
}

function LogoutButton({ onClick }) {
  return (
    <button
      type="button"
      className="flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium whitespace-nowrap text-muted hover:bg-neutral-soft hover:text-ink"
      onClick={onClick}
    >
      <LogoutIcon />
      Cerrar sesión
    </button>
  );
}

function NutritionistNav() {
  return (
    <>
      <NavHeading>Menú principal</NavHeading>
      <nav className="mb-6 flex flex-col gap-1">
        <NavLink to="/" end className={navLinkClass}>
          <img src={navInicio} alt="" />
          Inicio
        </NavLink>
        <NavLink to="/pacientes" className={navLinkClass}>
          <img src={navPacientes} alt="" />
          Pacientes
        </NavLink>
        <NavLink to="/catalogos" className={navLinkClass}>
          <img src={navCatalogos} alt="" />
          Catálogos
        </NavLink>
      </nav>
    </>
  );
}

// El administrador no ve pacientes: las cuentas (T31) y la curación del catálogo
// (T25).
function AdminNav() {
  return (
    <>
      <NavHeading>Administración</NavHeading>
      <nav className="mb-6 flex flex-col gap-1">
        <NavLink to="/admin/cuentas" className={navLinkClass}>
          <img src={navPacientes} alt="" />
          Cuentas
        </NavLink>
        <NavLink to="/admin/catalogo" className={navLinkClass}>
          <img src={navCatalogos} alt="" />
          Catálogo
        </NavLink>
      </nav>
    </>
  );
}

// Lo que cambia del layout según el rol de la cuenta.
const ROLE_VARIANTS = {
  nutritionist: { Nav: NutritionistNav, label: 'Nutricionista' },
  admin: { Nav: AdminNav, label: 'Administrador' },
};

// Logo y navegación: el sidebar desde lg y el panel del menú debajo. Entrar por el
// menú muestra los listados completos, sin la búsqueda anterior.
function SidebarContent({ Nav }) {
  const clearListFilters = useClearListFilters();
  return (
    <>
      <div className="mb-6 px-3">
        <Brand />
      </div>
      <div onClick={(event) => { if (event.target.closest('a')) clearListFilters(); }}>
        <Nav />
      </div>
    </>
  );
}

function MainLayout() {
  const { logout, nutritionist, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuLocationKey, setMenuLocationKey] = useState(null);
  const menuOpen = menuLocationKey === location.key;
  const menuButtonRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const panel = panelRef.current;
    const menuButton = menuButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.showModal();
    panel.focus();

    // El botón deja de participar del layout desde lg. Evita dejar el body
    // bloqueado al rotar o agrandar la ventana con el panel abierto.
    function handleResize() {
      if (menuButton?.getClientRects().length === 0) setMenuLocationKey(null);
    }
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      panel.close();
      document.body.style.overflow = previousOverflow;
      menuButton?.focus();
    };
  }, [menuOpen]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const { Nav, label } = ROLE_VARIANTS[role] || ROLE_VARIANTS.nutritionist;

  return (
    <ListFiltersProvider>
      <div className="flex min-h-screen bg-surface">
        {/* Fija mientras el contenido scrollea: la navegación queda siempre a la vista. */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col self-start border-r border-line bg-white px-4 py-6 lg:flex">
          <SidebarContent Nav={Nav} />
        </aside>

        {/* dialog provee Escape, foco contenido y fondo inerte sin librerías. */}
        <dialog
          ref={panelRef}
          id="mobile-navigation"
          aria-label="Menú principal"
          tabIndex={-1}
          onCancel={() => setMenuLocationKey(null)}
          onClose={() => setMenuLocationKey(null)}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            if (event.target === event.currentTarget &&
              (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) {
              setMenuLocationKey(null);
            }
            if (event.target.closest('a')) setMenuLocationKey(null);
          }}
          className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[calc(100%-2rem)] border-r border-line bg-white p-0 text-ink backdrop:bg-ink/40 lg:hidden"
        >
          <div className="flex min-h-full flex-col px-4 py-6">
            <button type="button" aria-label="Cerrar menú" className="mb-4 self-end rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface" onClick={() => setMenuLocationKey(null)}>
              ✕
            </button>
            <SidebarContent Nav={Nav} />
            <div className="mt-auto flex flex-col items-start gap-3 border-t border-line pt-4">
              <div className="max-w-full px-3">
                <Identity nutritionist={nutritionist} label={label} />
              </div>
              <LogoutButton onClick={handleLogout} />
            </div>
          </div>
        </dialog>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Fijo arriba del contenido (hasta z-10) y debajo del calendario (z-20). Los
              dialog nativos se dibujan siempre encima. La identidad y el cierre de sesión
              están acá desde lg; debajo, solo en el panel del menú. */}
          <header className="sticky top-0 z-15 flex min-h-18 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 py-2 sm:px-6 lg:justify-end lg:gap-4 lg:px-10">
            <button ref={menuButtonRef} type="button" aria-label="Abrir menú" aria-expanded={menuOpen} aria-controls="mobile-navigation" className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink lg:hidden" onClick={() => setMenuLocationKey(location.key)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="lg:hidden">
              <Brand />
            </div>
            <div className="hidden min-w-0 items-center gap-4 lg:flex">
              <Identity nutritionist={nutritionist} label={label} />
              <span className="h-6 w-px shrink-0 bg-line" />
              <LogoutButton onClick={handleLogout} />
            </div>
          </header>

          <main className="min-w-0 flex-1 break-words px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </ListFiltersProvider>
  );
}

export default MainLayout;
