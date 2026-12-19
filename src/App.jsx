import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminPanel from './components/AdminPanel.jsx';
import AiSlimeDock from './components/AiSlimeDock.jsx';
import AuthPanel from './components/AuthPanel.jsx';
import CabinScene from './components/CabinScene.jsx';
import QuickDeciderModal from './components/QuickDeciderModal.jsx';
import RoamingSlime from './components/RoamingSlime.jsx';
import RoomHubCard from './components/RoomHubCard.jsx';
import RoomItemsPanel from './components/RoomItemsPanel.jsx';
import RoomsPanel from './components/RoomsPanel.jsx';
import SearchProbe from './components/SearchProbe.jsx';
import SettingsView from './components/SettingsView.jsx';
import SlimeCursor from './components/SlimeCursor.jsx';
import SlimeMascot from './components/SlimeMascot.jsx';
import SlimeWardrobeView from './components/SlimeWardrobeView.jsx';
import StatsView from './components/StatsView.jsx';
import UserMenu from './components/UserMenu.jsx';
import { useRoomRealtime } from './hooks/useRoomRealtime.js';
import {
  calculateEarnedCoins,
  evaluateAchievements,
  getSlimeTaps,
  getStoredAccessory,
  getStoredDailyPetDays,
  getStoredOwnedAccessories,
  getStoredSpentCoins,
  getTodayDateKey,
  incrementSlimeTaps,
  setStoredAccessory,
  setStoredDailyPetDays,
  setStoredOwnedAccessories,
  setStoredSpentCoins,
} from './lib/achievements.js';
import { applyTheme, getInitialPreferences, getPaletteById } from './lib/palettes.js';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';

const SLIME_PHRASES = {
  night: [
    'La fogata ya está encendida.',
    'Buena hora para elegir algo tranquilo.',
    'Todo listo en la cabaña.',
    '¿Nos damos un respiro antes de decidir?',
  ],
  day: [
    'Hace buen día para organizar un plan.',
    'Aquí tienes todo a mano, sin prisas.',
    'Un color nuevo siempre sienta bien.',
    '¿Qué nos apetece apuntar hoy?',
  ],
};

const MOOD_CYCLE = ['happy', 'excited', 'calm', 'sleepy'];

const MAIN_TABS = [
  { id: 'library', label: 'Explorar y Listas' },
  { id: 'slime', label: 'Slime y Tienda' },
  { id: 'stats', label: 'Estadísticas' },
];

const CURSOR_PREF_KEY = 'marivamood_slime_cursor';
const FOLLOW_CURSOR_KEY = 'marivamood_slime_follow';

function activeRoomStorageKey(userId) {
  return `marivamood_active_room_${userId}`;
}

