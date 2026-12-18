const PALETTES = {
  mint: { name: 'Menta', bg: '#13201E', theme: '#13201E' },
  peach: { name: 'Melocotón', bg: '#211715', theme: '#211715' },
  lavender: { name: 'Lavanda', bg: '#191624', theme: '#191624' },
  sky: { name: 'Cielo', bg: '#131B24', theme: '#131B24' },
  berry: { name: 'Frambuesa', bg: '#21141B', theme: '#21141B' },
  aqua: { name: 'Turquesa', bg: '#111F22', theme: '#111F22' },
  sage: { name: 'Matcha', bg: '#172017', theme: '#172017' },
  honey: { name: 'Miel', bg: '#211C12', theme: '#211C12' },
  coral: { name: 'Coral', bg: '#221515', theme: '#221515' },
  cherry: { name: 'Cereza', bg: '#211216', theme: '#211216' },
  indigo: { name: 'Índigo', bg: '#131624', theme: '#131624' },
  pearl: { name: 'Perla', bg: '#181B20', theme: '#181B20' },
};

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const requested = String(req.query.color || 'mint').toLowerCase().trim();
  const safeColor = Object.prototype.hasOwnProperty.call(PALETTES, requested)
    ? requested
    : 'mint';
  const palette = PALETTES[safeColor];

  const manifest = {
    name: 'Mariva Mood',
    short_name: 'Mariva Mood',
    description: 'Tu refugio para decidir juntos qué ver, jugar o hacer',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: palette.bg,
    theme_color: palette.theme,
    icons: [
      {
        src: `/icons/icon-${safeColor}-192.png`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `/icons/icon-${safeColor}-512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `/icons/icon-${safeColor}-512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).send(JSON.stringify(manifest, null, 2));
}