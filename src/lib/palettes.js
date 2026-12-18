export const PALETTES = [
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
    id: 'sage',
    name: 'Matcha',
    swatch: '#8BC97E',
    nightThemeColor: '#172017',
    dayThemeColor: '#E4F2E0',
    slimeMain: '#8BC97E',
    slimeLight: '#CDEFC4',
    slimeDark: '#487A3F',
    slimeBlush: '#FFA3B5',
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
    const palette = PALETTES.some((p) => p.id === savedPalette) ? savedPalette : 'mint';
    const theme = savedTheme === 'day' || savedTheme === 'night' ? savedTheme : 'night';
    return { palette, theme };
  } catch {
    return { palette: 'mint', theme: 'night' };
  }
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

  const iconHref = `/icons/icon-${palette.id}-192.png`;
  const appleIcon = document.getElementById('app-apple-icon');
  if (appleIcon) appleIcon.setAttribute('href', iconHref);
  const favicon = document.getElementById('app-favicon');
  if (favicon) favicon.setAttribute('href', iconHref);

  try {
    localStorage.setItem(STORAGE_KEYS.palette, palette.id);
    localStorage.setItem(STORAGE_KEYS.theme, mode);
  } catch {
    // Modo privado estricto: ignoramos si localStorage está bloqueado
  }
}