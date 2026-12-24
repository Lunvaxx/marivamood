import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../lib/api.js';
import { getSafeHref } from '../lib/categories.js';
import { supabase } from '../lib/supabase.js';

const POSTER_CACHE_KEY = 'marivamood_poster_cache_v4';
const HIDDEN_STARTERS_KEY = 'marivamood_hidden_starters_v1';
const ITEMS_PER_PAGE = 60;

const STREAMING_PLATFORMS = [
  'Netflix',
  'Prime Video',
  'Disney+',
  'Max',
  'Movistar+',
  'Apple TV+',
  'SkyShowtime',
  'Filmin',
  'Crunchyroll',
  'Rakuten TV',
  'Atresplayer',
  'RTVE Play',
  'Pluto TV',
  'Mitele',
  'YouTube',
  'Otra plataforma',
];

const PLATFORM_ALIASES = new Map([
  ['netflix', 'Netflix'],
  ['prime video', 'Prime Video'],
  ['amazon prime video', 'Prime Video'],
  ['amazon video', 'Prime Video'],
  ['disney+', 'Disney+'],
  ['disney plus', 'Disney+'],
  ['max', 'Max'],
  ['hbo max', 'Max'],
  ['hbo', 'Max'],
  ['movistar+', 'Movistar+'],
  ['movistar plus+', 'Movistar+'],
  ['movistar plus', 'Movistar+'],
  ['apple tv+', 'Apple TV+'],
  ['apple tv plus', 'Apple TV+'],
  ['apple tv', 'Apple TV+'],
  ['skyshowtime', 'SkyShowtime'],
  ['filmin', 'Filmin'],
  ['crunchyroll', 'Crunchyroll'],
  ['rakuten tv', 'Rakuten TV'],
  ['atresplayer', 'Atresplayer'],
  ['rtve play', 'RTVE Play'],
  ['pluto tv', 'Pluto TV'],
  ['mitele', 'Mitele'],
  ['youtube', 'YouTube'],
]);

function normalizeStreamingPlatform(rawName) {
  const clean = String(rawName || '').trim();
  if (!clean) return null;
  return PLATFORM_ALIASES.get(clean.toLowerCase()) || null;
}

const FEATURED_STARTERS = [
  {
    source: 'wikidata',
    external_id: 'Q106589659',
    category: 'series',
    title: 'Arcane',
    original_title: 'Arcane',
    year: 2021,
    seasons: 2,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/374/936781.jpg',
    genres: ['Animación', 'Ciencia ficción', 'Acción'],
    synopsis:
      'En medio de la tensión entre la utópica Piltover y la oprimida Zaun, dos hermanas luchan en bandos opuestos de una guerra entre tecnologías mágicas y convicciones.',
    accent: 'linear-gradient(135deg, #2a1b4e 0%, #5b2c82 55%, #1d3557 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q13417189',
    category: 'movie',
    title: 'Interstellar',
    original_title: 'Interstellar',
    year: 2014,
    duration_minutes: 169,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/b/bc/Interstellar_film_poster.jpg',
    genres: ['Ciencia ficción', 'Drama', 'Aventura'],
    synopsis:
      'Un grupo de exploradores viaja a través de un agujero de gusano en el espacio en un intento por asegurar la supervivencia de la humanidad.',
    accent: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 55%, #3b5249 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q1079',
    category: 'series',
    title: 'Breaking Bad',
    original_title: 'Breaking Bad',
    year: 2008,
    seasons: 5,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/501/1253519.jpg',
    genres: ['Drama', 'Suspense', 'Crimen'],
    synopsis:
      'Un profesor de química de instituto diagnosticado con cáncer de pulmón inoperable recurre a fabricar y vender metanfetamina para asegurar el futuro de su familia.',
    accent: 'linear-gradient(135deg, #163020 0%, #2c5e3b 55%, #6b705c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q155653',
    category: 'movie',
    title: 'El viaje de Chihiro',
    original_title: 'Spirited Away',
    year: 2001,
    duration_minutes: 125,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/d/db/Spirited_Away_Japanese_poster.png',
    genres: ['Animación', 'Fantasía', 'Aventura'],
    synopsis:
      'Durante el traslado a su nuevo hogar, una niña de diez años entra en un mundo gobernado por dioses, brujas y espíritus donde los humanos se transforman en bestias.',
    accent: 'linear-gradient(135deg, #3d2645 0%, #832161 55%, #2b4162 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q19798734',
    category: 'series',
    title: 'Stranger Things',
    original_title: 'Stranger Things',
    year: 2016,
    seasons: 4,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/595/1489169.jpg',
    genres: ['Ciencia ficción', 'Terror', 'Misterio'],
    synopsis:
      'Cuando un niño desaparece en un pequeño pueblo en los años 80, sus amigos, su familia y la policía descubren experimentos secretos y fuerzas sobrenaturales.',
    accent: 'linear-gradient(135deg, #3b0d11 0%, #781d26 55%, #1b1f3b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q25188',
    category: 'movie',
    title: 'Origen (Inception)',
    original_title: 'Inception',
    year: 2010,
    duration_minutes: 148,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg',
    genres: ['Ciencia ficción', 'Acción', 'Suspense'],
    synopsis:
      'A un ladrón que roba secretos corporativos a través de la tecnología de compartir sueños se le encomienda la tarea inversa de implantar una idea en la mente de un director.',
    accent: 'linear-gradient(135deg, #1b263b 0%, #415a77 55%, #2b2d42 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q104850608',
    category: 'series',
    title: 'The Last of Us',
    original_title: 'The Last of Us',
    year: 2023,
    seasons: 2,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/563/1409008.jpg',
    genres: ['Drama', 'Ciencia ficción', 'Aventura'],
    synopsis:
      'Veinte años después de que la civilización moderna haya sido destruida, un superviviente endurecido es contratado para sacar a una joven de una zona de cuarentena.',
    accent: 'linear-gradient(135deg, #283618 0%, #4a5d23 55%, #3d342b 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q61448040',
    category: 'movie',
    title: 'Parásitos',
    original_title: 'Parasite',
    year: 2019,
    duration_minutes: 132,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/5/53/Parasite_%282019_film%29.png',
    genres: ['Suspense', 'Drama', 'Comedia negra'],
    synopsis:
      'La codicia y la discriminación de clases amenazan la recién formada relación simbiótica entre la adinerada familia Park y el empobrecido clan Kim.',
    accent: 'linear-gradient(135deg, #1f2421 0%, #216869 55%, #49a078 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q28443741',
    category: 'series',
    title: 'Dark',
    original_title: 'Dark',
    year: 2017,
    seasons: 3,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/504/1262352.jpg',
    genres: ['Ciencia ficción', 'Misterio', 'Suspense'],
    synopsis:
      'La desaparición de dos niños en un pueblo alemán saca a la luz la doble vida y las relaciones fracturadas entre cuatro familias a través de distintas generaciones.',
    accent: 'linear-gradient(135deg, #181c24 0%, #2f3e46 55%, #52796f 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q20856803',
    category: 'movie',
    title: 'La La Land',
    original_title: 'La La Land',
    year: 2016,
    duration_minutes: 128,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/a/ab/La_La_Land_%28film%29.png',
    genres: ['Romance', 'Musical', 'Drama'],
    synopsis:
      'Mientras persiguen sus sueños en Los Ángeles, un pianista de jazz y una aspirante a actriz se enamoran mientras intentan reconciliar sus aspiraciones profesionales.',
    accent: 'linear-gradient(135deg, #240046 0%, #5a189a 55%, #3c096c 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q76448600',
    category: 'movie',
    title: 'Spider-Man: Cruzando el Multiverso',
    original_title: 'Spider-Man: Across the Spider-Verse',
    year: 2023,
    duration_minutes: 140,
    cover_url: 'https://upload.wikimedia.org/wikipedia/en/b/b4/Spider-Man-_Across_the_Spider-Verse_poster.jpg',
    genres: ['Animación', 'Acción', 'Aventura'],
    synopsis:
      'Miles Morales se embarca en una aventura épica a través del multiverso junto a Gwen Stacy y un nuevo equipo de Spider-Personas para proteger su existencia.',
    accent: 'linear-gradient(135deg, #4a0e2e 0%, #9b2242 55%, #1d3557 100%)',
  },
  {
    source: 'wikidata',
    external_id: 'Q85795211',
    category: 'series',
    title: 'Gambito de dama',
    original_title: "The Queen's Gambit",
    year: 2020,
    seasons: 1,
    cover_url: 'https://static.tvmaze.com/uploads/images/medium_portrait/277/693622.jpg',
    genres: ['Drama'],
    synopsis:
      'Huérfana y prodigio del ajedrez, Beth Harmon lucha contra las adicciones en su búsqueda por convertirse en la mejor jugadora del mundo en plena Guerra Fría.',
    accent: 'linear-gradient(135deg, #2b2d42 0%, #5c5470 55%, #352f44 100%)',
  },
];