function getInitialCursorPref() {
  try {
    return localStorage.getItem(CURSOR_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

function getInitialFollowPref() {
  try {
    return localStorage.getItem(FOLLOW_CURSOR_KEY) !== 'off';
  } catch {
    return true;
  }
}

export default function App() {
  const initial = useMemo(() => getInitialPreferences(), []);
  const [paletteId, setPaletteId] = useState(initial.palette);
  const [themeMode, setThemeMode] = useState(initial.theme);
  const [mood, setMood] = useState('happy');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [, setSlimeTaps] = useState(() => getSlimeTaps());
  const [dailyPetDays, setDailyPetDays] = useState(() => getStoredDailyPetDays('default'));
  const [slimeCursorEnabled, setSlimeCursorEnabled] = useState(() => getInitialCursorPref());
  const [followCursor, setFollowCursor] = useState(() => getInitialFollowPref());
  const [equippedAccessory, setEquippedAccessory] = useState(() =>
    getStoredAccessory('default')
  );
  const [slimeMotion, setSlimeMotion] = useState(true);
  const [purchasedAccessories, setPurchasedAccessories] = useState([]);
  const [spentCoins, setSpentCoins] = useState(0);
  const [deciderOpen, setDeciderOpen] = useState(false);

  // Vistas: 'cabin' | 'library' | 'slime' | 'stats' | 'settings' | 'customize' | 'achievements' | 'admin'
  const [activeView, setActiveView] = useState('cabin');

  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [isRecovery, setIsRecovery] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [manifestState, setManifestState] = useState({ status: 'idle', text: 'Sin comprobar' });

  const [profile, setProfile] = useState(null);

  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState('');
  const [activeRoomId, setActiveRoomId] = useState('');

  const [roomItems, setRoomItems] = useState([]);
  const [roomReviews, setRoomReviews] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState('');

  const userId = session?.user?.id || '';
  const activePalette = useMemo(() => getPaletteById(paletteId), [paletteId]);
  const activeRoom = useMemo(
    () => rooms.find((room) => room.id === activeRoomId) || null,
    [rooms, activeRoomId]
  );
  const currentPhrase = SLIME_PHRASES[themeMode][phraseIdx % SLIME_PHRASES[themeMode].length];
  const activeUsername = profile?.username || session?.user?.user_metadata?.username || '';
  const displayName =
    profile?.display_name ||
    (activeUsername ? `@${activeUsername}` : session?.user?.email || 'Cuenta activa');

  useEffect(() => {
    applyTheme(paletteId, themeMode);
  }, [paletteId, themeMode]);

  useEffect(() => {
    if (activeRoom) {
      const nextAcc =
        activeRoom.slime_accessory || getStoredAccessory(activeRoom.id) || 'none';
      setEquippedAccessory(nextAcc);
      setSlimeMotion(activeRoom.slime_motion !== false);
    } else {
      setEquippedAccessory(getStoredAccessory('default'));
      setSlimeMotion(true);
    }
  }, [activeRoom]);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data?.session || null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      setAuthReady(true);

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
        setMood('calm');
      } else if (event === 'SIGNED_IN') {
        setMood('excited');
      } else if (event === 'SIGNED_OUT') {
        setIsRecovery(false);
        setProfile(null);
        setRooms([]);
        setActiveRoomId('');
        setRoomItems([]);
        setRoomReviews([]);
        setRoomsError('');
        setItemsError('');
        setActiveView('cabin');
        setMood('happy');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data } = await supabase
      .from('profiles')
      .select(
        'id, username, display_name, avatar_url, role, is_pro, owned_accessories, slime_coins_spent, slime_pet_days'
      )
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setProfile(data);
      const mergedOwned = [
        ...new Set([
          ...(Array.isArray(data.owned_accessories) ? data.owned_accessories : []),
          ...getStoredOwnedAccessories(userId),
        ]),
      ];
      const mergedSpent = Math.max(
        Number(data.slime_coins_spent) || 0,
        getStoredSpentCoins(userId)
      );
      const mergedPetDays = [
        ...new Set([
          ...(Array.isArray(data.slime_pet_days) ? data.slime_pet_days : []),
          ...getStoredDailyPetDays(userId),
        ]),
      ];
      setPurchasedAccessories(mergedOwned);
      setSpentCoins(mergedSpent);
      setDailyPetDays(mergedPetDays);
    } else {
      setPurchasedAccessories(getStoredOwnedAccessories(userId));
      setSpentCoins(getStoredSpentCoins(userId));
      setDailyPetDays(getStoredDailyPetDays(userId));
    }
  }, [userId]);

  const loadRooms = useCallback(
    async (preferredRoomId = '') => {
      if (!supabase || !userId) return;

      setRoomsLoading(true);
      setRoomsError('');

      try {
        const { data: memberships, error: memErr } = await supabase
          .from('room_members')
          .select('room_id, member_role')
          .eq('user_id', userId);

        if (memErr) throw memErr;

        if (!memberships || memberships.length === 0) {
          setRooms([]);
          setActiveRoomId('');
          setRoomItems([]);
          setRoomReviews([]);
          return;
        }

        const roleByRoom = new Map(memberships.map((m) => [m.room_id, m.member_role]));
        const roomIds = memberships.map((m) => m.room_id);

        const { data: roomRows, error: roomErr } = await supabase
          .from('rooms')
          .select(
            'id, name, invite_code, is_pro, max_members, owner_id, theme_mode, palette_id, slime_color, slime_accessory, slime_motion, created_at'
          )
          .in('id', roomIds)
          .order('created_at', { ascending: true });

        if (roomErr) throw roomErr;

        const merged = (roomRows || []).map((room) => ({
          ...room,
          member_role: roleByRoom.get(room.id) || 'member',
        }));

        setRooms(merged);

        const storedId = localStorage.getItem(activeRoomStorageKey(userId)) || '';
        const targetId =
          [preferredRoomId, storedId].find(
            (candidate) => candidate && merged.some((room) => room.id === candidate)
          ) ||
          merged[0]?.id ||
          '';

        setActiveRoomId(targetId);
        if (targetId) localStorage.setItem(activeRoomStorageKey(userId), targetId);
      } catch (error) {
        setRoomsError(error?.message || 'No se pudieron cargar tus salas.');
      } finally {
        setRoomsLoading(false);
      }
    },
    [userId]
  );

  const loadRoomItems = useCallback(async (roomId) => {
    if (!supabase || !roomId) {
      setRoomItems([]);
      setRoomReviews([]);
      return;
    }

    setItemsLoading(true);
    setItemsError('');

    try {
      const [itemsRes, reviewsRes] = await Promise.all([
        supabase
          .from('room_items')
          .select(
            'id, room_id, catalog_id, category, title, year, duration_minutes, synopsis, custom_tags, primary_link, status, created_at, added_by'
          )
          .eq('room_id', roomId)
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(150),
        supabase
          .from('reviews')
          .select('id, room_id, room_item_id, user_id, rating, comment, created_at, updated_at')
          .eq('room_id', roomId)
          .order('updated_at', { ascending: false }),
      ]);

      if (itemsRes.error) throw itemsRes.error;
      setRoomItems(itemsRes.data || []);
      setRoomReviews(reviewsRes.data || []);
    } catch (error) {
      setItemsError(error?.message || 'No se pudieron cargar las fichas de la sala.');
    } finally {
      setItemsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!userId || isRecovery) return;
    loadProfile();
    loadRooms();
  }, [userId, isRecovery, loadProfile, loadRooms]);

  useEffect(() => {
    if (!userId || !activeRoomId || isRecovery) {
      setRoomItems([]);
      setRoomReviews([]);
      return;
    }
    loadRoomItems(activeRoomId);
  }, [userId, activeRoomId, isRecovery, loadRoomItems]);

  const handleRealtimeItemUpsert = useCallback(
    (item) => {
      if (!item || item.room_id !== activeRoomId) return;
      setRoomItems((prev) => {
        const exists = prev.some((entry) => entry.id === item.id);
        if (exists) {
          return prev.map((entry) => (entry.id === item.id ? { ...entry, ...item } : entry));
        }
        return [item, ...prev];
      });
    },
    [activeRoomId]
  );

  const handleRealtimeItemRemove = useCallback((itemId) => {
    if (!itemId) return;
    setRoomItems((prev) => prev.filter((entry) => entry.id !== itemId));
  }, []);

  const handleRealtimeReviewChange = useCallback(
    (payload) => {
      if (payload.eventType === 'DELETE') {
        const deletedId = payload.old?.id;
        if (deletedId) {
          setRoomReviews((prev) => prev.filter((entry) => entry.id !== deletedId));
        }
        return;
      }

      const saved = payload.new;
      if (!saved || saved.room_id !== activeRoomId) return;
      setRoomReviews((prev) => {
        const exists = prev.some((entry) => entry.id === saved.id);
        if (exists) {
          return prev.map((entry) => (entry.id === saved.id ? { ...entry, ...saved } : entry));
        }
        return [saved, ...prev];
      });
    },
    [activeRoomId]
  );

  const handleRealtimeRoomUpdate = useCallback((updatedRoom) => {
    if (!updatedRoom?.id) return;
    setRooms((prev) =>
      prev.map((room) => (room.id === updatedRoom.id ? { ...room, ...updatedRoom } : room))
    );
  }, []);

  const { partnerOnline, liveNotice, dismissLiveNotice } = useRoomRealtime({
    roomId: !isRecovery ? activeRoomId : '',
    userId: !isRecovery ? userId : '',
    onItemUpsert: handleRealtimeItemUpsert,
    onItemRemove: handleRealtimeItemRemove,
    onReviewChange: handleRealtimeReviewChange,
    onRoomUpdate: handleRealtimeRoomUpdate,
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

  async function handleToggleSlimeMotion(nextMotion) {
    setSlimeMotion(nextMotion);
    if (supabase && activeRoomId) {
      setRooms((prev) =>
        prev.map((r) => (r.id === activeRoomId ? { ...r, slime_motion: nextMotion } : r))
      );
      await supabase
        .from('rooms')
        .update({ slime_motion: nextMotion })
        .eq('id', activeRoomId);
    }
  }

  function handleToggleFollowCursor(nextFollow) {
    setFollowCursor(nextFollow);
    try {
      localStorage.setItem(FOLLOW_CURSOR_KEY, nextFollow ? 'on' : 'off');
    } catch {
      // Ignoramos si el almacenamiento está restringido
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
    setPhraseIdx((prev) => prev + 1);
  }

  function handleSelectMode(nextMode) {
    setThemeMode(nextMode);
    setMood(nextMode === 'night' ? 'sleepy' : 'calm');
    setPhraseIdx(0);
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
    setPhraseIdx((prev) => prev + 1);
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
      const res = await fetch(`/api/manifest?color=${encodeURIComponent(paletteId)}`);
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
        text: 'En local no corre /api; pruébalo en Vercel',
      });
    }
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
          onNavigateToLibrary={() => setActiveView('library')}
        />
      )}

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
              className="brand-home-btn"
              onClick={() => setActiveView('cabin')}
              title="Volver al inicio (Cabaña)"
            >
              <span className="brand-dot" />
              <span className="brand-title">Mariva Mood</span>
            </button>

            {session && !isRecovery && activeRoom && (
              <>
                <span className="brand-badge">
                  {activeRoom.name} {activeRoom.is_pro ? '· Pro' : ''}
                </span>
                <span
                  className={`presence-pill ${partnerOnline ? 'is-online' : ''}`}
                  title={
                    partnerOnline
                      ? 'Ambas estáis conectadas en esta sala ahora mismo'
                      : 'Sincronización en vivo activa'
                  }
                >
                  <span className="presence-dot" />
                  {partnerOnline ? 'En línea contigo' : 'En vivo'}
                </span>
              </>
            )}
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
              <h2 className="hero-heading">Preparando la cabaña…</h2>
              <p className="hero-copy">Recuperando tu sesión guardada en este dispositivo.</p>
            </div>
            <SlimeMascot
              palette={activePalette}
              mood="calm"
              accessory={equippedAccessory}
              message="Un segundito."
              size={176}
              onInteract={handleSlimeTap}
            />
          </section>
        ) : !session || isRecovery ? (
          <section className="auth-layout">
            <div className="liquid-card hero-intro-card">
              <div className="hero-eyebrow">
                {themeMode === 'night' ? 'Noche en la cabaña' : 'Día en la cabaña'} ·{' '}
                {activePalette.name}
              </div>
              <h2 className="hero-heading">Tu refugio para decidir sin dar vueltas</h2>
              <p className="hero-copy">
                Entra con tu <strong>@usuario</strong> o correo para acceder a tus salas y
                colecciones.
              </p>
              <SlimeMascot
                palette={activePalette}
                mood={mood}
                accessory={equippedAccessory}
                message={currentPhrase}
                size={184}
                onInteract={handleSlimeTap}
              />
            </div>

            <AuthPanel
              isRecovery={isRecovery}
              onPasswordUpdated={() => setIsRecovery(false)}
              onMoodChange={setMood}
              onUsernameResolved={(u) =>
                setProfile((prev) => ({ ...(prev || {}), username: u }))
              }
            />
          </section>
        ) : activeView === 'cabin' ? (
          <>
            <section className="liquid-card hero-card is-single-col">
              <div>
                <div className="hero-eyebrow">
                  {activeRoom
                    ? `Sala activa: ${activeRoom.name} · ${activeRoom.is_pro ? 'Pro' : 'Gratis'}`
                    : `Cabaña · ${activePalette.name}`}
                </div>
                <h2 className="hero-heading">Hola, {displayName}</h2>
                <p className="hero-copy">
                  {activeRoom
                    ? `Tenéis ${pendingCount} pendiente(s) y ${completedCount} completada(s) en «${activeRoom.name}».`
                    : 'Crea vuestra primera sala abajo o únete con un código para empezar.'}
                </p>
                <div className="hero-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setActiveView('library')}
                  >
                    Ir a Explorar y Listas
                  </button>

                  {activeRoom && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setDeciderOpen(true)}
                    >
                      ¿Qué elegimos hoy? ({pendingCount})
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setActiveView('slime')}
                  >
                    Personalizar Slime ({availableCoins} monedas)
                  </button>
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
          </>
        ) : activeView === 'library' ? (
          <div className="bento-grid">
            <SearchProbe
              activeRoom={activeRoom}
              onItemAdded={handleItemAdded}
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
          </div>
        ) : activeView === 'slime' ? (
          <SlimeWardrobeView
            palette={activePalette}
            mood={mood}
            slimeMotion={slimeMotion}
            followCursor={followCursor}
            equippedAccessory={equippedAccessory}
            inventoryIds={inventoryIds}
            availableCoins={availableCoins}
            earnedCoins={earnedCoins}
            pettedToday={pettedToday}
            onEquipAccessory={handleEquipAccessory}
            onBuyShopItem={handleBuyShopItem}
            onToggleSlimeMotion={handleToggleSlimeMotion}
            onToggleFollowCursor={handleToggleFollowCursor}
            onSlimeTap={handleSlimeTap}
            onNavigate={setActiveView}
          />
        ) : activeView === 'stats' || activeView === 'achievements' ? (
          <StatsView
            mode={activeView}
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
            onBackToCabin={() => setActiveView('cabin')}
          />
        ) : (
          <SettingsView
            mode={activeView === 'customize' ? 'customize' : 'settings'}
            session={session}
            profile={profile}
            paletteId={paletteId}
            themeMode={themeMode}
            slimeMood={mood}
            slimeCursorEnabled={slimeCursorEnabled}
            manifestState={manifestState}
            onSelectPalette={handleSelectPalette}
            onSelectMode={handleSelectMode}
            onSlimeMoodChange={setMood}
            onToggleSlimeCursor={handleToggleSlimeCursor}
            onCheckManifest={handleCheckManifest}
            onProfileUpdated={(updated) => setProfile(updated)}
            onBackToCabin={() => setActiveView('cabin')}
          />
        )}
      </main>
    </>
  );
}