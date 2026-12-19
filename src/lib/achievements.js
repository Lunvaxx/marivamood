const TAPS_KEY = 'marivamood_slime_taps';

export const SLIME_ACCESSORIES = {
  none: {
    id: 'none',
    label: 'Sin accesorio',
    desc: 'Tu Slime tal como es.',
  },
  sprout: {
    id: 'sprout',
    label: 'Brote tierno',
    desc: 'Un pequeño brote verde en la cabeza.',
  },
  bow: {
    id: 'bow',
    label: 'Lazito rosa',
    desc: 'Un lazo coqueto ladeado.',
  },
  glasses: {
    id: 'glasses',
    label: 'Gafitas redondas',
    desc: 'Ideales para leer reseñas con calma.',
  },
  '3d_glasses': {
    id: '3d_glasses',
    label: 'Gafas 3D',
    desc: 'Listo para sesión de cine en la cabaña.',
  },
  sleep_cap: {
    id: 'sleep_cap',
    label: 'Gorro de dormir',
    desc: 'Para maratones nocturnos antes de dormir.',
  },
  scarf: {
    id: 'scarf',
    label: 'Bufanda calentita',
    desc: 'Perfecta para las noches junto a la fogata.',
  },
  flower_crown: {
    id: 'flower_crown',
    label: 'Corona de flores',
    desc: 'Un toque primaveral y alegre.',
  },
  headphones: {
    id: 'headphones',
    label: 'Auriculares',
    desc: 'Para disfrutar de bandas sonoras sin ruido.',
  },
  beret: {
    id: 'beret',
    label: 'Boina de crítica',
    desc: 'El distintivo oficial de quien puntúa cada obra.',
  },
  cat_ears: {
    id: 'cat_ears',
    label: 'Orejas de gatito',
    desc: 'Unas orejitas suaves desbloqueadas con cariño diario.',
  },
  halo: {
    id: 'halo',
    label: 'Aureola dorada',
    desc: 'Un brillo celestial flotando sobre el Slime.',
  },
  crown: {
    id: 'crown',
    label: 'Corona real',
    desc: 'Para quienes dominan toda la colección de la sala.',
  },
  celestial_crown: {
    id: 'celestial_crown',
    label: 'Corona estelar',
    desc: 'Brilla con luz propia bajo las estrellas.',
  },
  sparkle_aura: {
    id: 'sparkle_aura',
    label: 'Aura de destellos',
    desc: 'Chispitas mágicas alrededor de tu Slime.',
  },
};

export const SHOP_ITEMS = [
  {
    id: 'halo',
    label: 'Aureola dorada',
    desc: 'Flota suavemente sobre su cabecita.',
    price: 45,
  },
  {
    id: 'sparkle_aura',
    label: 'Aura de destellos',
    desc: 'Rodea al Slime de pequeñas estrellas.',
    price: 60,
  },
  {
    id: 'celestial_crown',
    label: 'Corona estelar',
    desc: 'La joya más especial de la tienda.',
    price: 95,
  },
];

export const SLIME_SHOP_ITEMS = SHOP_ITEMS;

export const COIN_RULES = [
  {
    id: 'daily_pet',
    label: 'Mimo diario al Slime (1 vez al día)',
    title: 'Mimo diario al Slime',
    desc: 'Acaricia al Slime una vez al día',
    coins: 10,
    amount: 10,
    reward: '+10 monedas',
  },
  {
    id: 'add_item',
    label: 'Añadir una ficha a la sala',
    title: 'Añadir ficha',
    desc: 'Guarda una película, serie o plan',
    coins: 5,
    amount: 5,
    reward: '+5 monedas',
  },
  {
    id: 'complete_item',
    label: 'Completar una ficha',
    title: 'Completar ficha',
    desc: 'Marca una película, serie o plan como hecho',
    coins: 15,
    amount: 15,
    reward: '+15 monedas',
  },
  {
    id: 'write_review',
    label: 'Escribir una reseña',
    title: 'Escribir reseña',
    desc: 'Puntúa y comenta una ficha de la sala',
    coins: 10,
    amount: 10,
    reward: '+10 monedas',
  },
  {
    id: 'unlock_achievement',
    label: 'Desbloquear un logro',
    title: 'Desbloquear logro',
    desc: 'Completa hitos de la cabaña',
    coins: 30,
    amount: 30,
    reward: '+30 monedas',
  },
];

