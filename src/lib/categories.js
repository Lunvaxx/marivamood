export const FREE_CATEGORY_SET = new Set(['movie', 'series', 'plan']);

export const CATEGORIES = [
  { id: 'movie', label: 'Película', free: true },
  { id: 'series', label: 'Serie', free: true },
  { id: 'plan', label: 'Plan', free: true },
  { id: 'videogame', label: 'Videojuego', free: false },
  { id: 'boardgame', label: 'Juego de mesa', free: false },
  { id: 'travel', label: 'Viaje', free: false },
  { id: 'food', label: 'Comida', free: false },
  { id: 'book', label: 'Libro', free: false },
  { id: 'music', label: 'Música', free: false },
  { id: 'challenge', label: 'Reto', free: false },
  { id: 'wishlist', label: 'Lista de deseos', free: false },
];

export const CATEGORY_LABELS = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category.label])
);

export function getCategoryLabel(categoryId) {
  return CATEGORY_LABELS[categoryId] || categoryId || 'Sin categoría';
}

export const STATUS_OPTIONS = [
  { id: 'pending', label: 'Pendiente' },
  { id: 'in_progress', label: 'En curso' },
  { id: 'completed', label: 'Completada' },
];

export const STATUS_LABELS = Object.fromEntries(
  STATUS_OPTIONS.map((status) => [status.id, status.label])
);

export function getStatusLabel(statusId) {
  return STATUS_LABELS[statusId] || 'Pendiente';
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSafeHref(url) {
  if (!isSafeHttpUrl(url)) return null;
  return new URL(url.trim()).href;
}