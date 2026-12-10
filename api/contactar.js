const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO_REGEX = /^[\d+\s().-]{6,25}$/;

function parsearCuerpo(body) {
  if (!body) return {};
  if (typeof body === 'object' && !Buffer.isBuffer(body)) return body;

  const texto = (Buffer.isBuffer(body) ? body.toString('utf8') : String(body)).trim();
  if (!texto) return {};

  if (texto.startsWith('{')) {
    try {
      return JSON.parse(texto);
    } catch {
      return null;
    }
  }

  return Object.fromEntries(new URLSearchParams(texto));
}

function sanitizarCampo(valor, maxLongitud = 500, permitirSaltos = false) {
  if (valor === null || valor === undefined) return '';
  const textoBase = Array.isArray(valor) ? valor.join(', ') : String(valor);

  let limpio = textoBase
    .replace(/\0/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '');

  if (permitirSaltos) {
    limpio = limpio
      .replace(/\r\n/g, '\n')
      .replace(/[^\S\n]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n');
  } else {
    limpio = limpio.replace(/\s+/g, ' ');
  }

  return limpio.trim().slice(0, maxLongitud);
}

async function enviarCorreoResend(datos) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { configurado: false, enviado: false };
  }

  const remitente = process.env.RESEND_FROM_EMAIL || 'APCars Web <onboarding@resend.dev>';
  const destinatario = process.env.RESEND_TO_EMAIL || 'hola@apcars.es';
  const asunto = datos.model
    ? `Nueva solicitud de vehículo: ${datos.model} - ${datos.nom}`
    : `Nuevo mensaje de contacto web - ${datos.nom}`;

  const lineasTexto = [
    'Nueva solicitud recibida desde la web de APCars:',
    '',
    `Nombre: ${datos.nom}`,
    `Correo electrónico: ${datos.email}`,
    `Teléfono: ${datos.telefon || 'No especificado'}`,
    `Modelo o referencia: ${datos.model || 'No especificado'}`,
    `Presupuesto máximo: ${datos.pressupost || 'No especificado'}`,
    `Imprescindibles: ${datos.imprescindibles || 'No especificados'}`,
    '',
    'Mensaje:',
    datos.missatge || 'Sin mensaje adicional.'
  ];

  const respuesta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: remitente,
      to: [destinatario],
      reply_to: datos.email,
      subject: asunto,
      text: lineasTexto.join('\n')
    })
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    throw new Error(`Error en Resend (${respuesta.status}): ${detalle}`);
  }

  return { configurado: true, enviado: true };
}

async function guardarEnBaseDeDatos(datos) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return { configurado: false, guardado: false };
  }

  const consultaSql = `
    INSERT INTO solicitudes_contacto
      (nom, email, telefon, model, pressupost, imprescindibles, missatge, fecha_creacion)
    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
  `;
  const parametros = [
    datos.nom,
    datos.email,
    datos.telefon,
    datos.model,
    datos.pressupost,
    datos.imprescindibles,
    datos.missatge
  ];

  const driver = process.env.DB_DRIVER || '@neondatabase/serverless';
  const moduloDb = await import(driver);

  if (typeof moduloDb.neon === 'function') {
    const sql = moduloDb.neon(databaseUrl);
    await sql(consultaSql, parametros);
    return { configurado: true, guardado: true };
  }

  const Pool = moduloDb.Pool || moduloDb.default?.Pool;
  if (Pool) {
    const pool = new Pool({ connectionString: databaseUrl });
    try {
      await pool.query(consultaSql, parametros);
    } finally {
      await pool.end();
    }
    return { configurado: true, guardado: true };
  }

  throw new Error('Controlador de base de datos no compatible.');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({
      ok: false,
      exit: false,
      error: 'Método no permitido. Utiliza una petición POST.'
    });
  }

  const cuerpo = parsearCuerpo(req.body);
  if (cuerpo === null) {
    return res.status(400).json({
      ok: false,
      exit: false,
      error: 'El formato JSON enviado no es válido.'
    });
  }

  const datos = {
    nom: sanitizarCampo(cuerpo.nom ?? cuerpo.nombre, 100),
    email: sanitizarCampo(cuerpo.email ?? cuerpo.correo, 150).toLowerCase(),
    telefon: sanitizarCampo(cuerpo.telefon ?? cuerpo.telefono, 30),
    model: sanitizarCampo(cuerpo.model ?? cuerpo.modelo, 120),
    pressupost: sanitizarCampo(cuerpo.pressupost ?? cuerpo.presupuesto, 60),
    imprescindibles: sanitizarCampo(cuerpo.imprescindibles, 600, true),
    missatge: sanitizarCampo(cuerpo.missatge ?? cuerpo.mensaje, 2000, true)
  };

  if (!datos.nom || datos.nom.length < 2) {
    return res.status(400).json({
      ok: false,
      exit: false,
      error: 'El nombre es obligatorio y debe tener al menos 2 caracteres.'
    });
  }

  if (!datos.email || !EMAIL_REGEX.test(datos.email)) {
    return res.status(400).json({
      ok: false,
      exit: false,
      error: 'Introduce una dirección de correo electrónico válida.'
    });
  }

  if (datos.telefon && !TELEFONO_REGEX.test(datos.telefon)) {
    return res.status(400).json({
      ok: false,
      exit: false,
      error: 'El formato del teléfono introducido no es válido.'
    });
  }

  if (!datos.missatge && !datos.model && !datos.pressupost && !datos.imprescindibles) {
    return res.status(400).json({
      ok: false,
      exit: false,
      error: 'Debes incluir un mensaje o los detalles del vehículo que buscas.'
    });
  }

  const resultados = { correo: false, baseDatos: false };

  if (process.env.DATABASE_URL) {
    try {
      const dbRes = await guardarEnBaseDeDatos(datos);
      resultados.baseDatos = dbRes.guardado;
    } catch (error) {
      console.error('[APCars] Error en DATABASE_URL:', error.message);
    }
  }

  if (process.env.RESEND_API_KEY) {
    try {
      const mailRes = await enviarCorreoResend(datos);
      resultados.correo = mailRes.enviado;
    } catch (error) {
      console.error('[APCars] Error en RESEND_API_KEY:', error.message);
    }
  }

  const hayIntegracionActiva = Boolean(process.env.RESEND_API_KEY || process.env.DATABASE_URL);
  const algunaExitosa = resultados.correo || resultados.baseDatos;

  if (hayIntegracionActiva && !algunaExitosa) {
    return res.status(502).json({
      ok: false,
      exit: false,
      error: 'No se pudo procesar tu solicitud en este momento. Inténtalo de nuevo más tarde.'
    });
  }

  if (!hayIntegracionActiva) {
    console.info('[APCars] Solicitud recibida correctamente:', {
      nom: datos.nom,
      email: datos.email,
      telefon: datos.telefon,
      model: datos.model,
      pressupost: datos.pressupost,
      imprescindibles: datos.imprescindibles
    });
  }

  return res.status(200).json({
    ok: true,
    exit: true,
    mensaje: 'Solicitud enviada correctamente. Nos pondremos en contacto contigo lo antes posible.'
  });
}
