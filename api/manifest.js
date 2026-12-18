const PALETTES = {
  lavender: { name: 'Lavanda', bg: '#151326', theme: '#151326' },
  peach: { name: 'Melocotón', bg: '#21161A', theme: '#21161A' },
  mint: { name: 'Menta', bg: '#13201E', theme: '#13201E' },
  sky: { name: 'Cielo', bg: '#131D29', theme: '#131D29' },
  lemon: { name: 'Limón', bg: '#201F14', theme: '#201F14' },
  coral: { name: 'Coral', bg: '#24161A', theme: '#24161A' },
  rose: { name: 'Rosa Nube', bg: '#231622', theme: '#231622' },
  galaxy: { name: 'Galaxia', bg: '#111022', theme: '#111022' },
};

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const requested = String(req.query.color || 'lavender').toLowerCase().trim();
  const safeColor = Object.prototype.hasOwnProperty.call(PALETTES, requested)
    ? requested
    : 'lavender';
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