const ACHIEVEMENT_DEFS = [
  // Colección
  {
    id: 'first_item',
    category: 'Colección de la sala',
    title: 'Primer apunte',
    desc: 'Añade 1 ficha a vuestra sala',
    target: 1,
    metric: 'totalItems',
    accessoryId: 'sprout',
  },
  {
    id: 'items_10',
    category: 'Colección de la sala',
    title: 'Estantería en marcha',
    desc: 'Añade 10 fichas a vuestra sala',
    target: 10,
    metric: 'totalItems',
  },
  {
    id: 'items_25',
    category: 'Colección de la sala',
    title: 'Coleccionista de planes',
    desc: 'Añade 25 fichas a vuestra sala',
    target: 25,
    metric: 'totalItems',
    accessoryId: 'bow',
  },
  {
    id: 'items_50',
    category: 'Colección de la sala',
    title: 'Archivo de la cabaña',
    desc: 'Añade 50 fichas a vuestra sala',
    target: 50,
    metric: 'totalItems',
  },

  // Completados
  {
    id: 'first_done',
    category: 'Sesiones completadas',
    title: 'Primera sesión',
    desc: 'Completa 1 ficha de la sala',
    target: 1,
    metric: 'totalCompleted',
  },
  {
    id: 'done_10',
    category: 'Sesiones completadas',
    title: 'Buen ritmo',
    desc: 'Completa 10 fichas de la sala',
    target: 10,
    metric: 'totalCompleted',
    accessoryId: 'scarf',
  },
  {
    id: 'done_25',
    category: 'Sesiones completadas',
    title: 'Maratón en pareja',
    desc: 'Completa 25 fichas de la sala',
    target: 25,
    metric: 'totalCompleted',
    accessoryId: '3d_glasses',
  },
  {
    id: 'done_50',
    category: 'Sesiones completadas',
    title: 'Leyenda de la cabaña',
    desc: 'Completa 50 fichas de la sala',
    target: 50,
    metric: 'totalCompleted',
    accessoryId: 'crown',
  },

  // Categorías y tiempo
  {
    id: 'movies_5',
    category: 'Géneros y tiempo',
    title: 'Cinéfila',
    desc: 'Completa 5 películas',
    target: 5,
    metric: 'moviesDone',
  },
  {
    id: 'series_3',
    category: 'Géneros y tiempo',
    title: 'Serieadicta',
    desc: 'Completa 3 series',
    target: 3,
    metric: 'seriesDone',
    accessoryId: 'sleep_cap',
  },
  {
    id: 'plans_3',
    category: 'Géneros y tiempo',
    title: 'Más allá de la pantalla',
    desc: 'Completa 3 planes o actividades',
    target: 3,
    metric: 'plansDone',
    accessoryId: 'flower_crown',
  },
  {
    id: 'hours_24',
    category: 'Géneros y tiempo',
    title: '24 horas compartidas',
    desc: 'Acumula 24 horas completadas',
    target: 24,
    metric: 'totalHours',
    accessoryId: 'headphones',
  },

  // Reseñas
  {
    id: 'review_1',
    category: 'Reseñas y opiniones',
    title: 'Primera opinión',
    desc: 'Escribe 1 reseña en la sala',
    target: 1,
    metric: 'reviewsCount',
    accessoryId: 'glasses',
  },
  {
    id: 'review_5',
    category: 'Reseñas y opiniones',
    title: 'Crítica oficial',
    desc: 'Escribe 5 reseñas en la sala',
    target: 5,
    metric: 'reviewsCount',
    accessoryId: 'beret',
  },
  {
    id: 'review_15',
    category: 'Reseñas y opiniones',
    title: 'Voz experta',
    desc: 'Escribe 15 reseñas en la sala',
    target: 15,
    metric: 'reviewsCount',
  },

  // Vínculo con el Slime (por mimos diarios: 5, 15, 30, 90, 150, 365, 500, 1000)
  {
    id: 'pet_5',
    category: 'Vínculo con el Slime',
    title: 'Primer mimo',
    desc: 'Dale su mimo diario al Slime 5 días',
    target: 5,
    metric: 'dailyPetCount',
  },
  {
    id: 'pet_15',
    category: 'Vínculo con el Slime',
    title: 'Amistad constante',
    desc: 'Dale su mimo diario al Slime 15 días',
    target: 15,
    metric: 'dailyPetCount',
  },
  {
    id: 'pet_30',
    category: 'Vínculo con el Slime',
    title: 'Un mes juntos',
    desc: 'Dale su mimo diario al Slime 30 días',
    target: 30,
    metric: 'dailyPetCount',
    accessoryId: 'cat_ears',
  },
  {
    id: 'pet_90',
    category: 'Vínculo con el Slime',
    title: 'Compañera inseparable',
    desc: 'Dale su mimo diario al Slime 90 días',
    target: 90,
    metric: 'dailyPetCount',
  },
  {
    id: 'pet_150',
    category: 'Vínculo con el Slime',
    title: 'Cuidadora experta',
    desc: 'Dale su mimo diario al Slime 150 días',
    target: 150,
    metric: 'dailyPetCount',
  },
  {
    id: 'pet_365',
    category: 'Vínculo con el Slime',
    title: 'Un año en la cabaña',
    desc: 'Dale su mimo diario al Slime 365 días',
    target: 365,
    metric: 'dailyPetCount',
  },
  {
    id: 'pet_500',
    category: 'Vínculo con el Slime',
    title: 'Corazón de gelatina',
    desc: 'Dale su mimo diario al Slime 500 días',
    target: 500,
    metric: 'dailyPetCount',
  },
  {
    id: 'pet_1000',
    category: 'Vínculo con el Slime',
    title: 'Deidad del Slime',
    desc: 'Dale su mimo diario al Slime 1.000 días',
    target: 1000,
    metric: 'dailyPetCount',
  },
];

