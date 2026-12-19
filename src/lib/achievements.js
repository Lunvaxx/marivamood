const SLIME_TAPS_KEY = 'marivamood_slime_taps_v1';
const ACCESSORY_KEY_PREFIX = 'marivamood_slime_acc_';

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

export const SLIME_ACCESSORIES = {
  bow: { id: 'bow', label: 'Lazo clásico del Slime' },
  sprout: { id: 'sprout', label: 'Brote mágico' },
  glasses: { id: 'glasses', label: 'Gafas de lectura' },
  '3d_glasses': { id: '3d_glasses', label: 'Gafas de cine 3D' },
  headphones: { id: 'headphones', label: 'Auriculares cozy' },
  beret: { id: 'beret', label: 'Boina de exploradora' },
  sleep_cap: { id: 'sleep_cap', label: 'Gorro de dormir con luna' },
  cat_ears: { id: 'cat_ears', label: 'Orejas de gatito' },
  halo: { id: 'halo', label: 'Halo estelar' },
  crown: { id: 'crown', label: 'Corona dorada del Slime' },
  celestial_crown: { id: 'celestial_crown', label: 'Corona celestial animada' },
};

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
  // 1. Colección y sala (5)
  {
    id: 'col_1',
    category: 'collection',
    title: 'El comienzo',
    desc: 'Guarda tu primera ficha en la sala',
    target: 1,
    metric: 'totalItems',
    reward: 'Lazo clásico del Slime',
    accessoryId: 'bow',
  },
  {
    id: 'col_15',
    category: 'collection',
    title: 'Estantería en marcha',
    desc: '15 fichas guardadas en la sala',
    target: 15,
    metric: 'totalItems',
    reward: 'Marcapáginas brillante',
  },
  {
    id: 'col_50',
    category: 'collection',
    title: 'Curadora de sala',
    desc: '50 fichas guardadas en la sala',
    target: 50,
    metric: 'totalItems',
    reward: 'Gafas de lectura',
    accessoryId: 'glasses',
  },
  {
    id: 'col_120',
    category: 'collection',
    title: 'Archivo viviente',
    desc: '120 fichas guardadas en la sala',
    target: 120,
    metric: 'totalItems',
    reward: 'Diadema estelar',
  },
  {
    id: 'col_250',
    category: 'collection',
    title: 'Enciclopedia de la cabaña',
    desc: '250 fichas guardadas en la sala',
    target: 250,
    metric: 'totalItems',
    reward: 'Aura archivista',
  },

  // 2. Completadas totales (5)
  {
    id: 'done_1',
    category: 'completed',
    title: 'Primera huella',
    desc: 'Completa tu primera ficha',
    target: 1,
    metric: 'totalCompleted',
    reward: 'Brote mágico',
    accessoryId: 'sprout',
  },
  {
    id: 'done_10',
    category: 'completed',
    title: 'Calentando motores',
    desc: '10 fichas completadas',
    target: 10,
    metric: 'totalCompleted',
    reward: 'Bufanda cálida',
  },
  {
    id: 'done_50',
    category: 'completed',
    title: 'Experta',
    desc: '50 fichas completadas',
    target: 50,
    metric: 'totalCompleted',
    reward: 'Medalla de plata líquida',
  },
  {
    id: 'done_100',
    category: 'completed',
    title: 'Centenaria',
    desc: '100 fichas completadas',
    target: 100,
    metric: 'totalCompleted',
    reward: 'Corona dorada del Slime',
    accessoryId: 'crown',
  },
  {
    id: 'done_250',
    category: 'completed',
    title: 'Leyenda',
    desc: '250 fichas completadas',
    target: 250,
    metric: 'totalCompleted',
    reward: 'Corona celestial animada',
    accessoryId: 'celestial_crown',
  },

  // 3. Maratón de cine (5)
  {
    id: 'mov_1',
    category: 'movies',
    title: 'Primera sesión',
    desc: 'Completa 1 película',
    target: 1,
    metric: 'moviesDone',
    reward: 'Entrada de cine retro',
  },
  {
    id: 'mov_10',
    category: 'movies',
    title: 'Cinéfila de sofá',
    desc: '10 películas completadas',
    target: 10,
    metric: 'moviesDone',
    reward: 'Gafas de cine 3D',
    accessoryId: '3d_glasses',
  },
  {
    id: 'mov_30',
    category: 'movies',
    title: 'Cartelera completa',
    desc: '30 películas completadas',
    target: 30,
    metric: 'moviesDone',
    reward: 'Cubo de palomitas',
  },
  {
    id: 'mov_75',
    category: 'movies',
    title: 'Directora de sala',
    desc: '75 películas completadas',
    target: 75,
    metric: 'moviesDone',
    reward: 'Claqueta de directora',
  },
  {
    id: 'mov_150',
    category: 'movies',
    title: 'Séptimo arte eterno',
    desc: '150 películas completadas',
    target: 150,
    metric: 'moviesDone',
    reward: 'Estrella del paseo',
  },

  // 4. Series y anime (5)
  {
    id: 'ser_1',
    category: 'series',
    title: 'Piloto superado',
    desc: 'Completa 1 serie o anime',
    target: 1,
    metric: 'seriesDone',
    reward: 'Mando a distancia mini',
  },
  {
    id: 'ser_5',
    category: 'series',
    title: 'Un capítulo más',
    desc: '5 series completadas',
    target: 5,
    metric: 'seriesDone',
    reward: 'Auriculares cozy',
    accessoryId: 'headphones',
  },
  {
    id: 'ser_15',
    category: 'series',
    title: 'Maratonista nocturna',
    desc: '15 series completadas',
    target: 15,
    metric: 'seriesDone',
    reward: 'Gorro de dormir con luna',
    accessoryId: 'sleep_cap',
  },
  {
    id: 'ser_35',
    category: 'series',
    title: 'Maestra de temporadas',
    desc: '35 series completadas',
    target: 35,
    metric: 'seriesDone',
    reward: 'Manta estrellada',
  },
  {
    id: 'ser_80',
    category: 'series',
    title: 'Cronista de sagas',
    desc: '80 series completadas',
    target: 80,
    metric: 'seriesDone',
    reward: 'Halo de maratón infinito',
  },

  // 5. Planes y experiencias (5)
  {
    id: 'plan_1',
    category: 'plans',
    title: 'Primer plan juntas',
    desc: 'Completa 1 plan o actividad',
    target: 1,
    metric: 'plansDone',
    reward: 'Brújula de bolsillo',
  },
  {
    id: 'plan_10',
    category: 'plans',
    title: 'Cómplices de finde',
    desc: '10 planes completados',
    target: 10,
    metric: 'plansDone',
    reward: 'Boina de exploradora',
    accessoryId: 'beret',
  },
  {
    id: 'plan_25',
    category: 'plans',
    title: 'Exploradora urbana',
    desc: '25 planes completados',
    target: 25,
    metric: 'plansDone',
    reward: 'Cámara instantánea',
  },
  {
    id: 'plan_60',
    category: 'plans',
    title: 'Coleccionista de recuerdos',
    desc: '60 planes completados',
    target: 60,
    metric: 'plansDone',
    reward: 'Mochila de escapada',
  },
  {
    id: 'plan_120',
    category: 'plans',
    title: 'Alma aventurera',
    desc: '120 planes completados',
    target: 120,
    metric: 'plansDone',
    reward: 'Alas de travesía',
  },

  // 6. Tiempo compartido en horas (5)
  {
    id: 'hrs_2',
    category: 'hours',
    title: 'Primeras horas',
    desc: 'Acumula 2 horas completadas',
    target: 2,
    metric: 'totalHours',
    reward: 'Reloj de arena suave',
  },
  {
    id: 'hrs_20',
    category: 'hours',
    title: 'Tarde entera',
    desc: '20 horas completadas',
    target: 20,
    metric: 'totalHours',
    reward: 'Taza humeante de cacao',
  },
  {
    id: 'hrs_100',
    category: 'hours',
    title: 'Cien horas juntas',
    desc: '100 horas completadas',
    target: 100,
    metric: 'totalHours',
    reward: 'Farolillo de fogata',
  },
  {
    id: 'hrs_250',
    category: 'hours',
    title: 'Medio millar',
    desc: '250 horas completadas',
    target: 250,
    metric: 'totalHours',
    reward: 'Reloj astronómico',
  },
  {
    id: 'hrs_500',
    category: 'hours',
    title: 'Milenio compartido',
    desc: '500 horas completadas',
    target: 500,
    metric: 'totalHours',
    reward: 'Constelación personal',
  },

  // 7. Reseñas verificadas (5)
  {
    id: 'rev_1',
    category: 'reviews',
    title: 'Primera crítica',
    desc: 'Escribe 1 reseña verificada (mín. 10 palabras)',
    target: 1,
    metric: 'reviewsCount',
    reward: 'Pluma de crítica',
  },
  {
    id: 'rev_5',
    category: 'reviews',
    title: 'Voz de la sala',
    desc: 'Escribe 5 reseñas verificadas',
    target: 5,
    metric: 'reviewsCount',
    reward: 'Halo estelar',
    accessoryId: 'halo',
  },
  {
    id: 'rev_15',
    category: 'reviews',
    title: 'Analista detallada',
    desc: 'Escribe 15 reseñas verificadas',
    target: 15,
    metric: 'reviewsCount',
    reward: 'Monóculo de cine',
  },
  {
    id: 'rev_40',
    category: 'reviews',
    title: 'Cronista oficial',
    desc: 'Escribe 40 reseñas verificadas',
    target: 40,
    metric: 'reviewsCount',
    reward: 'Tintero de cristal',
  },
  {
    id: 'rev_100',
    category: 'reviews',
    title: 'Pluma legendaria',
    desc: 'Escribe 100 reseñas verificadas',
    target: 100,
    metric: 'reviewsCount',
    reward: 'Laurel de crítica',
  },

  // 8. Vínculo con el Slime (5)
  {
    id: 'slime_5',
    category: 'slime',
    title: 'Primer mimo',
    desc: 'Acaricia al Slime 5 veces',
    target: 5,
    metric: 'slimeTaps',
    reward: 'Rubor rosado extra',
  },
  {
    id: 'slime_50',
    category: 'slime',
    title: 'Compañera inseparable',
    desc: '50 caricias al Slime',
    target: 50,
    metric: 'slimeTaps',
    reward: 'Corazón flotante',
  },
  {
    id: 'slime_200',
    category: 'slime',
    title: 'Cuidadora experta',
    desc: '200 caricias al Slime',
    target: 200,
    metric: 'slimeTaps',
    reward: 'Orejas de gatito',
    accessoryId: 'cat_ears',
  },
  {
    id: 'slime_500',
    category: 'slime',
    title: 'Corazón de gelatina',
    desc: '500 caricias al Slime',
    target: 500,
    metric: 'slimeTaps',
    reward: 'Brillo iridiscente',
  },
  {
    id: 'slime_1000',
    category: 'slime',
    title: 'Deidad del Slime',
    desc: '1.000 caricias al Slime',
    target: 1000,
    metric: 'slimeTaps',
    reward: 'Corona real de gelatina',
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