const FALLBACK_GRADIENTS = [
  'linear-gradient(145deg, #162e26 0%, #264d3e 52%, #13221c 100%)',
  'linear-gradient(145deg, #1c233b 0%, #34426b 52%, #151a2c 100%)',
  'linear-gradient(145deg, #321a36 0%, #5c2d63 52%, #221226 100%)',
  'linear-gradient(145deg, #182c48 0%, #2f5578 52%, #122035 100%)',
  'linear-gradient(145deg, #362427 0%, #613d43 52%, #241719 100%)',
];

function getCardGradient(title, idx = 0) {
  const code = String(title || '').charCodeAt(0) || idx;
  return FALLBACK_GRADIENTS[(code + idx) % FALLBACK_GRADIENTS.length];
}

function getPosterMonogram(title) {
  const words = String(title || '')
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'MM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
}

function normalizeTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getMediaCacheKey(item) {
  return `${item?.category === 'series' ? 'series' : 'movie'}:${normalizeTitleKey(item?.title)}`;
}

function getWeeklySeed() {
  const mondayEpoch = Date.UTC(2024, 0, 1);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  return Math.floor((Date.now() - mondayEpoch) / msPerWeek);
}

function hashSeedString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle(items, seed) {
  const scored = items.map((item, idx) => {
    const key = `${seed}:${normalizeTitleKey(item.title)}:${item.category || 'movie'}:${idx}`;
    let t = (hashSeedString(key) + 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const weight = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return { item, weight };
  });
  scored.sort((a, b) => a.weight - b.weight);
  return scored.map((entry) => entry.item);
}

function getItemWatchLinks(item, cachedMedia = null) {
  const raw =
    Array.isArray(cachedMedia?.watch_links) && cachedMedia.watch_links.length > 0
      ? cachedMedia.watch_links
      : Array.isArray(item?.watch_links)
        ? item.watch_links
        : Array.isArray(item?.metadata?.watch_links)
          ? item.metadata.watch_links
          : [];

  const seen = new Set();
  const result = [];
  for (const entry of raw) {
    const normalizedPlatform = normalizeStreamingPlatform(entry?.platform);
    const safeUrl = getSafeHref(entry?.url);
    if (!normalizedPlatform || !safeUrl) continue;
    const key = normalizedPlatform.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ platform: normalizedPlatform, url: safeUrl });
  }
  return result;
}

function getItemTrailer(item, cachedMedia = null) {
  const raw = cachedMedia?.trailer || item?.trailer || item?.metadata?.trailer || null;
  if (!raw || typeof raw !== 'object') return null;
  const safeUrl = getSafeHref(raw.url);
  if (!safeUrl) return null;
  return {
    url: safeUrl,
    type: raw.type === 'video' ? 'video' : 'youtube',
    v: Number(raw.v) || 1,
  };
}

function extractYoutubeVideoId(url) {
  const raw = String(url || '');
  const match = raw.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

let ytApiPromise = null;
function loadYoutubeIframeApi() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      resolve(window.YT);
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

function AmbientTrailerPlayer({ trailer, coverUrl, title, onFallbackToPoster }) {
  const hostRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const videoRef = useRef(null);
  const revealTimerRef = useRef(null);
  const kickTimerRef = useRef(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  const youtubeId =
    trailer?.type === 'youtube' ? extractYoutubeVideoId(trailer.url) : null;

  useEffect(() => {
    setIsMuted(true);
    setIsPlaying(false);
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (kickTimerRef.current) {
      clearTimeout(kickTimerRef.current);
      kickTimerRef.current = null;
    }

    if (!youtubeId) return undefined;

    let cancelled = false;
    let playerInstance = null;

    const scheduleVeilReveal = () => {
      if (revealTimerRef.current) return;
      revealTimerRef.current = setTimeout(() => {
        if (!cancelled) setIsPlaying(true);
      }, 3200);
    };

    loadYoutubeIframeApi().then((YT) => {
      if (cancelled || !YT || !hostRef.current) return;

      hostRef.current.innerHTML = '';
      const targetEl = document.createElement('div');
      targetEl.id = `yt-ambient-${youtubeId}-${Math.random().toString(36).slice(2, 8)}`;
      hostRef.current.appendChild(targetEl);

      playerInstance = new YT.Player(targetEl, {
        width: '100%',
        height: '100%',
        videoId: youtubeId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          loop: 1,
          playlist: youtubeId,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (cancelled) return;
            try {
              event.target.mute();
              event.target.playVideo();
            } catch {
              // Ignorar
            }
            kickTimerRef.current = setTimeout(() => {
              if (cancelled || !ytPlayerRef.current) return;
              try {
                const state = ytPlayerRef.current.getPlayerState?.();
                if (state !== YT.PlayerState.PLAYING) {
                  ytPlayerRef.current.mute();
                  ytPlayerRef.current.playVideo();
                } else {
                  scheduleVeilReveal();
                }
              } catch {
                // Ignorar
              }
            }, 600);
          },
          onStateChange: (event) => {
            if (cancelled) return;
            if (event.data === YT.PlayerState.PLAYING) {
              scheduleVeilReveal();
            } else if (event.data === YT.PlayerState.ENDED) {
              try {
                event.target.seekTo(0);
                event.target.playVideo();
              } catch {
                // Ignorar
              }
            }
          },
          onError: () => {
            if (!cancelled && onFallbackToPoster) {
              onFallbackToPoster();
            }
          },
        },
      });

      ytPlayerRef.current = playerInstance;
    });

    return () => {
      cancelled = true;
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      if (kickTimerRef.current) {
        clearTimeout(kickTimerRef.current);
        kickTimerRef.current = null;
      }
      if (playerInstance && typeof playerInstance.destroy === 'function') {
        try {
          playerInstance.destroy();
        } catch {
          // Ignorar
        }
      }
      ytPlayerRef.current = null;
    };
  }, [youtubeId, onFallbackToPoster]);

  function handleToggleMute(event) {
    event.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);

    if (ytPlayerRef.current) {
      try {
        if (nextMuted) {
          ytPlayerRef.current.mute();
        } else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(85);
          ytPlayerRef.current.playVideo();
        }
      } catch {
        // Ignorar
      }
    }

    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        videoRef.current.play().catch(() => {});
      }
    }
  }

  return (
    <div className="catalog-modal-trailer-wrap" aria-label={`Vista previa de ${title}`}>
      {youtubeId ? (
        <div ref={hostRef} className="catalog-yt-crop-frame" aria-hidden="true" />
      ) : (
        <video
          ref={videoRef}
          src={trailer.url}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="catalog-modal-trailer"
          onPlaying={() => setIsPlaying(true)}
          onError={() => onFallbackToPoster && onFallbackToPoster()}
        />
      )}

      <div
        className={`catalog-trailer-poster-veil ${isPlaying ? 'is-hidden' : ''}`}
        aria-hidden="true"
      >
        {coverUrl && (
          <>
            <img
              src={coverUrl}
              alt=""
              className="catalog-trailer-poster-backdrop"
            />
            <img
              src={coverUrl}
              alt={title}
              className="catalog-trailer-poster-foreground"
            />
          </>
        )}
      </div>

      <div className="catalog-trailer-vignette" aria-hidden="true" />

      <button
        type="button"
        className="catalog-trailer-mute-btn"
        onClick={handleToggleMute}
        aria-label={isMuted ? 'Activar sonido del tráiler' : 'Silenciar tráiler'}
        title={isMuted ? 'Activar sonido' : 'Silenciar'}
      >
        {isMuted ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M11 5L6 9H3V15H6L11 19V5Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M22 9L16 15M16 9L22 15"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M11 5L6 9H3V15H6L11 19V5Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5M18.5 6C21 8.5 21 15.5 18.5 18"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>
    </div>
  );
}

function getVisiblePageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('...');
    }
    result.push(sorted[i]);
  }
  return result;
}

function readPosterCache() {
  try {
    const raw = localStorage.getItem(POSTER_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writePosterCache(cache) {
  try {
    localStorage.setItem(POSTER_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignoramos si el almacenamiento está lleno
  }
}

function readHiddenStarters() {
  try {
    const raw = localStorage.getItem(HIDDEN_STARTERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function writeHiddenStarters(setVal) {
  try {
    localStorage.setItem(HIDDEN_STARTERS_KEY, JSON.stringify([...setVal]));
  } catch {
    // Ignorar
  }
}

async function authedApiFetch(path, options) {
  try {
    return await apiFetch(path, options);
  } catch (err) {
    if (err?.message === 'INVALID_SESSION' && supabase) {
      const { data, error } = await supabase.auth.refreshSession();
      if (!error && data?.session) {
        return await apiFetch(path, options);
      }
      throw new Error('Tu sesión ha caducado. Recarga la página o vuelve a entrar.');
    }
    throw err;
  }
}

export default function CatalogView({
  activeRoom,
  roomItems = [],
  pendingCount = 0,
  isAdmin = false,
  refreshNonce = 0,
  onItemAdded,
  onOpenDecider,
  onNavigate,
  onMoodChange,
}) {
  const catalogTopRef = useRef(null);
  const [catalogItems, setCatalogItems] = useState([]);
  const [hiddenStarterKeys, setHiddenStarterKeys] = useState(() => readHiddenStarters());
  const [mediaCache, setMediaCache] = useState({});
  const [recentlyAddedTitles, setRecentlyAddedTitles] = useState(() => new Set());
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [posterMap, setPosterMap] = useState(() => readPosterCache());
  const [brokenPosters, setBrokenPosters] = useState(() => new Set());
  const attemptedPosterKeys = useRef(new Set());
  const attemptedMediaKeys = useRef(new Set());

  const [filterType, setFilterType] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteSearchResults, setRemoteSearchResults] = useState([]);
  const [searchInfo, setSearchInfo] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailOpenNonce, setDetailOpenNonce] = useState(0);
  const [findingDetailMedia, setFindingDetailMedia] = useState(false);
  const [trailerFailed, setTrailerFailed] = useState(false);
  const [confirmDeleteDetail, setConfirmDeleteDetail] = useState(false);
  const [deletingItem, setDeletingItem] = useState(false);

  // Estado del editor completo de ficha (Admin)
  const [editorItem, setEditorItem] = useState(null);
  const [confirmDeleteEditor, setConfirmDeleteEditor] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editOriginalTitle, setEditOriginalTitle] = useState('');
  const [editCategory, setEditCategory] = useState('movie');
  const [editYear, setEditYear] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editSeasons, setEditSeasons] = useState('');
  const [editGenresText, setEditGenresText] = useState('');
  const [editSynopsis, setEditSynopsis] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [editWatchLinks, setEditWatchLinks] = useState([]);
  const [autoFindingEditorLinks, setAutoFindingEditorLinks] = useState(false);
  const [savingEditor, setSavingEditor] = useState(false);
  const [editorError, setEditorError] = useState('');

  const loadGlobalCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const data = await authedApiFetch('/api/search?browse=1');
      if (Array.isArray(data?.items)) {
        setCatalogItems(data.items);
      }
    } catch {
      // Si falla la red, mostramos igualmente el catálogo base
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadGlobalCatalog();
  }, [loadGlobalCatalog, refreshNonce]);

  function openDetailModal(item) {
    setTrailerFailed(false);
    setConfirmDeleteDetail(false);
    setDetailOpenNonce((n) => n + 1);
    const cached = mediaCache[getMediaCacheKey(item)] || null;
    if (cached) {
      setSelectedDetail({
        ...item,
        watch_links: cached.watch_links?.length ? cached.watch_links : item.watch_links,
        trailer: cached.trailer || item.trailer,
        metadata: {
          ...(item.metadata || {}),
          ...(cached.watch_links?.length ? { watch_links: cached.watch_links } : {}),
          ...(cached.trailer ? { trailer: cached.trailer } : {}),
        },
      });
    } else {
      setSelectedDetail(item);
    }
  }

  // Busca automáticamente tráiler en castellano y plataformas al abrir una ficha
  useEffect(() => {
    if (!selectedDetail) {
      setFindingDetailMedia(false);
      return undefined;
    }

    const mKey = getMediaCacheKey(selectedDetail);
    const cached = mediaCache[mKey] || null;
    const existingLinks = getItemWatchLinks(selectedDetail, cached);
    const existingTrailer = getItemTrailer(selectedDetail, cached);
    const hasVerifiedTrailer = Boolean(existingTrailer && existingTrailer.v >= 2);

    if (existingLinks.length > 0 && hasVerifiedTrailer) {
      setFindingDetailMedia(false);
      return undefined;
    }

    if (attemptedMediaKeys.current.has(mKey)) {
      setFindingDetailMedia(false);
      return undefined;
    }
    attemptedMediaKeys.current.add(mKey);

    let cancelled = false;
    setFindingDetailMedia(true);

    authedApiFetch('/api/resolve', {
      method: 'POST',
      body: {
        action: 'auto_media',
        catalog_id: selectedDetail.id || null,
        external_id: selectedDetail.external_id || null,
        title: selectedDetail.title,
        original_title: selectedDetail.original_title || selectedDetail.title,
        year: selectedDetail.year ?? null,
        category: selectedDetail.category === 'series' ? 'series' : 'movie',
      },
    })
      .then((res) => {
        if (cancelled) return;
        const cleanLinks = getItemWatchLinks({ watch_links: res?.watch_links || [] });
        const trailer = res?.trailer || null;
        const updatedItem = res?.item || null;

        if (cleanLinks.length > 0 || trailer) {
          setMediaCache((prev) => ({
            ...prev,
            [mKey]: {
              watch_links: cleanLinks.length > 0 ? cleanLinks : prev[mKey]?.watch_links || [],
              trailer: trailer || prev[mKey]?.trailer || null,
            },
          }));

          setSelectedDetail((prev) => {
            if (!prev || getMediaCacheKey(prev) !== mKey) {
              return prev;
            }
            return {
              ...(updatedItem || prev),
              watch_links: cleanLinks.length > 0 ? cleanLinks : prev.watch_links,
              trailer: trailer || prev.trailer,
              metadata: {
                ...(prev.metadata || {}),
                ...(updatedItem?.metadata || {}),
                ...(cleanLinks.length > 0 ? { watch_links: cleanLinks } : {}),
                ...(trailer ? { trailer } : {}),
              },
            };
          });

          if (updatedItem?.id) {
            setCatalogItems((prev) =>
              prev.map((entry) => (entry.id === updatedItem.id ? updatedItem : entry))
            );
          }
        }
      })
      .catch(() => {
        attemptedMediaKeys.current.delete(mKey);
      })
      .finally(() => {
        if (!cancelled) setFindingDetailMedia(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDetail, mediaCache]);

  const roomItemByCatalogId = useMemo(() => {
    const map = new Map();
    for (const item of roomItems) {
      if (item.catalog_id) map.set(item.catalog_id, item);
      map.set(`title:${normalizeTitleKey(item.title)}`, item);
    }
    return map;
  }, [roomItems]);

  const weeklySeed = useMemo(() => getWeeklySeed(), []);

  const combinedCatalog = useMemo(() => {
    const seenExternal = new Set();
    const seenTitles = new Set();
    const merged = [];

    for (const item of catalogItems) {
      if (item.external_id) seenExternal.add(`${item.source}:${item.external_id}`);
      seenTitles.add(normalizeTitleKey(item.title));
      merged.push({ ...item, isSavedInCatalog: true });
    }

    for (const starter of FEATURED_STARTERS) {
      const extKey = `${starter.source}:${starter.external_id}`;
      const titleKey = normalizeTitleKey(starter.title);
      const starterKey = getMediaCacheKey(starter);
      if (hiddenStarterKeys.has(starterKey)) continue;
      if (seenExternal.has(extKey) || seenTitles.has(titleKey)) continue;
      merged.push({ ...starter, isSavedInCatalog: false });
    }

    const pinnedNew = [];
    const weeklyPool = [];
    for (const entry of merged) {
      if (recentlyAddedTitles.has(normalizeTitleKey(entry.title))) {
        pinnedNew.push(entry);
      } else {
        weeklyPool.push(entry);
      }
    }

    return [...pinnedNew, ...seededShuffle(weeklyPool, weeklySeed)];
  }, [catalogItems, hiddenStarterKeys, recentlyAddedTitles, weeklySeed]);

  const availableGenres = useMemo(() => {
    const genreMap = new Map();
    for (const item of combinedCatalog) {
      if (!Array.isArray(item.genres)) continue;
      for (const rawGenre of item.genres) {
        const clean = String(rawGenre || '').trim();
        if (!clean) continue;
        const norm = normalizeTitleKey(clean);
        if (!genreMap.has(norm)) {
          const formatted = clean.charAt(0).toUpperCase() + clean.slice(1);
          genreMap.set(norm, formatted);
        }
      }
    }
    return Array.from(genreMap.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [combinedCatalog]);

  const visibleCatalog = useMemo(() => {
    const q = normalizeTitleKey(searchQuery);
    return combinedCatalog.filter((item) => {
      if (filterType === 'movie' && item.category !== 'movie') return false;
      if (filterType === 'series' && item.category !== 'series') return false;

      const inRoom =
        (item.id && roomItemByCatalogId.has(item.id)) ||
        roomItemByCatalogId.has(`title:${normalizeTitleKey(item.title)}`);
      if (filterType === 'in_room' && !inRoom) return false;

      if (selectedGenre) {
        const hasGenre = Array.isArray(item.genres)
          ? item.genres.some((g) => normalizeTitleKey(g) === selectedGenre)
          : false;
        if (!hasGenre) return false;
      }

      if (!q) return true;
      const inTitle = normalizeTitleKey(item.title).includes(q);
      const inOrig = normalizeTitleKey(item.original_title || '').includes(q);
      const inGenres = Array.isArray(item.genres)
        ? item.genres.some((g) => normalizeTitleKey(g).includes(q))
        : false;
      return inTitle || inOrig || inGenres;
    });
  }, [combinedCatalog, filterType, selectedGenre, searchQuery, roomItemByCatalogId]);

  const totalPages = Math.max(1, Math.ceil(visibleCatalog.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedCatalog = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return visibleCatalog.slice(start, start + ITEMS_PER_PAGE);
  }, [visibleCatalog, safePage]);

  useEffect(() => {
    if (loadingCatalog) return undefined;

    const missing = paginatedCatalog.filter((item) => {
      const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
      if (getSafeHref(item.cover_url)) return false;
      if (posterMap[pKey]) return false;
      if (attemptedPosterKeys.current.has(pKey)) return false;
      return true;
    });

    if (missing.length === 0) return undefined;

    let cancelled = false;

    async function hydrateMissingPosters() {
      for (const item of missing.slice(0, 12)) {
        if (cancelled) break;
        const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
        attemptedPosterKeys.current.add(pKey);

        try {
          const params = new URLSearchParams({
            poster: '1',
            title: item.title,
            category: item.category === 'series' ? 'series' : 'movie',
          });
          if (item.original_title) params.set('original_title', item.original_title);
          if (item.id) params.set('id', item.id);

          const res = await authedApiFetch(`/api/search?${params.toString()}`);
          if (!cancelled && res?.cover_url) {
            setPosterMap((prev) => {
              const next = { ...prev, [pKey]: res.cover_url };
              writePosterCache(next);
              return next;
            });
          }
        } catch {
          // Si falla una carátula, conserva su diseño minimalista
        }
      }
    }

    hydrateMissingPosters();
    return () => {
      cancelled = true;
    };
  }, [paginatedCatalog, loadingCatalog, posterMap]);

  function goToPage(nextPage) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    if (catalogTopRef.current) {
      catalogTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function getResolvedCover(item) {
    const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
    if (brokenPosters.has(pKey)) return null;
    return getSafeHref(item.cover_url) || getSafeHref(posterMap[pKey]) || null;
  }

  function handleClearSearch() {
    setSearchQuery('');
    setRemoteSearchResults([]);
    setSearchInfo('');
    setFeedback(null);
    setCurrentPage(1);
  }

  function openItemEditor(item) {
    setEditorItem(item);
    setConfirmDeleteEditor(false);
    setEditTitle(item.title || '');
    setEditOriginalTitle(item.original_title || '');
    setEditCategory(item.category === 'series' ? 'series' : 'movie');
    setEditYear(item.year ? String(item.year) : '');
    setEditDuration(item.duration_minutes ? String(item.duration_minutes) : '');
    setEditSeasons(item.seasons ? String(item.seasons) : '');
    setEditGenresText(Array.isArray(item.genres) ? item.genres.join(', ') : '');
    setEditSynopsis(item.synopsis || '');
    setEditCoverUrl(getResolvedCover(item) || '');
    const existingLinks = getItemWatchLinks(item, mediaCache[getMediaCacheKey(item)]);
    setEditWatchLinks(
      existingLinks.length > 0
        ? existingLinks.map((l) => ({ platform: l.platform, url: l.url }))
        : []
    );
    setEditorError('');
  }

  async function handleDeleteCatalogItem(targetItem) {
    if (!isAdmin || !targetItem || deletingItem) return;

    setDeletingItem(true);
    setEditorError('');
    setFeedback(null);

    try {
      await authedApiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'delete_item',
          catalog_id: targetItem.id || null,
          external_id: targetItem.external_id || null,
          title: targetItem.title,
        },
      });

      const normTarget = normalizeTitleKey(targetItem.title);
      const mKey = getMediaCacheKey(targetItem);

      setCatalogItems((prev) =>
        prev.filter(
          (entry) =>
            !(targetItem.id && entry.id === targetItem.id) &&
            normalizeTitleKey(entry.title) !== normTarget
        )
      );

      setHiddenStarterKeys((prev) => {
        const next = new Set(prev);
        next.add(mKey);
        writeHiddenStarters(next);
        return next;
      });

      setMediaCache((prev) => {
        const next = { ...prev };
        delete next[mKey];
        return next;
      });

      setSelectedDetail(null);
      setEditorItem(null);
      setConfirmDeleteDetail(false);
      setConfirmDeleteEditor(false);
      setFeedback({
        type: 'ok',
        text: `«${targetItem.title}» eliminado del catálogo.`,
      });
    } catch (err) {
      const msg = err?.message || 'No se pudo eliminar este título del catálogo.';
      if (editorItem) {
        setEditorError(msg);
      } else {
        setFeedback({ type: 'error', text: msg });
      }
    } finally {
      setDeletingItem(false);
    }
  }

  async function handleAutoFindEditorLinks() {
    if (!editorItem) return;
    const cleanTitle = editTitle.trim() || editorItem.title;
    if (!cleanTitle) return;

    setAutoFindingEditorLinks(true);
    setEditorError('');

    try {
      const res = await authedApiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'auto_watch_links',
          catalog_id: editorItem.id || null,
          external_id: editorItem.external_id || null,
          title: cleanTitle,
          original_title: editOriginalTitle.trim() || cleanTitle,
          year: editYear ? Number(editYear) : null,
          category: editCategory,
          force: true,
        },
      });

      const found = getItemWatchLinks({ watch_links: res?.watch_links || [] });
      if (found.length === 0) {
        setEditorError(
          'No se encontraron enlaces automáticos en plataformas habituales para este título. Puedes añadirlos manualmente.'
        );
      } else {
        setEditWatchLinks(found.map((l) => ({ platform: l.platform, url: l.url })));
      }
    } catch (err) {
      setEditorError(err?.message || 'No se pudieron buscar plataformas automáticamente.');
    } finally {
      setAutoFindingEditorLinks(false);
    }
  }

  async function saveCatalogEditor(overrideCoverUrl = undefined) {
    if (!editorItem) return;
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setEditorError('El título no puede estar vacío.');
      return;
    }

    setSavingEditor(true);
    setEditorError('');

    const nextCover =
      overrideCoverUrl !== undefined ? overrideCoverUrl : editCoverUrl.trim();
    const parsedGenres = editGenresText
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);
    const validWatchLinks = editWatchLinks
      .map((l) => ({
        platform: String(l.platform || '').trim(),
        url: String(l.url || '').trim(),
      }))
      .filter((l) => l.platform && l.url);

    try {
      const res = await authedApiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'update_item',
          catalog_id: editorItem.id || null,
          source: editorItem.source || 'wikidata',
          external_id: editorItem.external_id || null,
          match_title: editorItem.title,
          category: editCategory,
          title: cleanTitle,
          original_title: editOriginalTitle.trim() || null,
          year: editYear ? Number(editYear) : null,
          duration_minutes:
            editCategory === 'movie' && editDuration ? Number(editDuration) : null,
          seasons: editCategory === 'series' && editSeasons ? Number(editSeasons) : null,
          genres: parsedGenres,
          synopsis: editSynopsis.trim() || null,
          cover_url: nextCover || '',
          watch_links: validWatchLinks,
        },
      });

      const saved = res?.item;
      if (!saved) {
        throw new Error('No se recibió confirmación del servidor.');
      }

      setCatalogItems((prev) => [
        saved,
        ...prev.filter(
          (entry) =>
            entry.id !== saved.id &&
            normalizeTitleKey(entry.title) !== normalizeTitleKey(editorItem.title) &&
            normalizeTitleKey(entry.title) !== normalizeTitleKey(saved.title)
        ),
      ]);

      const pKey = `${saved.category || 'movie'}:${normalizeTitleKey(saved.title)}`;
      setBrokenPosters((prev) => {
        const next = new Set(prev);
        next.delete(pKey);
        return next;
      });
      setPosterMap((prev) => {
        const next = { ...prev };
        if (nextCover) next[pKey] = nextCover;
        else delete next[pKey];
        writePosterCache(next);
        return next;
      });

      setEditorItem(null);
      setFeedback({
        type: 'ok',
        text: `Ficha de «${saved.title}» actualizada correctamente.`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (err) {
      setEditorError(err?.message || 'No se pudieron guardar los cambios.');
    } finally {
      setSavingEditor(false);
    }
  }

  async function handleAdminPosterFileUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !editorItem || !supabase) return;

    if (!file.type.startsWith('image/')) {
      setEditorError('Selecciona una imagen válida (JPG, PNG o WebP).');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setEditorError('La imagen no puede superar 4 MB.');
      return;
    }

    setSavingEditor(true);
    setEditorError('');

    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id;
      if (!uid) throw new Error('Sesión no válida para subir imágenes.');

      const ext =
        (file.name.split('.').pop() || 'jpg')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'jpg';
      const slug =
        normalizeTitleKey(editTitle || editorItem.title)
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 32) || 'poster';
      const filePath = `${uid}/catalog-posters/${slug}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw uploadErr;

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = pub?.publicUrl;
      if (!publicUrl) throw new Error('No se pudo obtener el enlace público de la imagen.');

      setEditCoverUrl(publicUrl);
      await saveCatalogEditor(publicUrl);
    } catch (err) {
      setEditorError(err?.message || 'No se pudo subir la imagen al almacenamiento.');
      setSavingEditor(false);
    }
  }

  const runRemoteSearch = useCallback(
    async (rawQuery, nextType = filterType) => {
      const clean = String(rawQuery || '').trim();
      if (clean.length < 2) {
        setRemoteSearchResults([]);
        setSearchInfo('');
        return;
      }

      setSearchingRemote(true);
      setSearchInfo('');
      setFeedback(null);

      try {
        const params = new URLSearchParams({ q: clean, remote: '1' });
        if (nextType === 'movie' || nextType === 'series') {
          params.set('category', nextType);
        }

        const data = await authedApiFetch(`/api/search?${params.toString()}`);
        const local = Array.isArray(data?.local) ? data.local : [];
        const remote = Array.isArray(data?.remote) ? data.remote : [];

        if (local.length > 0) {
          setCatalogItems((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const fresh = local.filter((l) => l.id && !existingIds.has(l.id));
            return fresh.length > 0 ? [...fresh, ...prev] : prev;
          });
        }

        setRemoteSearchResults(remote);
        if (remote.length === 0 && local.length === 0) {
          setSearchInfo(
            nextType === 'movie'
              ? 'No encontramos películas con ese nombre. Prueba en inglés o cambia a «Todas».'
              : nextType === 'series'
                ? 'No encontramos series con ese nombre. Prueba en inglés o cambia a «Todas».'
                : 'No encontramos coincidencias exactas. Prueba con otro título o en inglés.'
          );
        } else if (remote.length > 0) {
          setSearchInfo(
            'Pulsa «+ Peli al catálogo» o «+ Serie al catálogo» para guardarla con su portada, tráiler y plataformas.'
          );
        }
        if (onMoodChange) onMoodChange(remote.length + local.length > 0 ? 'excited' : 'calm');
      } catch (error) {
        setSearchInfo(error?.message || 'No se pudo completar la búsqueda externa.');
      } finally {
        setSearchingRemote(false);
      }
    },
    [filterType, onMoodChange]
  );

  function handleSearchSubmit(event) {
    event.preventDefault();
    runRemoteSearch(searchQuery, filterType);
  }

  function handleFilterTypeChange(nextType) {
    setFilterType(nextType);
    setCurrentPage(1);
    if (
      searchQuery.trim().length >= 2 &&
      (nextType === 'movie' || nextType === 'series' || nextType === 'all')
    ) {
      runRemoteSearch(searchQuery, nextType);
    }
  }

  async function handleAddCatalogOrRoom(item, preferredCategory = null) {
    const key = item.id
      ? `cat:${item.id}`
      : `${item.source || 'wikidata'}:${item.external_id || item.title}`;

    setBusyKey(key);
    setFeedback(null);

    try {
      if (item.id && item.isSavedInCatalog) {
        if (!activeRoom) {
          setFeedback({
            type: 'info',
            text: `«${item.title}» ya está en el catálogo. Crea o elige una sala en «Salas» para guardarla en tu lista.`,
          });
          return;
        }

        const res = await authedApiFetch('/api/items', {
          method: 'POST',
          body: {
            room_id: activeRoom.id,
            category: item.category === 'series' ? 'series' : 'movie',
            title: item.title,
            year: item.year ?? null,
            duration_minutes: item.duration_minutes ?? null,
            synopsis: item.synopsis || null,
            share_to_catalog: false,
          },
        });

        if (res?.item && onItemAdded) onItemAdded(res.item);
        setFeedback({
          type: 'ok',
          text: `«${item.title}» añadida a tu sala «${activeRoom.name}».`,
        });
        if (onMoodChange) onMoodChange('excited');
        return;
      }

      const res = await authedApiFetch('/api/resolve', {
        method: 'POST',
        body: {
          source: item.source || 'wikidata',
          external_id:
            item.external_id || `manual_${normalizeTitleKey(item.title)}`,
          category: preferredCategory || item.category || undefined,
          title: item.title,
          original_title: item.original_title || item.title,
          year: item.year ?? null,
          duration_minutes: item.duration_minutes ?? null,
          synopsis: item.synopsis || null,
          genres: Array.isArray(item.genres) ? item.genres : [],
          cover_url: getResolvedCover(item) || item.cover_url || null,
          wiki_url: item.wiki_url || null,
          room_id: activeRoom?.id || null,
          add_to_room: Boolean(activeRoom),
        },
      });

      const resolvedCatalog = res?.item || null;
      const resolvedRoomItem = res?.room_item || null;

      if (!resolvedCatalog) {
        throw new Error('No se pudo guardar este título en el catálogo global.');
      }

      setRecentlyAddedTitles((prev) => {
        const next = new Set(prev);
        next.add(normalizeTitleKey(resolvedCatalog.title || item.title));
        return next;
      });

      setCatalogItems((prev) => [
        resolvedCatalog,
        ...prev.filter((entry) => entry.id !== resolvedCatalog.id),
      ]);
      setCurrentPage(1);

      setRemoteSearchResults((prev) =>
        prev.filter((entry) => entry.external_id !== item.external_id)
      );

      if (resolvedRoomItem && onItemAdded) {
        onItemAdded(resolvedRoomItem);
      }

      const foundPlatforms = getItemWatchLinks(resolvedCatalog);
      const platformsSuffix =
        foundPlatforms.length > 0
          ? ` (Disponible en ${foundPlatforms.map((p) => p.platform).join(', ')})`
          : '';

      setFeedback({
        type: 'ok',
        text: activeRoom
          ? `«${resolvedCatalog.title || item.title}» sumada al catálogo general y a «${activeRoom.name}»${platformsSuffix}.`
          : `«${resolvedCatalog.title || item.title}» sumada al catálogo general${platformsSuffix}.`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.message || 'No se pudo añadir este título.',
      });
    } finally {
      setBusyKey('');
    }
  }

  return (
    <section ref={catalogTopRef} className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Catálogo de Películas y Series</h2>
          <p className="panel-subtitle">
            Toca cualquier título para ver su tráiler, dónde está disponible o guardarlo en tu
            sala.
          </p>
        </div>

        <div className="hero-actions">
          {activeRoom ? (
            <>
              <button type="button" className="btn-primary" onClick={onOpenDecider}>
                ¿Qué vemos hoy? ({pendingCount})
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('rooms')}
              >
                Sala: {activeRoom.name}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onNavigate('rooms')}
            >
              Crear o unirse a una sala
            </button>
          )}
        </div>
      </div>

      <form className="auth-form" onSubmit={handleSearchSubmit}>
        <div className="search-bar">
          <div className="catalog-search-input-wrap">
            <input
              type="text"
              className="field-input"
              placeholder="Buscar película o serie en el catálogo o añadir una nueva…"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
                if (!e.target.value.trim()) {
                  setRemoteSearchResults([]);
                  setSearchInfo('');
                }
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="catalog-search-clear-btn"
                onClick={handleClearSearch}
                aria-label="Borrar búsqueda"
                title="Borrar búsqueda"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={searchingRemote || searchQuery.trim().length < 2}
          >
            {searchingRemote ? 'Buscando…' : 'Buscar y añadir'}
          </button>
        </div>

        <div className="filter-pills catalog-filter-bar">
          {[
            { id: 'all', label: 'Todas' },
            { id: 'movie', label: 'Películas' },
            { id: 'series', label: 'Series' },
            { id: 'in_room', label: 'En mi sala' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip chip-btn ${filterType === tab.id ? 'is-active' : ''}`}
              onClick={() => handleFilterTypeChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}

          <select
            className="chip chip-btn catalog-genre-select"
            aria-label="Filtrar por género"
            value={selectedGenre}
            onChange={(e) => {
              setSelectedGenre(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">Género: Todos</option>
            {availableGenres.map((genre) => (
              <option key={genre.value} value={genre.value}>
                {genre.label}
              </option>
            ))}
          </select>
        </div>
      </form>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {(remoteSearchResults.length > 0 || searchInfo) && (
        <div className="catalog-remote-box">
          <div className="search-result-header">
            <div className="category-group-label">¿NO ESTABA? SÚMALO AL CATÁLOGO</div>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                setRemoteSearchResults([]);
                setSearchInfo('');
              }}
              aria-label="Cerrar resultados"
            >
              ✕
            </button>
          </div>
          {searchInfo && <p className="panel-subtitle">{searchInfo}</p>}
          {remoteSearchResults.length > 0 && (
            <div className="search-results">
              {remoteSearchResults.slice(0, 8).map((rem) => {
                const key = `${rem.source}:${rem.external_id}`;
                const showMovieBtn = filterType !== 'series' && rem.category !== 'series';
                const showSeriesBtn = filterType !== 'movie' && rem.category !== 'movie';

                return (
                  <div key={key} className="search-result-item">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">{rem.title}</div>
                        {rem.description && (
                          <div className="search-result-meta">{rem.description}</div>
                        )}
                      </div>
                      <div className="hero-actions">
                        {showMovieBtn && (
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={busyKey === key}
                            onClick={() => handleAddCatalogOrRoom(rem, 'movie')}
                          >
                            {busyKey === key ? 'Guardando…' : '+ Peli al catálogo'}
                          </button>
                        )}
                        {showSeriesBtn && (
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={busyKey === key}
                            onClick={() => handleAddCatalogOrRoom(rem, 'series')}
                          >
                            {busyKey === key ? 'Guardando…' : '+ Serie al catálogo'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loadingCatalog && catalogItems.length === 0 ? (
        <p className="panel-subtitle">Cargando catálogo de películas y series…</p>
      ) : paginatedCatalog.length === 0 ? (
        <div className="custom-list-box">
          <div className="search-result-title">No hay títulos con estos filtros</div>
          <p className="panel-subtitle">
            Prueba a cambiar el género o pulsa <strong>Buscar y añadir</strong> arriba para traer
            esa película o serie al catálogo.
          </p>
        </div>
      ) : (
        <>
          <div className="catalog-grid">
            {paginatedCatalog.map((item, idx) => {
              const roomEntry =
                (item.id && roomItemByCatalogId.get(item.id)) ||
                roomItemByCatalogId.get(`title:${normalizeTitleKey(item.title)}`) ||
                null;

              const key = item.id
                ? `cat:${item.id}`
                : `${item.source || 'wikidata'}:${item.external_id || item.title}`;

              const pKey = `${item.category || 'movie'}:${normalizeTitleKey(item.title)}`;
              const safeCover = getResolvedCover(item);
              const watchLinks = getItemWatchLinks(item, mediaCache[getMediaCacheKey(item)]);
              const metaLine = [
                item.year,
                item.category === 'series'
                  ? item.seasons
                    ? `${item.seasons} temp.`
                    : 'Serie'
                  : item.duration_minutes
                    ? `${item.duration_minutes} min`
                    : 'Película',
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <article
                  key={key}
                  className="catalog-card is-clickable"
                  style={{ cursor: 'pointer' }}
                  onClick={() => openDetailModal(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openDetailModal(item);
                    }
                  }}
                >
                  <div
                    className={`catalog-poster ${safeCover ? 'has-cover' : ''}`}
                    style={{
                      background: item.accent || getCardGradient(item.title, idx),
                    }}
                  >
                    {safeCover ? (
                      <img
                        src={safeCover}
                        alt={item.title}
                        className="catalog-poster-img"
                        loading="lazy"
                        onError={() => {
                          setBrokenPosters((prev) => {
                            const next = new Set(prev);
                            next.add(pKey);
                            return next;
                          });
                        }}
                      />
                    ) : (
                      <div className="catalog-poster-art" aria-hidden="true">
                        <div className="catalog-poster-frame">
                          <div className="catalog-poster-emblem">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                              <rect
                                x="3"
                                y="5"
                                width="18"
                                height="14"
                                rx="2.5"
                                stroke="currentColor"
                                strokeWidth="1.6"
                              />
                              <path
                                d="M7 5V19M17 5V19M3 9.5H7M17 9.5H21M3 14.5H7M17 14.5H21"
                                stroke="currentColor"
                                strokeWidth="1.5"
                              />
                            </svg>
                          </div>
                          <span className="catalog-poster-monogram">
                            {getPosterMonogram(item.title)}
                          </span>
                          <span className="catalog-poster-stamp">
                            {item.year || (item.category === 'series' ? 'SERIE' : 'CINE')}
                          </span>
                        </div>
                      </div>
                    )}

                    <span className="catalog-type-badge">
                      {item.category === 'series' ? 'Serie' : 'Película'}
                    </span>

                    {roomEntry && (
                      <span className="catalog-room-badge">
                        {roomEntry.status === 'completed' ? 'Vista ✓' : 'En tu sala ✓'}
                      </span>
                    )}
                  </div>

                  <div className="catalog-card-body">
                    <h3 className="catalog-card-title">{item.title}</h3>
                    <div className="catalog-card-meta">{metaLine}</div>

                    {(Array.isArray(item.genres) && item.genres.length > 0) ||
                    watchLinks.length > 0 ? (
                      <div className="catalog-genres-row">
                        {Array.isArray(item.genres) &&
                          item.genres.slice(0, 2).map((g) => (
                            <span key={g} className="catalog-genre-pill">
                              {g}
                            </span>
                          ))}
                        {watchLinks.slice(0, 2).map((link, lIdx) => (
                          <span key={`${link.platform}-${lIdx}`} className="catalog-genre-pill">
                            ▶ {link.platform}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <p className="catalog-card-synopsis">
                      {item.synopsis || 'Ficha disponible en el catálogo compartido.'}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Paginación del catálogo">
              <button
                type="button"
                className="mini-btn"
                disabled={safePage <= 1}
                onClick={() => goToPage(safePage - 1)}
              >
                ← Anterior
              </button>

              <div className="catalog-page-numbers">
                {getVisiblePageNumbers(safePage, totalPages).map((entry, idx) =>
                  entry === '...' ? (
                    <span key={`dots-${idx}`} className="catalog-page-dots">
                      …
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      className={`mini-btn catalog-page-btn ${safePage === entry ? 'is-equipped-btn' : ''}`}
                      onClick={() => goToPage(entry)}
                    >
                      {entry}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                className="mini-btn"
                disabled={safePage >= totalPages}
                onClick={() => goToPage(safePage + 1)}
              >
                Siguiente →
              </button>
            </nav>
          )}
        </>
      )}

      {selectedDetail &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => {
              if (!deletingItem) {
                setSelectedDetail(null);
                setConfirmDeleteDetail(false);
              }
            }}
          >
            <div
              className="liquid-card modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const cachedDetail = mediaCache[getMediaCacheKey(selectedDetail)] || null;
                const detailWatchLinks = getItemWatchLinks(selectedDetail, cachedDetail);
                const detailTrailer = !trailerFailed
                  ? getItemTrailer(selectedDetail, cachedDetail)
                  : null;
                const detailCover = getResolvedCover(selectedDetail);

                return (
                  <>
                    <div className="modal-header-row">
                      <div className="modal-header-info">
                        <div className="hero-eyebrow">
                          {selectedDetail.category === 'series' ? 'Serie' : 'Película'}
                          {selectedDetail.year ? ` · ${selectedDetail.year}` : ''}
                          {selectedDetail.category === 'series' && selectedDetail.seasons
                            ? ` · ${selectedDetail.seasons} temp.`
                            : selectedDetail.duration_minutes
                              ? ` · ${selectedDetail.duration_minutes} min`
                              : ''}
                        </div>
                        <div className="catalog-modal-title-row">
                          <h3 className="panel-title">{selectedDetail.title}</h3>
                          {detailWatchLinks.map((link, idx) => (
                            <a
                              key={`${link.platform}-${idx}`}
                              className="btn-primary catalog-watch-inline-btn"
                              href={getSafeHref(link.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              ▶ Ver en {link.platform}
                            </a>
                          ))}
                          {findingDetailMedia && detailWatchLinks.length === 0 && (
                            <span className="chip">Buscando plataforma…</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mini-btn modal-close-btn"
                        disabled={deletingItem}
                        onClick={() => {
                          setSelectedDetail(null);
                          setConfirmDeleteDetail(false);
                        }}
                      >
                        Cerrar
                      </button>
                    </div>

                    {detailTrailer ? (
                      <AmbientTrailerPlayer
                        key={`${getMediaCacheKey(selectedDetail)}-${detailTrailer.url}-${detailOpenNonce}`}
                        trailer={detailTrailer}
                        coverUrl={detailCover}
                        title={selectedDetail.title}
                        onFallbackToPoster={() => setTrailerFailed(true)}
                      />
                    ) : (
                      detailCover && (
                        <div className="catalog-modal-cover-fallback">
                          <img
                            src={detailCover}
                            alt={selectedDetail.title}
                            className="catalog-modal-poster"
                          />
                          {findingDetailMedia && (
                            <span className="chip">Buscando tráiler…</span>
                          )}
                        </div>
                      )
                    )}
                  </>
                );
              })()}

              {Array.isArray(selectedDetail.genres) && selectedDetail.genres.length > 0 && (
                <div className="filter-pills">
                  {selectedDetail.genres.map((g) => (
                    <span key={g} className="chip">
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <p className="hero-copy">
                {selectedDetail.synopsis || 'Sin sinopsis disponible todavía.'}
              </p>

              <div className="hero-actions">
                {(() => {
                  const detailRoomEntry =
                    (selectedDetail.id && roomItemByCatalogId.get(selectedDetail.id)) ||
                    roomItemByCatalogId.get(`title:${normalizeTitleKey(selectedDetail.title)}`) ||
                    null;

                  if (detailRoomEntry) {
                    return (
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={deletingItem}
                        onClick={() => {
                          setSelectedDetail(null);
                          onNavigate('rooms');
                        }}
                      >
                        Ver en mi sala
                      </button>
                    );
                  }

                  return (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={deletingItem}
                      onClick={() => {
                        const target = selectedDetail;
                        setSelectedDetail(null);
                        handleAddCatalogOrRoom(target);
                      }}
                    >
                      {activeRoom
                        ? `Guardar en «${activeRoom.name}»`
                        : 'Guardar en el catálogo'}
                    </button>
                  );
                })()}

                {isAdmin && (
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={deletingItem}
                    onClick={() => {
                      const target = selectedDetail;
                      setSelectedDetail(null);
                      openItemEditor(target);
                    }}
                  >
                    Editar ficha y portada
                  </button>
                )}

                {getSafeHref(selectedDetail.wiki_url) && (
                  <a
                    className="btn-secondary"
                    href={getSafeHref(selectedDetail.wiki_url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver ficha externa
                  </a>
                )}

                {isAdmin && !confirmDeleteDetail && (
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={deletingItem}
                    onClick={() => setConfirmDeleteDetail(true)}
                  >
                    Eliminar del catálogo
                  </button>
                )}
              </div>

              {isAdmin && confirmDeleteDetail && (
                <div className="catalog-delete-confirm-bar" role="alert">
                  <span>
                    ¿Seguro que quieres eliminar <strong>«{selectedDetail.title}»</strong> del
                    catálogo global?
                  </span>
                  <div className="hero-actions">
                    <button
                      type="button"
                      className="btn-danger"
                      disabled={deletingItem}
                      onClick={() => handleDeleteCatalogItem(selectedDetail)}
                    >
                      {deletingItem ? 'Eliminando…' : 'Sí, eliminar'}
                    </button>
                    <button
                      type="button"
                      className="mini-btn"
                      disabled={deletingItem}
                      onClick={() => setConfirmDeleteDetail(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {isAdmin &&
        editorItem &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !savingEditor && !deletingItem && setEditorItem(null)}
          >
            <div
              className="liquid-card modal-card catalog-editor-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header-row">
                <div className="modal-header-info">
                  <div className="hero-eyebrow">Administrador · Editar ficha</div>
                  <h3 className="panel-title">{editorItem.title}</h3>
                </div>
                <button
                  type="button"
                  className="mini-btn modal-close-btn"
                  disabled={savingEditor || deletingItem}
                  onClick={() => setEditorItem(null)}
                >
                  Cerrar
                </button>
              </div>

              {editorError && (
                <div className="form-alert is-error" role="status">
                  {editorError}
                </div>
              )}

              <form
                className="auth-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveCatalogEditor();
                }}
              >
                <div className="catalog-editor-grid">
                  <div className="field-group">
                    <label className="field-label" htmlFor="edit-item-title">
                      Título en español
                    </label>
                    <input
                      id="edit-item-title"
                      type="text"
                      className="field-input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      disabled={savingEditor || deletingItem}
                      required
                    />
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="edit-item-orig-title">
                      Título original
                    </label>
                    <input
                      id="edit-item-orig-title"
                      type="text"
                      className="field-input"
                      value={editOriginalTitle}
                      onChange={(e) => setEditOriginalTitle(e.target.value)}
                      disabled={savingEditor || deletingItem}
                    />
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="edit-item-category">
                      Tipo
                    </label>
                    <select
                      id="edit-item-category"
                      className="field-input"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      disabled={savingEditor || deletingItem}
                    >
                      <option value="movie">Película</option>
                      <option value="series">Serie</option>
                    </select>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="edit-item-year">
                      Año
                    </label>
                    <input
                      id="edit-item-year"
                      type="number"
                      min="1880"
                      max="2100"
                      className="field-input"
                      placeholder="Ej. 2017"
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                      disabled={savingEditor || deletingItem}
                    />
                  </div>

                  {editCategory === 'movie' ? (
                    <div className="field-group">
                      <label className="field-label" htmlFor="edit-item-duration">
                        Duración (minutos)
                      </label>
                      <input
                        id="edit-item-duration"
                        type="number"
                        min="1"
                        max="1000"
                        className="field-input"
                        placeholder="Ej. 125"
                        value={editDuration}
                        onChange={(e) => setEditDuration(e.target.value)}
                        disabled={savingEditor || deletingItem}
                      />
                    </div>
                  ) : (
                    <div className="field-group">
                      <label className="field-label" htmlFor="edit-item-seasons">
                        Temporadas
                      </label>
                      <input
                        id="edit-item-seasons"
                        type="number"
                        min="1"
                        max="100"
                        className="field-input"
                        placeholder="Ej. 2"
                        value={editSeasons}
                        onChange={(e) => setEditSeasons(e.target.value)}
                        disabled={savingEditor || deletingItem}
                      />
                    </div>
                  )}

                  <div className="field-group">
                    <label className="field-label" htmlFor="edit-item-genres">
                      Géneros (separados por comas)
                    </label>
                    <input
                      id="edit-item-genres"
                      type="text"
                      className="field-input"
                      placeholder="Animación, Fantasía, Aventura"
                      value={editGenresText}
                      onChange={(e) => setEditGenresText(e.target.value)}
                      disabled={savingEditor || deletingItem}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="edit-item-synopsis">
                    Sinopsis
                  </label>
                  <textarea
                    id="edit-item-synopsis"
                    rows={3}
                    className="field-input"
                    value={editSynopsis}
                    onChange={(e) => setEditSynopsis(e.target.value)}
                    disabled={savingEditor || deletingItem}
                  />
                </div>

                <div className="custom-list-box poster-upload-box">
                  <div className="search-result-title">Portada / Póster</div>
                  <div className="hero-actions">
                    <label className="btn-secondary avatar-upload-label">
                      {savingEditor ? 'Subiendo…' : 'Subir foto desde dispositivo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        hidden
                        disabled={savingEditor || deletingItem}
                        onChange={handleAdminPosterFileUpload}
                      />
                    </label>
                    {editCoverUrl && (
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={savingEditor || deletingItem}
                        onClick={() => setEditCoverUrl('')}
                      >
                        Quitar portada
                      </button>
                    )}
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="edit-item-cover-url">
                      O pega enlace directo de imagen (https://…)
                    </label>
                    <input
                      id="edit-item-cover-url"
                      type="url"
                      className="field-input"
                      placeholder="https://ejemplo.com/poster.jpg"
                      value={editCoverUrl}
                      onChange={(e) => setEditCoverUrl(e.target.value)}
                      disabled={savingEditor || deletingItem}
                    />
                  </div>
                </div>

                <div className="custom-list-box">
                  <div className="search-result-header">
                    <div>
                      <div className="search-result-title">
                        Botones «Ver en…» (plataformas)
                      </div>
                      <p className="panel-subtitle">
                        Se buscan automáticamente por internet o puedes añadir/editar los enlaces
                        manualmente.
                      </p>
                    </div>
                    <div className="hero-actions">
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={savingEditor || deletingItem || autoFindingEditorLinks}
                        onClick={handleAutoFindEditorLinks}
                      >
                        {autoFindingEditorLinks ? 'Buscando…' : 'Buscar automáticamente'}
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={savingEditor || deletingItem}
                        onClick={() =>
                          setEditWatchLinks((prev) => [
                            ...prev,
                            { platform: 'Netflix', url: '' },
                          ])
                        }
                      >
                        + Añadir manual
                      </button>
                    </div>
                  </div>

                  {editWatchLinks.length > 0 && (
                    <div className="catalog-watch-editor-list">
                      {editWatchLinks.map((link, idx) => (
                        <div key={idx} className="catalog-watch-editor-row">
                          <select
                            className="field-input"
                            value={
                              STREAMING_PLATFORMS.includes(link.platform)
                                ? link.platform
                                : 'Otra plataforma'
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditWatchLinks((prev) =>
                                prev.map((entry, i) =>
                                  i === idx
                                    ? {
                                        ...entry,
                                        platform: val === 'Otra plataforma' ? '' : val,
                                      }
                                    : entry
                                )
                              );
                            }}
                            disabled={savingEditor || deletingItem}
                          >
                            {STREAMING_PLATFORMS.map((plat) => (
                              <option key={plat} value={plat}>
                                {plat}
                              </option>
                            ))}
                          </select>

                          {!STREAMING_PLATFORMS.slice(0, -1).includes(link.platform) && (
                            <input
                              type="text"
                              className="field-input"
                              placeholder="Nombre plataforma"
                              value={link.platform}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditWatchLinks((prev) =>
                                  prev.map((entry, i) =>
                                    i === idx ? { ...entry, platform: val } : entry
                                  )
                                );
                              }}
                              disabled={savingEditor || deletingItem}
                            />
                          )}

                          <input
                            type="url"
                            className="field-input"
                            placeholder="https://www.netflix.com/title/..."
                            value={link.url}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditWatchLinks((prev) =>
                                prev.map((entry, i) =>
                                  i === idx ? { ...entry, url: val } : entry
                                )
                              );
                            }}
                            disabled={savingEditor || deletingItem}
                          />

                          <button
                            type="button"
                            className="mini-btn"
                            disabled={savingEditor || deletingItem}
                            onClick={() =>
                              setEditWatchLinks((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Quitar plataforma"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="hero-actions">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingEditor || deletingItem || !editTitle.trim()}
                  >
                    {savingEditor ? 'Guardando cambios…' : 'Guardar ficha completa'}
                  </button>

                  {!confirmDeleteEditor && (
                    <button
                      type="button"
                      className="btn-danger"
                      disabled={savingEditor || deletingItem}
                      onClick={() => setConfirmDeleteEditor(true)}
                    >
                      Eliminar del catálogo
                    </button>
                  )}
                </div>

                {confirmDeleteEditor && (
                  <div className="catalog-delete-confirm-bar" role="alert">
                    <span>
                      ¿Eliminar definitivamente <strong>«{editorItem.title}»</strong> del catálogo?
                    </span>
                    <div className="hero-actions">
                      <button
                        type="button"
                        className="btn-danger"
                        disabled={deletingItem}
                        onClick={() => handleDeleteCatalogItem(editorItem)}
                      >
                        {deletingItem ? 'Eliminando…' : 'Sí, eliminar'}
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={deletingItem}
                        onClick={() => setConfirmDeleteEditor(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}