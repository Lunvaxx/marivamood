import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';
import { PALETTES, applyTheme } from './lib/palettes.js';
import { evaluateAchievements, calculateEarnedCoins } from './lib/achievements.js';
import { useRoomRealtime } from './hooks/useRoomRealtime.js';
import CabinScene from './components/CabinScene.jsx';
import SlimeCursor from './components/SlimeCursor.jsx';
import RoamingSlime from './components/RoamingSlime.jsx';
import AiSlimeDock from './components/AiSlimeDock.jsx';
import QuickDeciderModal from './components/QuickDeciderModal.jsx';
import InstallAppModal, { applyCustomAppIcon } from './components/InstallAppModal.jsx';
import SlimeMascot from './components/SlimeMascot.jsx';
import AuthPanel from './components/AuthPanel.jsx';
import CatalogView from './components/CatalogView.jsx';
import RoomHubCard from './components/RoomHubCard.jsx';
import RoomsPanel from './components/RoomsPanel.jsx';
import RoomItemsPanel from './components/RoomItemsPanel.jsx';
import SlimeWardrobeView from './components/SlimeWardrobeView.jsx';
import StatsView from './components/StatsView.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import SettingsView from './components/SettingsView.jsx';
import UserMenu from './components/UserMenu.jsx';

const CURSOR_PREF_KEY = 'marivamood_slime_cursor_v1';
const TAPS_STORAGE_KEY = 'marivamood_slime_taps_v1';
const MOOD_CYCLE = ['happy', 'excited', 'calm', 'sleepy'];

const MAIN_TABS = [
  { id: 'catalog', label: 'Catálogo' },
  { id: 'rooms', label: 'Salas y Listas' },
  { id: 'slime', label: 'Mi Slime' },
];

function activeRoomStorageKey(userId) {
  return `marivamood_active_room_${userId}`;
}

function getTodayDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function getStoredAccessory(scopeId) {
  try {
    return localStorage.getItem(`marivamood_acc_${scopeId}`) || 'none';
  } catch {
    return 'none';
  }
}

function setStoredAccessory(scopeId, value) {
  try {
    localStorage.setItem(`marivamood_acc_${scopeId}`, value || 'none');
  } catch {
    // Ignorar
  }
}

