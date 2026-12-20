import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../lib/api.js';
import { getSafeHref } from '../lib/categories.js';
import { supabase } from '../lib/supabase.js';

const POSTER_CACHE_KEY = 'marivamood_poster_cache_v3';
const ITEMS_PER_PAGE = 12;

const FEATURED_STARTERS = [
  {
    source: 'wikidata',
    external_id: 'Q106589659',
    category: 'series',
    title: 'Arcane',
    original_title: 'Arcane',
    year: 2021,
    seasons: 2,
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

export default function CatalogView({
  activeRoom,
  roomItems = [],
  pendingCount = 0,
  isAdmin = false,
  onItemAdded,
  onOpenDecider,
  onNavigate,
  onMoodChange,
}) {
  const catalogTopRef = useRef(null);
  const [catalogItems, setCatalogItems] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [posterMap, setPosterMap] = useState(() => readPosterCache());
  const [brokenPosters, setBrokenPosters] = useState(() => new Set());
  const attemptedPosterKeys = useRef(new Set());

  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteSearchResults, setRemoteSearchResults] = useState([]);
  const [searchInfo, setSearchInfo] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);

  // Estado del editor de portadas exclusivo para admin
  const [posterEditorItem, setPosterEditorItem] = useState(null);
  const [posterUrlInput, setPosterUrlInput] = useState('');
  const [savingPoster, setSavingPoster] = useState(false);
  const [posterError, setPosterError] = useState('');

  const loadGlobalCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const data = await apiFetch('/api/search?browse=1');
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
  }, [loadGlobalCatalog]);

  const roomItemByCatalogId = useMemo(() => {
    const map = new Map();
    for (const item of roomItems) {
      if (item.catalog_id) map.set(item.catalog_id, item);
      map.set(`title:${normalizeTitleKey(item.title)}`, item);
    }
    return map;
  }, [roomItems]);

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
      if (seenExternal.has(extKey) || seenTitles.has(titleKey)) continue;
      merged.push({ ...starter, isSavedInCatalog: false });
    }

    return merged;
  }, [catalogItems]);

  const visibleCatalog = useMemo(() => {
    const q = normalizeTitleKey(searchQuery);
    return combinedCatalog.filter((item) => {
      if (filterType === 'movie' && item.category !== 'movie') return false;
      if (filterType === 'series' && item.category !== 'series') return false;

      const inRoom =
        (item.id && roomItemByCatalogId.has(item.id)) ||
        roomItemByCatalogId.has(`title:${normalizeTitleKey(item.title)}`);
      if (filterType === 'in_room' && !inRoom) return false;

      if (!q) return true;
      const inTitle = normalizeTitleKey(item.title).includes(q);
      const inOrig = normalizeTitleKey(item.original_title || '').includes(q);
      const inGenres = Array.isArray(item.genres)
        ? item.genres.some((g) => normalizeTitleKey(g).includes(q))
        : false;
      return inTitle || inOrig || inGenres;
    });
  }, [combinedCatalog, filterType, searchQuery, roomItemByCatalogId]);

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
      for (const item of missing) {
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

          const res = await apiFetch(`/api/search?${params.toString()}`);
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

  function openPosterEditor(item) {
    setPosterEditorItem(item);
    setPosterUrlInput(getResolvedCover(item) || '');
    setPosterError('');
  }

  async function persistAdminCover(targetItem, nextUrl) {
    setSavingPoster(true);
    setPosterError('');

    try {
      const res = await apiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'set_cover',
          catalog_id: targetItem.id || null,
          source: targetItem.source || 'wikidata',
          external_id: targetItem.external_id || null,
          category: targetItem.category === 'series' ? 'series' : 'movie',
          title: targetItem.title,
          original_title: targetItem.original_title || null,
          year: targetItem.year ?? null,
          duration_minutes: targetItem.duration_minutes ?? null,
          seasons: targetItem.seasons ?? null,
          synopsis: targetItem.synopsis || null,
          genres: Array.isArray(targetItem.genres) ? targetItem.genres : [],
          cover_url: nextUrl || '',
        },
      });

      const saved = res?.item;
      if (saved) {
        setCatalogItems((prev) => [
          saved,
          ...prev.filter(
            (entry) =>
              entry.id !== saved.id &&
              normalizeTitleKey(entry.title) !== normalizeTitleKey(saved.title)
          ),
        ]);
      }

      const pKey = `${targetItem.category || 'movie'}:${normalizeTitleKey(targetItem.title)}`;
      setBrokenPosters((prev) => {
        const next = new Set(prev);
        next.delete(pKey);
        return next;
      });
      setPosterMap((prev) => {
        const next = { ...prev };
        if (nextUrl) next[pKey] = nextUrl;
        else delete next[pKey];
        writePosterCache(next);
        return next;
      });

      setPosterEditorItem(null);
      setFeedback({
        type: 'ok',
        text: nextUrl
          ? `Portada de «${targetItem.title}» actualizada para todo el catálogo.`
          : `Portada personalizada de «${targetItem.title}» eliminada.`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (err) {
      setPosterError(err?.message || 'No se pudo guardar la portada.');
    } finally {
      setSavingPoster(false);
    }
  }

  async function handleAdminPosterFileUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !posterEditorItem || !supabase) return;

    if (!file.type.startsWith('image/')) {
      setPosterError('Selecciona una imagen válida (JPG, PNG o WebP).');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setPosterError('La imagen no puede superar 4 MB.');
      return;
    }

    setSavingPoster(true);
    setPosterError('');

    try {
      const ext =
        (file.name.split('.').pop() || 'jpg')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'jpg';
      const slug =
        normalizeTitleKey(posterEditorItem.title)
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 32) || 'poster';
      const filePath = `catalog-posters/${slug}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw uploadErr;

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = pub?.publicUrl;
      if (!publicUrl) throw new Error('No se pudo obtener el enlace público de la imagen.');

      await persistAdminCover(posterEditorItem, publicUrl);
    } catch (err) {
      setPosterError(err?.message || 'No se pudo subir la imagen al almacenamiento.');
      setSavingPoster(false);
    }
  }

  async function handleSearchSubmit(event) {
    event.preventDefault();
    const clean = searchQuery.trim();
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
      if (filterType === 'movie' || filterType === 'series') {
        params.set('category', filterType);
      }

      const data = await apiFetch(`/api/search?${params.toString()}`);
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
        setSearchInfo('No encontramos coincidencias exactas. Prueba con otro título o en inglés.');
      } else if (remote.length > 0) {
        setSearchInfo(
          'Pulsa «+ Peli al catálogo» o «+ Serie al catálogo» para guardarla con su portada.'
        );
      }
      if (onMoodChange) onMoodChange(remote.length + local.length > 0 ? 'excited' : 'calm');
    } catch (error) {
      setSearchInfo(error?.message || 'No se pudo completar la búsqueda externa.');
    } finally {
      setSearchingRemote(false);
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
            text: `«${item.title}» ya está en el catálogo. Crea o elige una sala en «Salas y Listas» para guardarla en tu lista.`,
          });
          return;
        }

        const res = await apiFetch('/api/items', {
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

      let resolvedCatalog = null;
      let resolvedRoomItem = null;

      if (item.external_id && (item.source === 'wikidata' || item.source === 'wikipedia')) {
        const res = await apiFetch('/api/resolve', {
          method: 'POST',
          body: {
            source: item.source,
            external_id: item.external_id,
            category: preferredCategory || item.category || undefined,
            room_id: activeRoom?.id || null,
            add_to_room: Boolean(activeRoom),
          },
        });
        resolvedCatalog = res?.item || null;
        resolvedRoomItem = res?.room_item || null;
      } else if (activeRoom) {
        const res = await apiFetch('/api/items', {
          method: 'POST',
          body: {
            room_id: activeRoom.id,
            category: preferredCategory || item.category || 'movie',
            title: item.title,
            year: item.year ?? null,
            duration_minutes: item.duration_minutes ?? null,
            synopsis: item.synopsis || null,
            share_to_catalog: true,
          },
        });
        resolvedCatalog = res?.catalog_item || null;
        resolvedRoomItem = res?.item || null;
      }

      if (resolvedCatalog) {
        setCatalogItems((prev) => [
          resolvedCatalog,
          ...prev.filter((entry) => entry.id !== resolvedCatalog.id),
        ]);
        setCurrentPage(1);
      }

      setRemoteSearchResults((prev) =>
        prev.filter((entry) => entry.external_id !== item.external_id)
      );

      if (resolvedRoomItem && onItemAdded) {
        onItemAdded(resolvedRoomItem);
      }

      setFeedback({
        type: 'ok',
        text: activeRoom
          ? `«${resolvedCatalog?.title || item.title}» sumada al catálogo general y a «${activeRoom.name}».`
          : `«${resolvedCatalog?.title || item.title}» sumada al catálogo general.`,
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
            Explora los {visibleCatalog.length} títulos disponibles o busca cualquier película o
            serie para sumarla al catálogo y a tu sala.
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
          <button
            type="submit"
            className="btn-primary"
            disabled={searchingRemote || searchQuery.trim().length < 2}
          >
            {searchingRemote ? 'Buscando…' : 'Buscar y añadir'}
          </button>
        </div>

        <div className="filter-pills">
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
              onClick={() => {
                setFilterType(tab.id);
                setCurrentPage(1);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </form>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {(remoteSearchResults.length > 0 || searchInfo) && (
        <div className="catalog-remote-box">
          <div className="category-group-label">¿NO ESTABA? SÚMALO AL CATÁLOGO</div>
          {searchInfo && <p className="panel-subtitle">{searchInfo}</p>}
          {remoteSearchResults.length > 0 && (
            <div className="search-results">
              {remoteSearchResults.slice(0, 6).map((rem) => {
                const key = `${rem.source}:${rem.external_id}`;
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
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={busyKey === key}
                          onClick={() => handleAddCatalogOrRoom(rem, 'movie')}
                        >
                          {busyKey === key ? 'Guardando…' : '+ Peli al catálogo'}
                        </button>
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={busyKey === key}
                          onClick={() => handleAddCatalogOrRoom(rem, 'series')}
                        >
                          {busyKey === key ? 'Guardando…' : '+ Serie al catálogo'}
                        </button>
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
          <div className="search-result-title">No hay títulos en esta vista</div>
          <p className="panel-subtitle">
            Pulsa <strong>Buscar y añadir</strong> arriba para traer esa película o serie al
            catálogo.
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
                <article key={key} className="catalog-card">
                  <div
                    className={`catalog-poster ${safeCover ? 'has-cover' : ''}`}
                    style={{
                      background: item.accent || getCardGradient(item.title, idx),
                    }}
                    onClick={() => setSelectedDetail(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedDetail(item);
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

                    {isAdmin && (
                      <button
                        type="button"
                        className="catalog-admin-btn"
                        title="Cambiar portada (Admin)"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPosterEditor(item);
                        }}
                      >
                        Portada
                      </button>
                    )}
                  </div>

                  <div className="catalog-card-body">
                    <h3
                      className="catalog-card-title"
                      onClick={() => setSelectedDetail(item)}
                    >
                      {item.title}
                    </h3>
                    <div className="catalog-card-meta">{metaLine}</div>

                    {Array.isArray(item.genres) && item.genres.length > 0 && (
                      <div className="catalog-genres-row">
                        {item.genres.slice(0, 2).map((g) => (
                          <span key={g} className="catalog-genre-pill">
                            {g}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="catalog-card-synopsis">
                      {item.synopsis || 'Ficha disponible en el catálogo compartido.'}
                    </p>

                    <div className="catalog-card-actions">
                      {roomEntry ? (
                        <button
                          type="button"
                          className="mini-btn is-equipped-btn"
                          onClick={() => onNavigate('rooms')}
                        >
                          Ver en mi sala
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={busyKey === key}
                          onClick={() => handleAddCatalogOrRoom(item)}
                        >
                          {busyKey === key
                            ? 'Añadiendo…'
                            : item.isSavedInCatalog
                              ? '+ A mi sala'
                              : '+ Añadir al catálogo'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => setSelectedDetail(item)}
                      >
                        Ficha
                      </button>
                    </div>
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

      {/* Modal flotante de detalle (Ficha) */}
      {selectedDetail &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => setSelectedDetail(null)}
          >
            <div
              className="liquid-card modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="panel-header-row">
                <div>
                  <div className="hero-eyebrow">
                    {selectedDetail.category === 'series' ? 'Serie' : 'Película'}
                    {selectedDetail.year ? ` · ${selectedDetail.year}` : ''}
                  </div>
                  <h3 className="panel-title">{selectedDetail.title}</h3>
                </div>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setSelectedDetail(null)}
                >
                  Cerrar
                </button>
              </div>

              {getResolvedCover(selectedDetail) && (
                <img
                  src={getResolvedCover(selectedDetail)}
                  alt={selectedDetail.title}
                  className="catalog-modal-poster"
                />
              )}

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
                <button
                  type="button"
                  className="btn-primary"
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

                {isAdmin && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      const target = selectedDetail;
                      setSelectedDetail(null);
                      openPosterEditor(target);
                    }}
                  >
                    Cambiar portada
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
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal flotante exclusivo de administrador para subir o pegar portada */}
      {isAdmin &&
        posterEditorItem &&
        createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !savingPoster && setPosterEditorItem(null)}
          >
            <div
              className="liquid-card modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="panel-header-row">
                <div>
                  <div className="hero-eyebrow">Administrador · Portada</div>
                  <h3 className="panel-title">{posterEditorItem.title}</h3>
                </div>
                <button
                  type="button"
                  className="mini-btn"
                  disabled={savingPoster}
                  onClick={() => setPosterEditorItem(null)}
                >
                  Cerrar
                </button>
              </div>

              {posterError && (
                <div className="form-alert is-error" role="status">
                  {posterError}
                </div>
              )}

              <div className="custom-list-box poster-upload-box">
                <div className="search-result-title">Opción 1 · Subir foto desde tu dispositivo</div>
                <p className="panel-subtitle">
                  Sube un póster en JPG, PNG o WebP (máx. 4 MB). Quedará guardado en el catálogo
                  para todos.
                </p>
                <label className="btn-primary avatar-upload-label">
                  {savingPoster ? 'Subiendo imagen…' : 'Elegir imagen y guardar'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    hidden
                    disabled={savingPoster}
                    onChange={handleAdminPosterFileUpload}
                  />
                </label>
              </div>

              <form
                className="auth-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  persistAdminCover(posterEditorItem, posterUrlInput.trim());
                }}
              >
                <div className="field-group">
                  <label className="field-label" htmlFor="admin-poster-url">
                    Opción 2 · Pegar enlace directo de imagen (https://…)
                  </label>
                  <input
                    id="admin-poster-url"
                    type="url"
                    className="field-input"
                    placeholder="https://ejemplo.com/poster.jpg"
                    value={posterUrlInput}
                    onChange={(e) => setPosterUrlInput(e.target.value)}
                    disabled={savingPoster}
                  />
                </div>

                <div className="hero-actions">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingPoster || !posterUrlInput.trim()}
                  >
                    {savingPoster ? 'Guardando…' : 'Guardar enlace'}
                  </button>

                  {getResolvedCover(posterEditorItem) && (
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={savingPoster}
                      onClick={() => persistAdminCover(posterEditorItem, '')}
                    >
                      Quitar portada
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}