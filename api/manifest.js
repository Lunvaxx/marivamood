const BG_COLORS = {
  forest: '#163026',
  cosmic: '#271745',
  midnight: '#132442',
  sunset: '#451a2b',
  aurora: '#13383a',
  obsidian: '#18181e',
  cream: '#f7efe3',
};

const BG_BOTTOMS = {
  forest: '#091410',
  cosmic: '#0f081f',
  midnight: '#081021',
  sunset: '#1c0b14',
  aurora: '#1c1638',
  obsidian: '#09090d',
  cream: '#e4d5be',
};

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const color = String(req.query.color || 'mint').toLowerCase().trim();
  const style = String(req.query.style || 'glossy').toLowerCase().trim();
  const bg = Object.prototype.hasOwnProperty.call(BG_COLORS, req.query.bg)
    ? String(req.query.bg).toLowerCase().trim()
    : 'forest';
  const effect = String(req.query.effect || 'stars').toLowerCase().trim();
  const acc = String(req.query.acc || 'sprout').toLowerCase().trim();
  const exp = String(req.query.exp || 'happy').toLowerCase().trim();

  const iconParams = new URLSearchParams({
    color,
    style,
    bg,
    effect,
    acc,
    exp,
    v: '2',
  }).toString();

  const manifest = {
    name: 'Mariva Mood',
    short_name: 'Mariva Mood',
    description: 'Tu refugio para decidir juntos qué ver, jugar o hacer',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: BG_BOTTOMS[bg],
    theme_color: BG_COLORS[bg],
    icons: [
      {
        src: `/api/icon?size=192&${iconParams}`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `/api/icon?size=512&${iconParams}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `/api/icon?size=512&${iconParams}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.status(200).send(JSON.stringify(manifest, null, 2));
}