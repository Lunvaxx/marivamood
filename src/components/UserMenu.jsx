import { useEffect, useRef, useState } from 'react';
import { getSafeHref } from '../lib/categories.js';

export default function UserMenu({
  profile,
  email,
  activeView,
  signingOut,
  onNavigate,
  onOpenInstallModal,
  onSignOut,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const displayName =
    profile?.display_name ||
    profile?.username ||
    (email ? email.split('@')[0] : 'Cuenta');
  const avatarUrl = getSafeHref(profile?.avatar_url);
  const initials = String(displayName).slice(0, 2).toUpperCase();

  function goTo(view) {
    setOpen(false);
    onNavigate(view);
  }

  return (
    <div className="user-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`user-menu-trigger ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={displayName} className="user-menu-avatar" />
        ) : (
          <span className="user-menu-initials">{initials}</span>
        )}
        <span className="user-menu-name">{displayName}</span>
        <span className="user-menu-caret" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className="liquid-card user-menu-dropdown" role="menu">
          <div className="user-menu-header">
            <strong>{displayName}</strong>
            {email && <span>{email}</span>}
          </div>

          <button
            type="button"
            role="menuitem"
            className={`user-menu-item ${activeView === 'slime' ? 'is-active' : ''}`}
            onClick={() => goTo('slime')}
          >
            Armario del Slime
          </button>

          <button
            type="button"
            role="menuitem"
            className={`user-menu-item ${activeView === 'stats' ? 'is-active' : ''}`}
            onClick={() => goTo('stats')}
          >
            Estadísticas
          </button>

          <button
            type="button"
            role="menuitem"
            className={`user-menu-item ${activeView === 'achievements' ? 'is-active' : ''}`}
            onClick={() => goTo('achievements')}
          >
            Logros
          </button>

          <button
            type="button"
            role="menuitem"
            className={`user-menu-item ${activeView === 'customize' ? 'is-active' : ''}`}
            onClick={() => goTo('customize')}
          >
            Personalizar tema
          </button>

          <button
            type="button"
            role="menuitem"
            className={`user-menu-item ${activeView === 'settings' ? 'is-active' : ''}`}
            onClick={() => goTo('settings')}
          >
            Ajustes y perfil
          </button>

          {profile?.role === 'admin' && (
            <button
              type="button"
              role="menuitem"
              className={`user-menu-item ${activeView === 'admin' ? 'is-active' : ''}`}
              onClick={() => goTo('admin')}
            >
              Panel Admin
            </button>
          )}

          <div className="user-menu-divider" />

          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            onClick={() => {
              setOpen(false);
              onOpenInstallModal();
            }}
          >
            Instalar app
          </button>

          <button
            type="button"
            role="menuitem"
            className="user-menu-item is-danger"
            disabled={signingOut}
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </button>
        </div>
      )}
    </div>
  );
}