export function evaluateAchievements(metrics = {}) {
  return ACHIEVEMENT_DEFS.map((def) => {
    const rawValue = Number(metrics[def.metric]) || 0;
    const current = Math.min(def.target, Math.max(0, rawValue));
    const unlocked = rawValue >= def.target;
    const pct = Math.min(100, Math.round((current / def.target) * 100));
    const accessoryLabel = def.accessoryId
      ? SLIME_ACCESSORIES[def.accessoryId]?.label || 'Accesorio'
      : '';

    return {
      ...def,
      current,
      unlocked,
      pct,
      rewardLabel: def.accessoryId
        ? `${accessoryLabel} (Inventario)`
        : '+30 monedas Slime',
    };
  });
}

export function calculateEarnedCoins({
  totalItems = 0,
  totalCompleted = 0,
  reviewsCount = 0,
  unlockedAchievementsCount = 0,
  dailyPetCount = 0,
} = {}) {
  return (
    totalItems * 5 +
    totalCompleted * 15 +
    reviewsCount * 10 +
    unlockedAchievementsCount * 30 +
    dailyPetCount * 10
  );
}

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSlimeTaps() {
  try {
    return Number(localStorage.getItem(TAPS_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function incrementSlimeTaps() {
  const next = getSlimeTaps() + 1;
  try {
    localStorage.setItem(TAPS_KEY, String(next));
  } catch {
    // Ignoramos si el almacenamiento está bloqueado
  }
  return next;
}

export function getStoredAccessory(scopeId = 'default') {
  try {
    return localStorage.getItem(`marivamood_slime_acc_${scopeId}`) || 'none';
  } catch {
    return 'none';
  }
}

export function setStoredAccessory(scopeId = 'default', accessoryId = 'none') {
  try {
    localStorage.setItem(`marivamood_slime_acc_${scopeId}`, accessoryId || 'none');
  } catch {
    // Ignoramos
  }
}

export function getStoredOwnedAccessories(userId = 'default') {
  try {
    const raw = localStorage.getItem(`marivamood_owned_acc_${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setStoredOwnedAccessories(userId = 'default', list = []) {
  try {
    localStorage.setItem(`marivamood_owned_acc_${userId}`, JSON.stringify(list));
  } catch {
    // Ignoramos
  }
}

export function getStoredSpentCoins(userId = 'default') {
  try {
    return Number(localStorage.getItem(`marivamood_spent_coins_${userId}`)) || 0;
  } catch {
    return 0;
  }
}

export function setStoredSpentCoins(userId = 'default', amount = 0) {
  try {
    localStorage.setItem(`marivamood_spent_coins_${userId}`, String(Math.max(0, amount)));
  } catch {
    // Ignoramos
  }
}

export function getStoredDailyPetDays(userId = 'default') {
  try {
    const raw = localStorage.getItem(`marivamood_daily_pet_${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setStoredDailyPetDays(userId = 'default', days = []) {
  try {
    localStorage.setItem(`marivamood_daily_pet_${userId}`, JSON.stringify(days));
  } catch {
    // Ignoramos
  }
}