export const PALETTES = [
  {
    id: 'sage',
    name: 'Matcha',
    swatch: '#7EC472',
    nightThemeColor: '#172017',
    dayThemeColor: '#E4F2E0',
    slimeMain: '#7EC472',
    slimeLight: '#E2F8D0',
    slimeDark: '#3A7343',
    slimeBlush: '#FF9BB5',
  },
  {
    id: 'mint',
    name: 'Menta',
    swatch: '#58D6B5',
    nightThemeColor: '#13201E',
    dayThemeColor: '#DCF3EC',
    slimeMain: '#58D6B5',
    slimeLight: '#B6F7E5',
    slimeDark: '#227D69',
    slimeBlush: '#FF9EC2',
  },
  {
    id: 'peach',
    name: 'Melocotón',
    swatch: '#FF9A76',
    nightThemeColor: '#211715',
    dayThemeColor: '#FCE9DE',
    slimeMain: '#FF9A76',
    slimeLight: '#FFDBC9',
    slimeDark: '#B85436',
    slimeBlush: '#FF8EB2',
  },
  {
    id: 'lavender',
    name: 'Lavanda',
    swatch: '#B392F0',
    nightThemeColor: '#191624',
    dayThemeColor: '#ECE6FA',
    slimeMain: '#B392F0',
    slimeLight: '#E6DAFF',
    slimeDark: '#6946B0',
    slimeBlush: '#F7A3CE',
  },
  {
    id: 'sky',
    name: 'Cielo',
    swatch: '#66C2F5',
    nightThemeColor: '#131B24',
    dayThemeColor: '#DFEFFA',
    slimeMain: '#66C2F5',
    slimeLight: '#C8EDFF',
    slimeDark: '#2872AA',
    slimeBlush: '#FFA1CE',
  },
  {
    id: 'berry',
    name: 'Frambuesa',
    swatch: '#F07AA1',
    nightThemeColor: '#21141B',
    dayThemeColor: '#FBE4EC',
    slimeMain: '#F07AA1',
    slimeLight: '#FFCADE',
    slimeDark: '#A2375F',
    slimeBlush: '#FFC3D8',
  },
  {
    id: 'aqua',
    name: 'Turquesa',
    swatch: '#48D4DF',
    nightThemeColor: '#111F22',
    dayThemeColor: '#DCF5F7',
    slimeMain: '#48D4DF',
    slimeLight: '#B5F3F7',
    slimeDark: '#1D7D8A',
    slimeBlush: '#FF9EC8',
  },
  {
    id: 'honey',
    name: 'Miel',
    swatch: '#F5CB64',
    nightThemeColor: '#211C12',
    dayThemeColor: '#FCF2D9',
    slimeMain: '#F5CB64',
    slimeLight: '#FDE8B0',
    slimeDark: '#B38524',
    slimeBlush: '#FF9EAA',
  },
  {
    id: 'coral',
    name: 'Coral',
    swatch: '#FF7D75',
    nightThemeColor: '#221515',
    dayThemeColor: '#FDE6E4',
    slimeMain: '#FF7D75',
    slimeLight: '#FFC6C2',
    slimeDark: '#B8433E',
    slimeBlush: '#FFB0C4',
  },
  {
    id: 'cherry',
    name: 'Cereza',
    swatch: '#E65C7A',
    nightThemeColor: '#211216',
    dayThemeColor: '#FBE3E9',
    slimeMain: '#E65C7A',
    slimeLight: '#FFB5C6',
    slimeDark: '#9B2B47',
    slimeBlush: '#FFC2D1',
  },
  {
    id: 'indigo',
    name: 'Índigo',
    swatch: '#7E97F7',
    nightThemeColor: '#131624',
    dayThemeColor: '#E4EAFC',
    slimeMain: '#7E97F7',
    slimeLight: '#C9D5FF',
    slimeDark: '#3D54AD',
    slimeBlush: '#F7A3CC',
  },
  {
    id: 'pearl',
    name: 'Perla',
    swatch: '#BCC8D8',
    nightThemeColor: '#181B20',
    dayThemeColor: '#ECF0F5',
    slimeMain: '#BCC8D8',
    slimeLight: '#EDF2F7',
    slimeDark: '#6D7A8E',
    slimeBlush: '#F5A6BE',
  },
];

