export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({
      ok: false,
      exit: false,
      error: 'Método no permitido. Utiliza una petición GET.'
    });
  }

  const rawNombre = req.query?.nombre ?? req.query?.nom ?? '';
  const nombre = String(rawNombre)
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 80);

  const mensaje = nombre
    ? `Hola, ${nombre}. La API de APCars está operativa correctamente.`
    : 'API de APCars operativa correctamente.';

  return res.status(200).json({
    ok: true,
    exit: true,
    mensaje,
    estado: 'activo',
    fecha: new Date().toISOString()
  });
}
