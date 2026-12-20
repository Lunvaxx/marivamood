import { useEffect, useRef, useState } from 'react';

export default function UserMenu({
  profile,
  email,
  activeView,
  signingOut,
  onNavigate,
  onSignOut,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const username = profile?.username || '';
  const displayName =
    profile?.display_name || (username ? `@${username}` : email || 'Cuenta');
  const initials = (username || displayName || 'M').slice(0, 2).toUpperCase();
  const isAdmin = profile?.role === 'admin';
  const isPro = profile?.is_pro === true;

  useEffect(() => {
    if (!open) return undefined;

    function handleClickOutside(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  function handleSelect(viewId) {
    setOpen(false);
    onNavigate(viewId);
  }

  return (
    <div className="user-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`avatar-trigger is-compact ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Abrir menú de perfil"
        onClick={() => setOpen((prev) => !prev)}
      >
        {profile?.avatar_url ? (
          <img src={profile.avatar_url} alt={displayName} className="avatar-img" />
        ) : (
          <span className="avatar-initials">{initials}</span>
        )}
        <svg
          className="hamburger-icon"
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 5H15M3 9H15M3 13H15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open && (
        <div className="user-dropdown" role="menu">
          <div className="user-dropdown-head">
            <div className="user-dropdown-name">{displayName}</div>
            <div className="user-dropdown-sub">
              {username ? `@${username} · ` : ''}
              {isPro ? 'Cuenta Premium' : 'Plan Gratis'}
              {isAdmin ? ' · Admin' : ''}
            </div>
          </div>

          <div className="user-dropdown-list">
            <button
              type="button"
              role="menuitem"
              className={`dropdown-item ${activeView === 'settings' ? 'is-active' : ''}`}
              onClick={() => handleSelect('settings')}
            >
              <span>Ajustes y perfil</span>
              <span className="dropdown-hint">Foto, @usuario, clave</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={`dropdown-item ${activeView === 'customize' ? 'is-active' : ''}`}
              onClick={() => handleSelect('customize')}
            >
              <span>Personalizar</span>
              <span className="dropdown-hint">Día/Noche, paletas, cursor</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={`dropdown-item ${activeView === 'achievements' ? 'is-active' : ''}`}
              onClick={() => handleSelect('achievements')}
            >
              <span>Logros y accesorios</span>
              <span className="dropdown-hint">Hitos y reseñas</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                role="menuitem"
                className={`dropdown-item is-admin ${activeView === 'admin' ? 'is-active' : ''}`}
                onClick={() => handleSelect('admin')}
              >
                <span>Administración</span>
                <span className="dropdown-hint">Dar Premium y salas</span>
              </button>
            )}
          </div>

          <div className="user-dropdown-foot">
            <button
              type="button"
              role="menuitem"
              className="dropdown-item is-danger"
              disabled={signingOut}
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
            >
              <span>{signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}