# APCars · Plataforma Web de Importación Premium y Área de Cliente

Plataforma web responsive (estética oscura original de Figma) con funciones Serverless en ESM nativo lista para despliegue directo en **GitHub + Vercel** (`Root Directory: ./`, `Framework Preset: Other`).

---

## 1. Estructura exacta del proyecto

```text
├── api/
│   ├── contactar.js                  # Endpoint Serverless POST (/api/contactar) con sanitización e integraciones opcionales
│   └── saludo.js                     # Endpoint Serverless GET de verificación (/api/saludo)
├── assets/
│   └── images/
│       ├── 0fda53c5030e322a277e0178071dbb1d42a57e46.png  # Icono oficial PDF de documentación legal
│       ├── 3316f0415e0f65b4bbacf294e69b277e904431a0.jpg  # Fotografía Hero editorial / Revisión in situ
│       ├── 7b6172afa7b326a412ffc1262fe520ae51577d05.jpg  # Interior de alta gama (Búsqueda a la carta)
│       ├── a3a248ef1ca95030a6b6892ab3ed7fd4440060cc.jpg  # Stock: BMW 320d Touring M Sport
│       ├── b157fa3bc3410449bd63a774fe3a7dc60dba919a.jpg  # Stock: Volkswagen Golf 7 1.5 TSI EVO
│       ├── bb0eebe01b19c2b7674396c3949e4653c12fc3b5.jpg  # Stock: MINI Cooper Steptronic
│       └── ec2d53fc03281f102b5888dd5b34e9ce56d24b49.jpg  # Vehículo en tránsito del cliente (Mercedes-Benz C 200)
├── index.html                        # Portada principal (Hero, 01 Stock, Revisión in situ, 02 Calculadora, 03 Búsqueda, 04 Área Privada GPS)
├── busqueda-a-la-carta.html          # Formulario específico de Búsqueda a la Carta conectado a POST /api/contactar
├── formulario.html                   # Formulario general de compra/asesoramiento conectado a POST /api/contactar
├── inicio-de-sesion.html             # Acceso al Área Privada Cliente (POST + sessionStorage)
├── documentacion-del-vehiculo.html   # Expediente legal con descarga individual y paquete completo en PDF
├── confirmacion.html                 # Confirmación de solicitud enviada con éxito
├── confirmacion-2.html               # Confirmación de descarga documental exitosa
├── styles.css                        # Hoja de estilos compartida 100 % responsive (CSS Grid / Flexbox)
├── package.json                      # Configuración ESM nativa ("type": "module", Node >= 18)
└── README.md                         # Documentación técnica y guía de despliegue
```

---

## 2. Endpoints Serverless (`/api`)

Ambos endpoints están escritos en **JavaScript ESM nativo** (`"type": "module"`), sin dependencias externas obligatorias y con mensajes 100 % en castellano.

### `GET /api/saludo`
Verifica la disponibilidad de las funciones serverless en Vercel.
- **Parámetro opcional:** `?nombre=Carlos` (también admite `?nom=Carlos`).
- **Respuesta `200 OK`:**
  ```json
  {
    "ok": true,
    "exit": true,
    "mensaje": "API de APCars operativa correctamente.",
    "estado": "activo",
    "fecha": "2026-12-10T19:00:00.000Z"
  }
  ```

### `POST /api/contactar`
Recibe, valida y sanitiza las solicitudes enviadas desde `formulario.html` y `busqueda-a-la-carta.html`.
- **Campos sanitizados:** `nom` (obligatorio, mín. 2 caracteres), `email` (obligatorio, formato válido), `telefon`, `model`, `pressupost`, `imprescindibles` y `missatge`.
- **Respuesta `200 OK`:**
  ```json
  {
    "ok": true,
    "exit": true,
    "mensaje": "Solicitud enviada correctamente. Nos pondremos en contacto contigo lo antes posible."
  }
  ```
- **Respuestas de error (`400`, `405`, `502`):** devuelven `{ "ok": false, "exit": false, "error": "Descripción clara en castellano" }` para mostrarse directamente en la interfaz.

---

## 3. Variables de entorno opcionales en Vercel

El proyecto funciona **sin configuración adicional** nada más desplegarse (registrando las solicitudes en los logs de Vercel Functions). Si deseas activar notificaciones por correo o persistencia SQL, configura en **Vercel → Settings → Environment Variables**:

| Variable | Uso | Descripción |
| :--- | :--- | :--- |
| `RESEND_API_KEY` | Opcional | Clave de API de [Resend](https://resend.com) para enviar cada lead por correo mediante `fetch` nativo. |
| `RESEND_FROM_EMAIL` | Opcional | Remitente verificado en Resend (por defecto: `APCars Web <onboarding@resend.dev>`). |
| `RESEND_TO_EMAIL` | Opcional | Correo receptor de las solicitudes (por defecto: `hola@apcars.es`). |
| `DATABASE_URL` | Opcional | Cadena de conexión PostgreSQL (p. ej. Neon Serverless o Vercel Postgres) para insertar leads en `solicitudes_contacto`. |

Esquema SQL recomendado si activas `DATABASE_URL`:

```sql
CREATE TABLE IF NOT EXISTS solicitudes_contacto (
  id SERIAL PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telefon VARCHAR(30),
  model VARCHAR(120),
  pressupost VARCHAR(60),
  imprescindibles TEXT,
  missatge TEXT,
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 4. Despliegue paso a paso en GitHub + Vercel

### Paso A · Subir a GitHub
Descomprime `apcars-web-final.zip` y ejecuta los siguientes comandos desde la raíz del proyecto (donde se encuentran `index.html` y `package.json`):

```bash
git init
git add .
git commit -m "chore: versión final APCars responsive + API Vercel"
git branch -M main
git remote add origin https://github.com/<tu-usuario>/<tu-repositorio>.git
git push -u origin main
```

### Paso B · Importar en Vercel
1. Entra en [vercel.com/new](https://vercel.com/new) e importa tu repositorio de GitHub.
2. Configura los parámetros del proyecto exactamente así:
   - **Framework Preset:** `Other`
   - **Root Directory:** `./`
   - **Build Command:** *(dejar vacío / por defecto)*
   - **Output Directory:** *(dejar vacío / por defecto)*
3. Pulsa **Deploy**. Vercel servirá todas las vistas estáticas desde la raíz y activará automáticamente `/api/saludo` y `/api/contactar`.

### Paso C · Desarrollo local (opcional)
```bash
npx vercel dev
```
