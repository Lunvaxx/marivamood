import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.js';
import { PALETTES } from '../lib/palettes.js';
import { supabase } from '../lib/supabase.js';

function normalizeUsername(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export default function SettingsView({
  mode, // 'settings' | 'customize'
  session,
  profile,
  paletteId,
  themeMode,
  slimeMood,
  slimeCursorEnabled = true,
  manifestState,
  onSelectPalette,
  onSelectMode,
  onSlimeMoodChange,
  onToggleSlimeCursor,
  onCheckManifest,
  onProfileUpdated,
  onBackToCabin,
}) {
  const userId = session?.user?.id || '';
  const [displayNameInput, setDisplayNameInput] = useState(profile?.display_name || '');
  const [claimInput, setClaimInput] = useState('');
  const [claimCheck, setClaimCheck] = useState({ state: 'idle', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setDisplayNameInput(profile?.display_name || '');
  }, [profile?.display_name]);

  useEffect(() => {
    const clean = normalizeUsername(claimInput);
    if (!clean) {
      setClaimCheck({ state: 'idle', text: '' });
      return undefined;
    }
    if (clean.length < 3) {
      setClaimCheck({ state: 'invalid', text: 'Mínimo 3 caracteres.' });
      return undefined;
    }
    if (!/^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/.test(clean) || /[._]{2}/.test(clean)) {
      setClaimCheck({
        state: 'invalid',
        text: 'Solo letras, números, punto o guion bajo sin repetir seguidos.',
      });
      return undefined;
    }

    let cancelled = false;
    setClaimCheck({ state: 'checking', text: 'Comprobando…' });

    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(
          `/api/auth?action=check&username=${encodeURIComponent(clean)}`,
          { auth: false }
        );
        if (cancelled) return;
        setClaimCheck({
          state: res.available ? 'available' : 'taken',
          text:
            res.message ||
            (res.available ? `@${res.username} está libre.` : 'Ya está ocupado.'),
        });
      } catch (err) {
        if (cancelled) return;
        setClaimCheck({
          state: 'invalid',
          text: `No se pudo comprobar (${err?.code || 'ERROR'}).`,
        });
      }
    }, 420);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [claimInput]);

  async function handleAvatarUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !supabase || !userId) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', text: 'Selecciona una imagen válida (JPG, PNG o WebP).' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'La foto no puede superar los 2 MB.' });
      return;
    }

    setUploadingAvatar(true);
    setFeedback(null);

    try {
      const ext =
        (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') ||
        'png';
      const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw uploadErr;

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = pub?.publicUrl;
      if (!publicUrl) throw new Error('No se pudo obtener la URL pública de la foto.');

      const { data: updated, error: dbErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId)
        .select('id, username, display_name, avatar_url, role, is_pro')
        .single();

      if (dbErr) throw dbErr;

      if (onProfileUpdated) onProfileUpdated(updated);
      setFeedback({ type: 'ok', text: 'Foto de perfil actualizada.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo subir la foto. Revisa que el bucket avatars esté creado.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveDisplayName(event) {
    event.preventDefault();
    if (!supabase || !userId) return;

    const cleanName = displayNameInput.trim().slice(0, 40);
    setSavingProfile(true);
    setFeedback(null);

    try {
      const { data: updated, error } = await supabase
        .from('profiles')
        .update({ display_name: cleanName || null })
        .eq('id', userId)
        .select('id, username, display_name, avatar_url, role, is_pro')
        .single();

      if (error) throw error;
      if (onProfileUpdated) onProfileUpdated(updated);
      setFeedback({ type: 'ok', text: 'Nombre visible guardado.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo guardar el nombre.' });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleClaimUsername(event) {
    event.preventDefault();
    const clean = normalizeUsername(claimInput);
    if (!clean) return;

    setSavingProfile(true);
    setFeedback(null);

    try {
      const res = await apiFetch('/api/auth', {
        method: 'POST',
        body: { action: 'claim_username', username: clean },
      });

      setClaimInput('');
      setClaimCheck({ state: 'idle', text: '' });
      if (onProfileUpdated) {
        onProfileUpdated({
          ...(profile || {}),
          username: res.username,
        });
      }
      setFeedback({
        type: 'ok',
        text: res.message || `Tu usuario ahora es @${res.username}.`,
      });
      if (supabase) {
        await supabase.auth.refreshSession().catch(() => {});
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo cambiar @usuario.' });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUpdatePassword(event) {
    event.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) {
      setFeedback({ type: 'error', text: 'La nueva contraseña debe tener al menos 8 caracteres.' });
      return;
    }

    setSavingPassword(true);
    setFeedback(null);

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setFeedback({ type: 'ok', text: 'Contraseña actualizada correctamente.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo cambiar la contraseña.' });
    } finally {
      setSavingPassword(false);
    }
  }

  if (mode === 'customize') {
    return (
      <section className="liquid-card panel-card">
        <div className="panel-header-row">
          <div>
            <h2 className="panel-title">Personalizar cabaña y Slime</h2>
            <p className="panel-subtitle">
              Elige entre modo Día o Noche, cambia la paleta de color, ajusta el ánimo del Slime y
              el cursor gelatinoso.
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={onBackToCabin}>
            Volver a la cabaña
          </button>
        </div>

        <div className="field-group">
          <span className="field-label">Ambiente de la cabaña</span>
          <div className="filter-pills">
            <button
              type="button"
              className={`chip chip-btn ${themeMode === 'night' ? 'is-active' : ''}`}
              onClick={() => onSelectMode('night')}
            >
              Modo Noche
            </button>
            <button
              type="button"
              className={`chip chip-btn ${themeMode === 'day' ? 'is-active' : ''}`}
              onClick={() => onSelectMode('day')}
            >
              Modo Día
            </button>
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Cursor Slime en ordenador</span>
          <div className="filter-pills">
            <button
              type="button"
              className={`chip chip-btn ${slimeCursorEnabled ? 'is-active' : ''}`}
              onClick={() => onToggleSlimeCursor && onToggleSlimeCursor(true)}
            >
              Cursor Slime activado
            </button>
            <button
              type="button"
              className={`chip chip-btn ${!slimeCursorEnabled ? 'is-active' : ''}`}
              onClick={() => onToggleSlimeCursor && onToggleSlimeCursor(false)}
            >
              Cursor normal
            </button>
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Ánimo actual del Slime</span>
          <div className="filter-pills">
            {[
              { id: 'happy', label: 'Contento' },
              { id: 'excited', label: 'Entusiasmado' },
              { id: 'calm', label: 'Tranquilo' },
              { id: 'sleepy', label: 'Dormilón' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                className={`chip chip-btn ${slimeMood === m.id ? 'is-active' : ''}`}
                onClick={() => onSlimeMoodChange(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Paleta de colores ({PALETTES.length} disponibles)</span>
          <div className="palette-grid">
            {PALETTES.map((pal) => {
              const active = pal.id === paletteId;
              return (
                <button
                  key={pal.id}
                  type="button"
                  className={`palette-card-btn ${active ? 'is-active' : ''}`}
                  onClick={() => onSelectPalette(pal.id)}
                >
                  <span
                    className="palette-swatch-lg"
                    style={{ background: pal.swatch }}
                    aria-hidden="true"
                  />
                  <span className="palette-card-name">{pal.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Ajustes y perfil</h2>
          <p className="panel-subtitle">
            Tu foto, nombre visible, @usuario legible y seguridad de la cuenta.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={onBackToCabin}>
          Volver a la cabaña
        </button>
      </div>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      <div className="settings-avatar-box">
        <div className="settings-avatar-preview">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="Tu avatar" className="avatar-img" />
          ) : (
            <span className="avatar-initials">
              {(profile?.username || session?.user?.email || 'M').slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>

        <div className="settings-avatar-info">
          <div className="search-result-title">
            {profile?.username ? `@${profile.username}` : 'Sin @usuario'} ·{' '}
            {profile?.is_pro ? 'Cuenta Premium' : 'Plan Gratis'}
          </div>
          <div className="search-result-meta">{session?.user?.email}</div>
          <label className="mini-btn avatar-upload-label">
            {uploadingAvatar ? 'Subiendo foto…' : 'Cambiar foto de perfil'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              disabled={uploadingAvatar}
              onChange={handleAvatarUpload}
            />
          </label>
        </div>
      </div>

      <div className="rooms-forms-grid">
        <form className="auth-form" onSubmit={handleSaveDisplayName}>
          <div className="field-group">
            <label className="field-label" htmlFor="settings-display-name">
              Nombre visible
            </label>
            <div className="search-bar">
              <input
                id="settings-display-name"
                type="text"
                className="field-input"
                maxLength={40}
                placeholder="Ej. Eva"
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                disabled={savingProfile}
              />
              <button type="submit" className="btn-secondary" disabled={savingProfile}>
                Guardar
              </button>
            </div>
          </div>
        </form>

        <form className="auth-form" onSubmit={handleClaimUsername} noValidate>
          <div className="field-group">
            <label className="field-label" htmlFor="settings-username">
              Cambiar @usuario
            </label>
            <div className="search-bar">
              <input
                id="settings-username"
                type="text"
                className="field-input"
                placeholder={profile?.username || 'Ej. lunvaxx'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={21}
                value={claimInput}
                onChange={(e) => setClaimInput(e.target.value)}
                disabled={savingProfile}
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={
                  savingProfile ||
                  !claimInput.trim() ||
                  claimCheck.state === 'taken' ||
                  claimCheck.state === 'invalid' ||
                  claimCheck.state === 'checking'
                }
              >
                Actualizar
              </button>
            </div>
            {claimCheck.text && (
              <span className={`username-status is-${claimCheck.state}`}>{claimCheck.text}</span>
            )}
          </div>
        </form>
      </div>

      <form className="auth-form" onSubmit={handleUpdatePassword}>
        <div className="field-group">
          <label className="field-label" htmlFor="settings-new-pass">
            Cambiar contraseña (mínimo 8 caracteres)
          </label>
          <div className="search-bar">
            <input
              id="settings-new-pass"
              type="password"
              className="field-input"
              placeholder="Nueva contraseña"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={savingPassword}
            />
            <button
              type="submit"
              className="btn-secondary"
              disabled={savingPassword || newPassword.length < 8}
            >
              {savingPassword ? 'Guardando…' : 'Cambiar clave'}
            </button>
          </div>
        </div>
      </form>

      <div className="panel-header-row">
        <span className="panel-subtitle">Estado del manifiesto PWA: {manifestState.text}</span>
        <button type="button" className="mini-btn" onClick={onCheckManifest}>
          Comprobar /api/manifest
        </button>
      </div>
    </section>
  );
}