function getStoredOwnedAccessories(userId) {
  try {
    const raw = localStorage.getItem(`marivamood_owned_acc_${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setStoredOwnedAccessories(userId, list) {
  try {
    localStorage.setItem(`marivamood_owned_acc_${userId}`, JSON.stringify(list));
  } catch {
    // Ignorar
  }
}

function getStoredSpentCoins(userId) {
  try {
    return Number(localStorage.getItem(`marivamood_spent_coins_${userId}`)) || 0;
  } catch {
    return 0;
  }
}

function setStoredSpentCoins(userId, amount) {
  try {
    localStorage.setItem(`marivamood_spent_coins_${userId}`, String(amount));
  } catch {
    // Ignorar
  }
}

function getStoredDailyPetDays(userId) {
  try {
    const raw = localStorage.getItem(`marivamood_pet_days_${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setStoredDailyPetDays(userId, days) {
  try {
    localStorage.setItem(`marivamood_pet_days_${userId}`, JSON.stringify(days));
  } catch {
    // Ignorar
  }
}

function incrementSlimeTaps() {
  try {
    const next = (Number(localStorage.getItem(TAPS_STORAGE_KEY)) || 0) + 1;
    localStorage.setItem(TAPS_STORAGE_KEY, String(next));
    return next;
  } catch {
    return 1;
  }
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);

  const [profile, setProfile] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState('');
  const [activeRoomId, setActiveRoomId] = useState('');

  const [roomItems, setRoomItems] = useState([]);
  const [roomReviews, setRoomReviews] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState('');

  const [activeView, setActiveView] = useState('catalog');
  const [catalogRefreshNonce, setCatalogRefreshNonce] = useState(0);
  const [deciderOpen, setDeciderOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);

  const [paletteId, setPaletteId] = useState('sage');
  const [themeMode, setThemeMode] = useState('night');
  const [mood, setMood] = useState('happy');
  const [equippedAccessory, setEquippedAccessory] = useState('none');
  const [purchasedAccessories, setPurchasedAccessories] = useState([]);
  const [spentCoins, setSpentCoins] = useState(0);
  const [dailyPetDays, setDailyPetDays] = useState([]);
  const [slimeMotion, setSlimeMotion] = useState(true);
  const [slimeCursorEnabled, setSlimeCursorEnabled] = useState(() => {
    try {
      return localStorage.getItem(CURSOR_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [slimeTaps, setSlimeTaps] = useState(() => {
    try {
      return Number(localStorage.getItem(TAPS_STORAGE_KEY)) || 0;
    } catch {
      return 0;
    }
  });
  const [signingOut, setSigningOut] = useState(false);
  const [manifestState, setManifestState] = useState({
    status: 'idle',
    text: 'Sin comprobar',
  });

  const userId = session?.user?.id || '';
  const followCursor = Boolean(slimeCursorEnabled);

  const activePalette = useMemo(
    () => PALETTES.find((p) => p.id === paletteId) || PALETTES[0],
    [paletteId]
  );

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) || rooms[0] || null,
    [rooms, activeRoomId]
  );

  useEffect(() => {
    applyTheme(paletteId, themeMode);
    applyCustomAppIcon();
  }, [paletteId, themeMode]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSlimeMotion(!media.matches);
    const onChange = (event) => setSlimeMotion(!event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredInstallPrompt(event);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data?.session || null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecovery(false);
        setProfile(null);
        setRooms([]);
        setRoomItems([]);
        setRoomReviews([]);
        setActiveRoomId('');
      }
      setSession(nextSession);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const loadProfile = useCallback(async (uid) => {
    if (!supabase || !uid) return;

    const localOwned = getStoredOwnedAccessories(uid);
    const localSpent = getStoredSpentCoins(uid);
    const localPetDays = getStoredDailyPetDays(uid);
    setPurchasedAccessories(localOwned);
    setSpentCoins(localSpent);
    setDailyPetDays(localPetDays);

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (!error && data) {
      setProfile(data);
      if (Array.isArray(data.owned_accessories)) {
        const mergedOwned = [...new Set([...localOwned, ...data.owned_accessories])];
        setPurchasedAccessories(mergedOwned);
        setStoredOwnedAccessories(uid, mergedOwned);
      }
      if (typeof data.slime_coins_spent === 'number') {
        const mergedSpent = Math.max(localSpent, data.slime_coins_spent);
        setSpentCoins(mergedSpent);
        setStoredSpentCoins(uid, mergedSpent);
      }
      if (Array.isArray(data.slime_pet_days)) {
        const mergedDays = [...new Set([...localPetDays, ...data.slime_pet_days])];
        setDailyPetDays(mergedDays);
        setStoredDailyPetDays(uid, mergedDays);
      }
    }
  }, []);

  const loadRooms = useCallback(
    async (preferredRoomId = '') => {
      if (!supabase || !userId) return;
      setRoomsLoading(true);
      setRoomsError('');
      try {
        const { data: memberships, error: memErr } = await supabase
          .from('room_members')
          .select('room_id, role, joined_at')
          .eq('user_id', userId)
          .order('joined_at', { ascending: true });

        if (memErr) throw memErr;

        const ids = (memberships || []).map((m) => m.room_id).filter(Boolean);
        if (ids.length === 0) {
          setRooms([]);
          setActiveRoomId('');
          setRoomItems([]);
          setRoomReviews([]);
          return;
        }

        const { data: roomsData, error: roomsErr } = await supabase
          .from('rooms')
          .select('*')
          .in('id', ids)
          .order('created_at', { ascending: true });

        if (roomsErr) throw roomsErr;

        const roleByRoom = Object.fromEntries(
          (memberships || []).map((m) => [m.room_id, m.role])
        );
        const enriched = (roomsData || []).map((r) => ({
          ...r,
          member_role: roleByRoom[r.id] || 'member',
        }));

        setRooms(enriched);

        const savedId =
          preferredRoomId || localStorage.getItem(activeRoomStorageKey(userId)) || '';
        const chosen = enriched.find((r) => r.id === savedId) || enriched[0];
        if (chosen) {
          setActiveRoomId(chosen.id);
          localStorage.setItem(activeRoomStorageKey(userId), chosen.id);
        }
      } catch (err) {
        setRoomsError(err?.message || 'No se pudieron cargar tus salas.');
      } finally {
        setRoomsLoading(false);
      }
    },
    [userId]
  );

  const loadRoomItems = useCallback(async (roomId, { silent = false } = {}) => {
    if (!supabase || !roomId) {
      setRoomItems([]);
      setRoomReviews([]);
      return;
    }

    if (!silent) {
      setItemsLoading(true);
      setItemsError('');
    }

    try {
      const [itemsRes, reviewsRes] = await Promise.all([
        supabase
          .from('room_items')
          .select('*')
          .eq('room_id', roomId)
          .order('created_at', { ascending: false }),
        supabase
          .from('item_reviews')
          .select('*')
          .eq('room_id', roomId)
          .order('updated_at', { ascending: false }),
      ]);

      if (itemsRes.error) throw itemsRes.error;
      setRoomItems(itemsRes.data || []);

      if (!reviewsRes.error) {
        setRoomReviews(reviewsRes.data || []);
      }
    } catch (err) {
      if (!silent) {
        setItemsError(err?.message || 'No se pudieron cargar los elementos de la sala.');
      }
    } finally {
      if (!silent) setItemsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    loadProfile(userId);
    loadRooms();
  }, [userId, loadProfile, loadRooms]);

  useEffect(() => {
    if (!activeRoom) return;
    if (activeRoom.theme_palette) {
      setPaletteId(activeRoom.theme_palette);
    }
    if (activeRoom.theme_mode === 'day' || activeRoom.theme_mode === 'night') {
      setThemeMode(activeRoom.theme_mode);
    }
    const nextAcc = activeRoom.slime_accessory || getStoredAccessory(activeRoom.id);
    setEquippedAccessory(nextAcc);
  }, [activeRoom]);

  useEffect(() => {
    if (!activeRoomId) return;
    loadRoomItems(activeRoomId);
  }, [activeRoomId, loadRoomItems]);

  const handleRealtimeSync = useCallback(() => {
    if (activeRoomId) {
      loadRoomItems(activeRoomId, { silent: true });
    }
  }, [activeRoomId, loadRoomItems]);

  const { liveNotice, dismissLiveNotice } = useRoomRealtime({
    roomId: activeRoomId,
    currentUserId: userId,
    onSyncRequested: handleRealtimeSync,
  });

  function handleSelectRoom(roomId) {
    setActiveRoomId(roomId);
    if (userId) localStorage.setItem(activeRoomStorageKey(userId), roomId);
    setMood('calm');
  }

  function handleRoomCreated(newRoom) {
    const withRole = { ...newRoom, member_role: 'owner' };
    setRooms((prev) => [...prev.filter((r) => r.id !== newRoom.id), withRole]);
    setActiveRoomId(newRoom.id);
    if (userId) localStorage.setItem(activeRoomStorageKey(userId), newRoom.id);
  }

  async function handleRoomJoined(joinedRoomId) {
    await loadRooms(joinedRoomId);
  }

  function handleRoomUpdated(updatedRoom) {
    if (!updatedRoom) return;
    setRooms((prev) =>
      prev.map((room) =>
        room.id === updatedRoom.id ? { ...room, ...updatedRoom } : room
      )
    );
  }

  function handleRoomLeft(leftRoomId) {
    setRooms((prev) => {
      const remaining = prev.filter((room) => room.id !== leftRoomId);
      const nextActive = remaining[0]?.id || '';
      setActiveRoomId(nextActive);
      if (userId) {
        if (nextActive) {
          localStorage.setItem(activeRoomStorageKey(userId), nextActive);
        } else {
          localStorage.removeItem(activeRoomStorageKey(userId));
        }
      }
      return remaining;
    });
  }

  function handleItemAdded(newItem) {
    if (!newItem || newItem.room_id !== activeRoomId) return;
    setRoomItems((prev) => [newItem, ...prev.filter((entry) => entry.id !== newItem.id)]);
  }

  function handleItemUpdated(updatedItem) {
    if (!updatedItem) return;
    setRoomItems((prev) =>
      prev.map((entry) => (entry.id === updatedItem.id ? updatedItem : entry))
    );
  }

  function handleItemRemoved(itemId) {
    setRoomItems((prev) => prev.filter((entry) => entry.id !== itemId));
  }

  function handleReviewSaved(savedReview) {
    if (!savedReview) return;
    setRoomReviews((prev) => [
      savedReview,
      ...prev.filter((entry) => entry.id !== savedReview.id),
    ]);
  }

  async function handleEquipAccessory(nextAccessoryId) {
    const cleanId = nextAccessoryId || 'none';
    setEquippedAccessory(cleanId);
    setStoredAccessory(activeRoomId || 'default', cleanId);
    setMood('excited');

    if (supabase && activeRoomId) {
      setRooms((prev) =>
        prev.map((r) => (r.id === activeRoomId ? { ...r, slime_accessory: cleanId } : r))
      );
      await supabase
        .from('rooms')
        .update({ slime_accessory: cleanId })
        .eq('id', activeRoomId);
    }
  }

  async function handleBuyShopItem(shopItem) {
    const nextOwned = [...new Set([...purchasedAccessories, shopItem.id])];
    const nextSpent = spentCoins + shopItem.price;

    setPurchasedAccessories(nextOwned);
    setSpentCoins(nextSpent);
    setStoredOwnedAccessories(userId || 'default', nextOwned);
    setStoredSpentCoins(userId || 'default', nextSpent);
    setMood('excited');

    if (supabase && userId) {
      await supabase
        .from('profiles')
        .update({
          owned_accessories: nextOwned,
          slime_coins_spent: nextSpent,
        })
        .eq('id', userId);
    }
  }

  function handleSelectPalette(nextId) {
    setPaletteId(nextId);
    setMood('happy');
  }

  function handleSelectMode(nextMode) {
    setThemeMode(nextMode);
    setMood(nextMode === 'night' ? 'sleepy' : 'calm');
  }

  function handleToggleMode() {
    handleSelectMode(themeMode === 'night' ? 'day' : 'night');
  }

  function handleToggleSlimeCursor(nextEnabled) {
    setSlimeCursorEnabled(nextEnabled);
    try {
      localStorage.setItem(CURSOR_PREF_KEY, nextEnabled ? 'on' : 'off');
    } catch {
      // Ignoramos si no hay almacenamiento
    }
  }

  function handleSlimeTap() {
    setSlimeTaps(incrementSlimeTaps());
    setMood((prev) => {
      const next = (MOOD_CYCLE.indexOf(prev) + 1) % MOOD_CYCLE.length;
      return MOOD_CYCLE[next];
    });

    const today = getTodayDateKey();
    const alreadyPetted = dailyPetDays.includes(today);

    if (!alreadyPetted) {
      const nextDays = [...dailyPetDays, today];
      setDailyPetDays(nextDays);
      setStoredDailyPetDays(userId || 'default', nextDays);
      if (supabase && userId) {
        supabase
          .from('profiles')
          .update({ slime_pet_days: nextDays })
          .eq('id', userId)
          .then(() => {});
      }
      return { awardedToday: true };
    }

    return { awardedToday: false };
  }

  async function handleSignOut() {
    if (!supabase) return;
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        await supabase.auth.signOut({ scope: 'local' });
        setSession(null);
      }
    } finally {
      setSigningOut(false);
    }
  }

  async function handleCheckManifest() {
    setManifestState({ status: 'loading', text: 'Comprobando…' });
    try {
      const manifestHref =
        document.querySelector('link[rel="manifest"]')?.getAttribute('href') ||
        '/api/manifest';
      const res = await fetch(manifestHref);
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      const data = await res.json();
      setManifestState({
        status: 'ok',
        text: `${data.name} · ${data.theme_color}`,
      });
      setMood('excited');
    } catch {
      setManifestState({
        status: 'local',
        text: 'No se pudo leer el manifiesto PWA',
      });
    }
  }

  async function handleTriggerNativeInstall() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    setDeferredInstallPrompt(null);
  }

  const completedItems = roomItems.filter((i) => i.status === 'completed');
  const pendingCount = roomItems.filter((i) => i.status === 'pending').length;
  const completedCount = completedItems.length;
  const myVerifiedReviewsCount = roomReviews.filter((r) => r.user_id === userId).length;
  const pettedToday = dailyPetDays.includes(getTodayDateKey());

  const evaluatedAchievements = useMemo(() => {
    const moviesDone = completedItems.filter((i) => i.category === 'movie').length;
    const seriesDone = completedItems.filter((i) => i.category === 'series').length;
    const plansDone = completedItems.filter(
      (i) => i.category !== 'movie' && i.category !== 'series'
    ).length;
    const totalMinutes = completedItems.reduce(
      (acc, item) => acc + (Number(item.duration_minutes) || 0),
      0
    );

    return evaluateAchievements({
      totalItems: roomItems.length,
      totalCompleted: completedCount,
      moviesDone,
      seriesDone,
      plansDone,
      totalHours: Math.floor(totalMinutes / 60),
      reviewsCount: myVerifiedReviewsCount,
      dailyPetCount: dailyPetDays.length,
    });
  }, [
    roomItems.length,
    completedItems,
    completedCount,
    myVerifiedReviewsCount,
    dailyPetDays.length,
  ]);

  const unlockedAchievements = evaluatedAchievements.filter((a) => a.unlocked);

  const inventoryIds = useMemo(() => {
    const fromAchievements = unlockedAchievements
      .map((a) => a.accessoryId)
      .filter(Boolean);
    return [...new Set([...fromAchievements, ...purchasedAccessories])];
  }, [unlockedAchievements, purchasedAccessories]);

  const earnedCoins = useMemo(
    () =>
      calculateEarnedCoins({
        totalItems: roomItems.length,
        totalCompleted: completedCount,
        reviewsCount: myVerifiedReviewsCount,
        unlockedAchievementsCount: unlockedAchievements.length,
        dailyPetCount: dailyPetDays.length,
      }),
    [
      roomItems.length,
      completedCount,
      myVerifiedReviewsCount,
      unlockedAchievements.length,
      dailyPetDays.length,
    ]
  );

  const availableCoins = Math.max(0, earnedCoins - spentCoins);

  return (
    <>
      <SlimeCursor enabled={slimeCursorEnabled} />
      <CabinScene />

      {session && !isRecovery && (
        <RoamingSlime
          enabled={slimeMotion}
          followCursor={followCursor}
          palette={activePalette}
          mood={mood}
          accessory={equippedAccessory}
          onInteract={handleSlimeTap}
        />
      )}

      {session && !isRecovery && (
        <AiSlimeDock
          activeRoom={activeRoom}
          roomItems={roomItems}
          activePalette={activePalette}
          onItemAdded={handleItemAdded}
          onCatalogUpdated={() => setCatalogRefreshNonce((n) => n + 1)}
          onMoodChange={setMood}
        />
      )}

      {session && !isRecovery && (
        <QuickDeciderModal
          isOpen={deciderOpen}
          onClose={() => setDeciderOpen(false)}
          activeRoom={activeRoom}
          items={roomItems}
          onItemUpdated={handleItemUpdated}
          onMoodChange={setMood}
          onNavigateToLibrary={() => setActiveView('rooms')}
        />
      )}

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        deferredPrompt={deferredInstallPrompt}
        onTriggerInstall={handleTriggerNativeInstall}
      />

      {session && !isRecovery && liveNotice && (
        <div className="realtime-toast" role="status" aria-live="polite">
          <span className="brand-dot" />
          <span>{liveNotice.text}</span>
          <button
            type="button"
            className="realtime-toast-close"
            onClick={dismissLiveNotice}
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>
      )}

      <main className="app-shell">
        <header className="liquid-card topbar">
          <div className="brand-group">
            <button
              type="button"
              className={`brand-home-btn ${activeView === 'catalog' ? 'is-active' : ''}`}
              onClick={() => setActiveView('catalog')}
              title="Inicio · Catálogo de Películas y Series"
            >
              <span className="brand-dot" />
              <span className="brand-title">Mariva Mood</span>
            </button>
          </div>

          {session && !isRecovery && (
            <nav className="main-nav" aria-label="Secciones principales">
              {MAIN_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`nav-pill-btn ${activeView === tab.id ? 'is-active' : ''}`}
                  onClick={() => setActiveView(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          )}

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-pill-btn"
              onClick={handleToggleMode}
              title="Cambiar entre Día y Noche"
            >
              {themeMode === 'night' ? 'Día' : 'Noche'}
            </button>

            {session && !isRecovery && (
              <UserMenu
                profile={profile}
                email={session.user.email}
                activeView={activeView}
                signingOut={signingOut}
                onNavigate={setActiveView}
                onOpenInstallModal={() => setInstallModalOpen(true)}
                onSignOut={handleSignOut}
              />
            )}
          </div>
        </header>

        {!isSupabaseConfigured ? (
          <section className="liquid-card hero-card">
            <div>
              <div className="hero-eyebrow">Faltan variables de Supabase</div>
              <h2 className="hero-heading">Conecta tu proyecto para abrir la puerta</h2>
              <p className="hero-copy">
                Añade <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en
                Vercel y recarga.
              </p>
            </div>
            <SlimeMascot
              palette={activePalette}
              mood="sleepy"
              accessory={equippedAccessory}
              message="Cuando pongas las claves, entro contigo."
              size={188}
              onInteract={handleSlimeTap}
            />
          </section>
        ) : !authReady ? (
          <section className="liquid-card hero-card">
            <div>
              <div className="hero-eyebrow">Comprobando acceso</div>
              <h2 className="hero-heading">Cargando…</h2>
              <p className="hero-copy">Recuperando tu sesión guardada en este dispositivo.</p>
            </div>
          </section>
        ) : !session || isRecovery ? (
          <section className="auth-only-wrap">
            <AuthPanel
              isRecovery={isRecovery}
              onPasswordUpdated={() => setIsRecovery(false)}
              onMoodChange={setMood}
              onUsernameResolved={(u) =>
                setProfile((prev) => ({ ...(prev || {}), username: u }))
              }
            />
          </section>
        ) : activeView === 'catalog' ? (
          <CatalogView
            activeRoom={activeRoom}
            roomItems={roomItems}
            pendingCount={pendingCount}
            isAdmin={profile?.role === 'admin'}
            refreshNonce={catalogRefreshNonce}
            onItemAdded={handleItemAdded}
            onOpenDecider={() => setDeciderOpen(true)}
            onNavigate={setActiveView}
            onMoodChange={setMood}
          />
        ) : activeView === 'rooms' ? (
          <>
            <section className="liquid-card panel-card">
              <div className="panel-header-row">
                <div>
                  <h2 className="panel-title">Salas y Listas compartidas</h2>
                  <p className="panel-subtitle">
                    Organiza tus listas personales o compartidas con tu pareja y amigos.
                  </p>
                </div>
                {activeRoom && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setDeciderOpen(true)}
                  >
                    ¿Qué elegimos hoy? ({pendingCount})
                  </button>
                )}
              </div>

              <div className="rooms-guide-grid">
                <div className="rooms-guide-card">
                  <div className="search-result-title">1. ¿Qué es una Sala?</div>
                  <p className="panel-subtitle">
                    Es vuestro espacio privado sincronizado en tiempo real. Todo lo que añadáis o
                    marquéis como visto aparece al instante en los dispositivos de todos los
                    miembros.
                  </p>
                </div>

                <div className="rooms-guide-card">
                  <div className="search-result-title">2. Invitar con un código</div>
                  <p className="panel-subtitle">
                    Crea una sala y comparte su código de invitación para que tu pareja o amigos
                    se unan desde «Unirse con código».
                  </p>
                </div>

                <div className="rooms-guide-card">
                  <div className="search-result-title">3. Listas y otras categorías</div>
                  <p className="panel-subtitle">
                    Además de vuestras películas y series del catálogo, aquí podéis guardar{' '}
                    <strong>juegos, planes, comida, libros o viajes</strong> y escribir vuestras
                    reseñas.
                  </p>
                </div>
              </div>
            </section>

            {activeRoom && (
              <RoomHubCard
                activeRoom={activeRoom}
                currentUserId={userId}
                onRoomUpdated={handleRoomUpdated}
                onRoomLeft={handleRoomLeft}
                onMoodChange={setMood}
              />
            )}

            <RoomsPanel
              rooms={rooms}
              activeRoom={activeRoom}
              loading={roomsLoading}
              errorText={roomsError}
              themeMode={themeMode}
              paletteId={paletteId}
              onSelectRoom={handleSelectRoom}
              onRefreshRooms={() => loadRooms(activeRoomId)}
              onRoomCreated={handleRoomCreated}
              onRoomJoined={handleRoomJoined}
              onMoodChange={setMood}
            />

            <RoomItemsPanel
              activeRoom={activeRoom}
              items={roomItems}
              reviews={roomReviews}
              currentUserId={userId}
              loading={itemsLoading}
              errorText={itemsError}
              onRefreshItems={() => loadRoomItems(activeRoomId)}
              onItemAdded={handleItemAdded}
              onItemUpdated={handleItemUpdated}
              onItemRemoved={handleItemRemoved}
              onReviewSaved={handleReviewSaved}
              onMoodChange={setMood}
            />
          </>
        ) : activeView === 'slime' ? (
          <SlimeWardrobeView
            palette={activePalette}
            mood={mood}
            equippedAccessory={equippedAccessory}
            inventoryIds={inventoryIds}
            availableCoins={availableCoins}
            earnedCoins={earnedCoins}
            pettedToday={pettedToday}
            onEquipAccessory={handleEquipAccessory}
            onBuyShopItem={handleBuyShopItem}
            onSlimeTap={handleSlimeTap}
            onNavigate={setActiveView}
          />
        ) : activeView === 'stats' || activeView === 'achievements' ? (
          <StatsView
            mode="stats"
            activeRoom={activeRoom}
            items={roomItems}
            reviewsCount={myVerifiedReviewsCount}
            dailyPetCount={dailyPetDays.length}
            onNavigate={setActiveView}
          />
        ) : activeView === 'admin' && profile?.role === 'admin' ? (
          <AdminPanel
            currentUserId={userId}
            onCurrentUserProChanged={(nextPro) =>
              setProfile((prev) => ({ ...(prev || {}), is_pro: nextPro }))
            }
            onRoomsChanged={() => loadRooms(activeRoomId)}
          />
        ) : (
          <SettingsView
            mode={activeView === 'customize' ? 'customize' : 'settings'}
            session={session}
            profile={profile}
            paletteId={paletteId}
            themeMode={themeMode}
            slimeCursorEnabled={slimeCursorEnabled}
            manifestState={manifestState}
            onSelectPalette={handleSelectPalette}
            onSelectMode={handleSelectMode}
            onToggleSlimeCursor={handleToggleSlimeCursor}
            onCheckManifest={handleCheckManifest}
            onProfileUpdated={(updated) => setProfile(updated)}
          />
        )}
      </main>
    </>
  );
}