const STORAGE_KEYS = {
  palette: 'mariva_mood_palette',
  theme: 'mariva_mood_theme',
};

export function getPaletteById(id) {
  return PALETTES.find((p) => p.id === id) || PALETTES[0];
}

export function getInitialPreferences() {
  try {
    const savedPalette = localStorage.getItem(STORAGE_KEYS.palette);
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    const palette = PALETTES.some((p) => p.id === savedPalette) ? savedPalette : 'sage';
    const theme = savedTheme === 'day' || savedTheme === 'night' ? savedTheme : 'night';
    return { palette, theme };
  } catch {
    return { palette: 'sage', theme: 'night' };
  }
}

function buildSlimeFaviconDataUrl(palette) {
  const light = palette.slimeLight || '#E2F8D0';
  const main = palette.slimeMain || '#7EC472';
  const dark = palette.slimeDark || '#3A7343';
  const blush = palette.slimeBlush || '#FF9BB5';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
    <defs>
      <radialGradient id="g" cx="35%" cy="26%" r="74%">
        <stop offset="0%" stop-color="${light}"/>
        <stop offset="40%" stop-color="${main}"/>
        <stop offset="100%" stop-color="${dark}"/>
      </radialGradient>
    </defs>
    <path d="M32 16 C47 16, 59 27, 59 42 C59 52, 49 56, 32 56 C15 56, 5 52, 5 42 C5 27, 17 16, 32 16 Z" fill="url(#g)"/>
    <ellipse cx="21" cy="25" rx="6.2" ry="3.1" transform="rotate(-24 21 25)" fill="#ffffff" fill-opacity="0.72"/>
    <circle cx="14.5" cy="31.5" r="1.7" fill="#ffffff" fill-opacity="0.55"/>
    <ellipse cx="15.5" cy="43.5" rx="4.2" ry="2.2" fill="${blush}" fill-opacity="0.78"/>
    <ellipse cx="48.5" cy="43.5" rx="4.2" ry="2.2" fill="${blush}" fill-opacity="0.78"/>
    <circle cx="22.5" cy="39.5" r="3.5" fill="#172419"/>
    <circle cx="21.4" cy="38.3" r="1.25" fill="#ffffff"/>
    <circle cx="41.5" cy="39.5" r="3.5" fill="#172419"/>
    <circle cx="40.4" cy="38.3" r="1.25" fill="#ffffff"/>
    <path d="M28.5 42 Q32 45 35.5 42" fill="none" stroke="#172419" stroke-width="2.3" stroke-linecap="round"/>
  </svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function applyTheme(paletteId, themeMode) {
  const palette = getPaletteById(paletteId);
  const mode = themeMode === 'day' ? 'day' : 'night';
  const root = document.documentElement;

  root.dataset.palette = palette.id;
  root.dataset.theme = mode;

  const themeColor = mode === 'day' ? palette.dayThemeColor : palette.nightThemeColor;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', themeColor);

  const manifestLink = document.getElementById('app-manifest');
  if (manifestLink) {
    manifestLink.setAttribute('href', `/api/manifest?color=${palette.id}`);
  }

  const appleIcon = document.getElementById('app-apple-icon');
  if (appleIcon) appleIcon.setAttribute('href', `/icons/icon-${palette.id}-192.png`);

  const favicon = document.getElementById('app-favicon');
  if (favicon) {
    favicon.setAttribute('type', 'image/svg+xml');
    favicon.setAttribute('href', buildSlimeFaviconDataUrl(palette));
  }

  try {
    localStorage.setItem(STORAGE_KEYS.palette, palette.id);
    localStorage.setItem(STORAGE_KEYS.theme, mode);
  } catch {
    // Modo privado estricto: ignoramos si localStorage está bloqueado
  }
}