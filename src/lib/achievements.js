const SLIME_TAPS_KEY = 'marivamood_slime_taps_v1';
const DAILY_PET_DAYS_PREFIX = 'marivamood_daily_pets_';
const ACCESSORY_KEY_PREFIX = 'marivamood_slime_acc_';
const OWNED_ACC_KEY_PREFIX = 'marivamood_owned_acc_';
const SPENT_COINS_KEY_PREFIX = 'marivamood_spent_coins_';

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSlimeTaps() {
  try {
    const raw = Number(localStorage.getItem(SLIME_TAPS_KEY) || '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

export function incrementSlimeTaps() {
  const next = getSlimeTaps() + 1;
  try {
    localStorage.setItem(SLIME_TAPS_KEY, String(next));
  } catch {
    // Ignoramos si el almacenamiento está restringido
  }
  return next;
}

export function getStoredDailyPetDays(userId = 'default') {
  try {
    const raw = localStorage.getItem(`${DAILY_PET_DAYS_PREFIX}${userId || 'default'}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? [...new Set(parsed.filter(Boolean))] : [];
  } catch {
    return [];
  }
}

export function setStoredDailyPetDays(userId = 'default', days = []) {
  try {
    localStorage.setItem(
      `${DAILY_PET_DAYS_PREFIX}${userId || 'default'}`,
      JSON.stringify([...new Set(days.filter(Boolean))])
    );
  } catch {
    // Ignoramos si el almacenamiento está restringido
  }
}

export function getStoredAccessory(roomId = 'default') {
  try {
    return localStorage.getItem(`${ACCESSORY_KEY_PREFIX}${roomId || 'default'}`) || 'none';
  } catch {
    return 'none';
  }
}

export function setStoredAccessory(roomId = 'default', accessoryId = 'none') {
  try {
    localStorage.setItem(`${ACCESSORY_KEY_PREFIX}${roomId || 'default'}`, accessoryId || 'none');
  } catch {
    // Ignoramos si el almacenamiento está restringido
  }
}

export function getStoredOwnedAccessories(userId = 'default') {
  try {
    const raw = localStorage.getItem(`${OWNED_ACC_KEY_PREFIX}${userId || 'default'}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setStoredOwnedAccessories(userId = 'default', list = []) {
  try {
    localStorage.setItem(
      `${OWNED_ACC_KEY_PREFIX}${userId || 'default'}`,
      JSON.stringify([...new Set(list)])
    );
  } catch {
    // Ignoramos si el almacenamiento está restringido
  }
}

export function getStoredSpentCoins(userId = 'default') {
  try {
    const raw = Number(localStorage.getItem(`${SPENT_COINS_KEY_PREFIX}${userId || 'default'}`) || '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

export function setStoredSpentCoins(userId = 'default', amount = 0) {
  try {
    localStorage.setItem(
      `${SPENT_COINS_KEY_PREFIX}${userId || 'default'}`,
      String(Math.max(0, Math.floor(amount)))
    );
  } catch {
    // Ignoramos si el almacenamiento está restringido
  }
}

export const SLIME_ACCESSORIES = {
  bow: {
    id: 'bow',
    label: 'Lazo clásico del Slime',
    source: 'Logro: El comienzo',
    desc: 'Un lazo rosado suave colocado con mimo en un lateral.',
  },
  sprout: {
    id: 'sprout',
    label: 'Brote mágico',
    source: 'Logro: Primera huella',
    desc: 'Dos hojitas frescas que brotan al completar vuestra primera ficha.',
  },
  glasses: {
    id: 'glasses',
    label: 'Gafas de lectura',
    source: 'Logro: Curadora de sala',
    desc: 'Montura redonda ligera para revisar sinopsis y reseñas.',
  },
  '3d_glasses': {
    id: '3d_glasses',
    label: 'Gafas de cine 3D',
    source: 'Logro: Cinéfila de sofá',
    desc: 'Cristales azul y rojo listos para sesión doble de películas.',
  },
  headphones: {
    id: 'headphones',
    label: 'Auriculares cozy',
    source: 'Logro: Un capítulo más',
    desc: 'Cascos acolchados a juego con el color de la sala.',
  },
  beret: {
    id: 'beret',
    label: 'Boina de exploradora',
    source: 'Logro: Cómplices de finde',
    desc: 'Boina ladeada ideal para apuntar planes y escapadas.',
  },
  sleep_cap: {
    id: 'sleep_cap',
    label: 'Gorro de dormir con luna',
    source: 'Logro: Maratonista nocturna',
    desc: 'Gorro nocturno con pompón lunar para trasnochar viendo series.',
  },
  cat_ears: {
    id: 'cat_ears',
    label: 'Orejas de gatito',
    source: 'Logro: Cuidadora experta',
    desc: 'Orejas felinas suaves desbloqueadas a base de mimos.',
  },
  halo: {
    id: 'halo',
    label: 'Halo estelar',
    source: 'Logro: Voz de la sala',
    desc: 'Aro dorado flotante ganado por escribir reseñas verificadas.',
  },
  crown: {
    id: 'crown',
    label: 'Corona dorada del Slime',
    source: 'Logro: Centenaria',
    desc: 'Corona real forjada tras completar 100 fichas juntas.',
  },
  celestial_crown: {
    id: 'celestial_crown',
    label: 'Corona celestial animada',
    source: 'Logro: Leyenda',
    desc: 'Corona suprema con anillo orbital para leyendas de la cabaña.',
  },
  scarf: {
    id: 'scarf',
    label: 'Bufanda acogedora',
    source: 'Tienda de monedas',
    desc: 'Bufanda calentita para las noches junto a la fogata.',
  },
  sparkle_aura: {
    id: 'sparkle_aura',
    label: 'Destellos de gelatina',
    source: 'Tienda de monedas',
    desc: 'Pequeñas chispas luminosas flotando alrededor del Slime.',
  },
  flower_crown: {
    id: 'flower_crown',
    label: 'Corona de flores silvestres',
    source: 'Tienda de monedas',
    desc: 'Guirnalda primaveral tejida a mano.',
  },
};

export const SHOP_ITEMS = [
  {
    id: 'scarf',
    section: 'coins',
    title: 'Bufanda acogedora',
    subtitle: 'Complemento de cabaña',
    desc: 'Bufanda suave alrededor del cuerpo para las sesiones de manta y peli.',
    price: 45,
    comingSoon: false,
    isPaidSpecial: false,
  },
  {
    id: 'sparkle_aura',
    section: 'coins',
    title: 'Destellos de gelatina',
    subtitle: 'Efecto visual suave',
    desc: 'Rodea al Slime con destellos estelares mientras pasea por la cabaña.',
    price: 75,
    comingSoon: false,
    isPaidSpecial: false,
  },
  {
    id: 'flower_crown',
    section: 'coins',
    title: 'Corona de flores silvestres',
    subtitle: 'Complemento artesanal',
    desc: 'Flores pastel sobre la cabeza para darle un toque primaveral.',
    price: 110,
    comingSoon: false,
    isPaidSpecial: false,
  },
  {
    id: 'soon_ghibli_forest',
    section: 'series_movies',
    title: 'Sombrero del Bosque & Espíritu Hollín',
    subtitle: 'Inspirado en animación japonesa',
    desc: 'Outfit temático de película con sombrero campestre y pequeño acompañante.',
    price: 180,
    comingSoon: true,
    isPaidSpecial: false,
  },
  {
    id: 'soon_magic_academy',
    section: 'series_movies',
    title: 'Capa y Bufanda de Academia Mágica',
    subtitle: 'Inspirado en saga de cine fantástico',
    desc: 'Túnica de aprendiz con gafas redondas y varita brillante.',
    price: 200,
    comingSoon: true,
    isPaidSpecial: false,
  },
  {
    id: 'soon_retro_80s',
    section: 'series_movies',
    title: 'Gorra Retro & Walkie-Talkie',
    subtitle: 'Inspirado en series de misterio ochentero',
    desc: 'Look clásico de pandilla nocturna con linterna y gorra bicolor.',
    price: 190,
    comingSoon: true,
    isPaidSpecial: false,
  },
  {
    id: 'soon_galactic_hero',
    section: 'series_movies',
    title: 'Capucha Galáctica & Sable Estelar',
    subtitle: 'Inspirado en ciencia ficción espacial',
    desc: 'Atuendo interestelar con brillo de plasma en el borde.',
    price: 220,
    comingSoon: true,
    isPaidSpecial: false,
  },
  {
    id: 'fx_aurora_slime',
    section: 'special_fx',
    title: 'Slime Aurora Boreal (Efecto Reactivo)',
    subtitle: 'Edición Especial · De pago',
    desc: 'Cambia de matiz iridiscente al caminar y deja ondas de aurora tras cada paso.',
    priceLabel: 'Edición Especial · Próximamente',
    comingSoon: true,
    isPaidSpecial: true,
  },
  {
    id: 'fx_constellation_spirit',
    section: 'special_fx',
    title: 'Espíritu de Constelación Viva',
    subtitle: 'Edición Especial · De pago',
    desc: 'Órbita de estrellas animadas, halo cósmico y expresiones exclusivas en la cabaña.',
    priceLabel: 'Edición Especial · Próximamente',
    comingSoon: true,
    isPaidSpecial: true,
  },
];

export const COIN_RULES = [
  { label: 'Publicar una reseña verificada (mín. 10 palabras)', coins: '+25 monedas' },
  { label: 'Completar una película, serie o plan', coins: '+15 monedas' },
  { label: 'Añadir una ficha nueva a la sala', coins: '+5 monedas' },
  { label: 'Desbloquear un logro de la cabaña', coins: '+30 monedas' },
  { label: 'Mimar al Slime (1 vez al día)', coins: '+10 monedas' },
];

export function calculateEarnedCoins({
  totalItems = 0,
  totalCompleted = 0,
  reviewsCount = 0,
  unlockedAchievementsCount = 0,
  dailyPetCount = 0,
}) {
  const fromItems = Math.max(0, totalItems) * 5;
  const fromCompleted = Math.max(0, totalCompleted) * 15;
  const fromReviews = Math.max(0, reviewsCount) * 25;
  const fromAchievements = Math.max(0, unlockedAchievementsCount) * 30;
  const fromDailyPets = Math.max(0, dailyPetCount) * 10;
  return fromItems + fromCompleted + fromReviews + fromAchievements + fromDailyPets;
}

export const ACHIEVEMENT_CATEGORIES = [
  { id: 'collection', label: 'COLECCIÓN Y SALA' },
  { id: 'completed', label: 'COMPLETADAS' },
  { id: 'movies', label: 'MARATÓN DE CINE' },
  { id: 'series', label: 'SERIES Y ANIME' },
  { id: 'plans', label: 'PLANES Y EXPERIENCIAS' },
  { id: 'hours', label: 'TIEMPO COMPARTIDO' },
  { id: 'reviews', label: 'RESEÑAS VERIFICADAS' },
  { id: 'slime', label: 'VÍNCULO CON EL SLIME' },
];

export const ACHIEVEMENTS_CATALOG = [
  {
    id: 'col_1',
    category: 'collection',
    title: 'El comienzo',
    desc: 'Guarda tu primera ficha en la sala',
    target: 1,
    metric: 'totalItems',
    reward: 'Lazo clásico del Slime (Inventario)',
    accessoryId: 'bow',
  },
  {
    id: 'col_15',
    category: 'collection',
    title: 'Estantería en marcha',
    desc: '15 fichas guardadas en la sala',
    target: 15,
    metric: 'totalItems',
    reward: '+30 monedas Slime',
  },
  {
    id: 'col_50',
    category: 'collection',
    title: 'Curadora de sala',
    desc: '50 fichas guardadas en la sala',
    target: 50,
    metric: 'totalItems',
    reward: 'Gafas de lectura (Inventario)',
    accessoryId: 'glasses',
  },
  {
    id: 'col_120',
    category: 'collection',
    title: 'Archivo viviente',
    desc: '120 fichas guardadas en la sala',
    target: 120,
    metric: 'totalItems',
    reward: '+30 monedas Slime',
  },
  {
    id: 'col_250',
    category: 'collection',
    title: 'Enciclopedia de la cabaña',
    desc: '250 fichas guardadas en la sala',
    target: 250,
    metric: 'totalItems',
    reward: '+30 monedas Slime',
  },
  {
    id: 'done_1',
    category: 'completed',
    title: 'Primera huella',
    desc: 'Completa tu primera ficha',
    target: 1,
    metric: 'totalCompleted',
    reward: 'Brote mágico (Inventario)',
    accessoryId: 'sprout',
  },
  {
    id: 'done_10',
    category: 'completed',
    title: 'Calentando motores',
    desc: '10 fichas completadas',
    target: 10,
    metric: 'totalCompleted',
    reward: '+30 monedas Slime',
  },
  {
    id: 'done_50',
    category: 'completed',
    title: 'Experta',
    desc: '50 fichas completadas',
    target: 50,
    metric: 'totalCompleted',
    reward: '+30 monedas Slime',
  },
  {
    id: 'done_100',
    category: 'completed',
    title: 'Centenaria',
    desc: '100 fichas completadas',
    target: 100,
    metric: 'totalCompleted',
    reward: 'Corona dorada del Slime (Inventario)',
    accessoryId: 'crown',
  },
  {
    id: 'done_250',
    category: 'completed',
    title: 'Leyenda',
    desc: '250 fichas completadas',
    target: 250,
    metric: 'totalCompleted',
    reward: 'Corona celestial animada (Inventario)',
    accessoryId: 'celestial_crown',
  },
  {
    id: 'mov_1',
    category: 'movies',
    title: 'Primera sesión',
    desc: 'Completa 1 película',
    target: 1,
    metric: 'moviesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'mov_10',
    category: 'movies',
    title: 'Cinéfila de sofá',
    desc: '10 películas completadas',
    target: 10,
    metric: 'moviesDone',
    reward: 'Gafas de cine 3D (Inventario)',
    accessoryId: '3d_glasses',
  },
  {
    id: 'mov_30',
    category: 'movies',
    title: 'Cartelera completa',
    desc: '30 películas completadas',
    target: 30,
    metric: 'moviesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'mov_75',
    category: 'movies',
    title: 'Directora de sala',
    desc: '75 películas completadas',
    target: 75,
    metric: 'moviesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'mov_150',
    category: 'movies',
    title: 'Séptimo arte eterno',
    desc: '150 películas completadas',
    target: 150,
    metric: 'moviesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'ser_1',
    category: 'series',
    title: 'Piloto superado',
    desc: 'Completa 1 serie o anime',
    target: 1,
    metric: 'seriesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'ser_5',
    category: 'series',
    title: 'Un capítulo más',
    desc: '5 series completadas',
    target: 5,
    metric: 'seriesDone',
    reward: 'Auriculares cozy (Inventario)',
    accessoryId: 'headphones',
  },
  {
    id: 'ser_15',
    category: 'series',
    title: 'Maratonista nocturna',
    desc: '15 series completadas',
    target: 15,
    metric: 'seriesDone',
    reward: 'Gorro de dormir con luna (Inventario)',
    accessoryId: 'sleep_cap',
  },
  {
    id: 'ser_35',
    category: 'series',
    title: 'Maestra de temporadas',
    desc: '35 series completadas',
    target: 35,
    metric: 'seriesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'ser_80',
    category: 'series',
    title: 'Cronista de sagas',
    desc: '80 series completadas',
    target: 80,
    metric: 'seriesDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'plan_1',
    category: 'plans',
    title: 'Primer plan juntas',
    desc: 'Completa 1 plan o actividad',
    target: 1,
    metric: 'plansDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'plan_10',
    category: 'plans',
    title: 'Cómplices de finde',
    desc: '10 planes completados',
    target: 10,
    metric: 'plansDone',
    reward: 'Boina de exploradora (Inventario)',
    accessoryId: 'beret',
  },
  {
    id: 'plan_25',
    category: 'plans',
    title: 'Exploradora urbana',
    desc: '25 planes completados',
    target: 25,
    metric: 'plansDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'plan_60',
    category: 'plans',
    title: 'Coleccionista de recuerdos',
    desc: '60 planes completados',
    target: 60,
    metric: 'plansDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'plan_120',
    category: 'plans',
    title: 'Alma aventurera',
    desc: '120 planes completados',
    target: 120,
    metric: 'plansDone',
    reward: '+30 monedas Slime',
  },
  {
    id: 'hrs_2',
    category: 'hours',
    title: 'Primeras horas',
    desc: 'Acumula 2 horas completadas',
    target: 2,
    metric: 'totalHours',
    reward: '+30 monedas Slime',
  },
  {
    id: 'hrs_20',
    category: 'hours',
    title: 'Tarde entera',
    desc: '20 horas completadas',
    target: 20,
    metric: 'totalHours',
    reward: '+30 monedas Slime',
  },
  {
    id: 'hrs_100',
    category: 'hours',
    title: 'Cien horas juntas',
    desc: '100 horas completadas',
    target: 100,
    metric: 'totalHours',
    reward: '+30 monedas Slime',
  },
  {
    id: 'hrs_250',
    category: 'hours',
    title: 'Medio millar',
    desc: '250 horas completadas',
    target: 250,
    metric: 'totalHours',
    reward: '+30 monedas Slime',
  },
  {
    id: 'hrs_500',
    category: 'hours',
    title: 'Milenio compartido',
    desc: '500 horas completadas',
    target: 500,
    metric: 'totalHours',
    reward: '+30 monedas Slime',
  },
  {
    id: 'rev_1',
    category: 'reviews',
    title: 'Primera crítica',
    desc: 'Escribe 1 reseña verificada (mín. 10 palabras)',
    target: 1,
    metric: 'reviewsCount',
    reward: '+30 monedas Slime',
  },
  {
    id: 'rev_5',
    category: 'reviews',
    title: 'Voz de la sala',
    desc: 'Escribe 5 reseñas verificadas',
    target: 5,
    metric: 'reviewsCount',
    reward: 'Halo estelar (Inventario)',
    accessoryId: 'halo',
  },
  {
    id: 'rev_15',
    category: 'reviews',
    title: 'Analista detallada',
    desc: 'Escribe 15 reseñas verificadas',
    target: 15,
    metric: 'reviewsCount',
    reward: '+30 monedas Slime',
  },
  {
    id: 'rev_40',
    category: 'reviews',
    title: 'Cronista oficial',
    desc: 'Escribe 40 reseñas verificadas',
    target: 40,
    metric: 'reviewsCount',
    reward: '+30 monedas Slime',
  },
  {
    id: 'rev_100',
    category: 'reviews',
    title: 'Pluma legendaria',
    desc: 'Escribe 100 reseñas verificadas',
    target: 100,
    metric: 'reviewsCount',
    reward: '+30 monedas Slime',
  },
  {
    id: 'slime_5',
    category: 'slime',
    title: 'Primer mimo',
    desc: 'Acaricia al Slime 5 veces',
    target: 5,
    metric: 'slimeTaps',
    reward: '+30 monedas Slime',
  },
  {
    id: 'slime_50',
    category: 'slime',
    title: 'Compañera inseparable',
    desc: '50 caricias al Slime',
    target: 50,
    metric: 'slimeTaps',
    reward: '+30 monedas Slime',
  },
  {
    id: 'slime_200',
    category: 'slime',
    title: 'Cuidadora experta',
    desc: '200 caricias al Slime',
    target: 200,
    metric: 'slimeTaps',
    reward: 'Orejas de gatito (Inventario)',
    accessoryId: 'cat_ears',
  },
  {
    id: 'slime_500',
    category: 'slime',
    title: 'Corazón de gelatina',
    desc: '500 caricias al Slime',
    target: 500,
    metric: 'slimeTaps',
    reward: '+30 monedas Slime',
  },
  {
    id: 'slime_1000',
    category: 'slime',
    title: 'Deidad del Slime',
    desc: '1.000 caricias al Slime',
    target: 1000,
    metric: 'slimeTaps',
    reward: '+30 monedas Slime',
  },
];

export function evaluateAchievements(metrics) {
  return ACHIEVEMENTS_CATALOG.map((item) => {
    const rawValue = Number(metrics[item.metric]) || 0;
    const current = Math.min(Math.floor(rawValue), item.target);
    const unlocked = rawValue >= item.target;
    const pct = Math.min(100, Math.round((rawValue / item.target) * 100));

    return {
      ...item,
      current,
      unlocked,
      pct,
    };
  });
}