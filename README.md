<div align="center">

<img src="apps/web/public/recurivo-mark.svg" alt="Recurivo" width="84">

# Recurivo

**Gestión inteligente de suscripciones**

*Cada pago, bajo control.*

**🇨🇴 Español** · [🇬🇧 English](README.en.md)

[Aplicación beta](https://recurivo.vercel.app) · [Documentación legal](https://recurivo.vercel.app/legal.html) · [Roadmap](docs/ROADMAP.md) · [Seguridad](SECURITY.md)

**Mi Engineering Lab — desarrollado por [Sara Camacho](https://github.com/SaraCA77)**

</div>

## Qué es Recurivo

Recurivo centraliza las suscripciones y los pagos recurrentes para saber qué pagas, cuándo, en qué moneda y cuánto corresponde realmente a tu presupuesto. Es un proyecto de portafolio en beta, en español e inglés, con temas claro/oscuro y diseño adaptable a dispositivos móviles.

### Funcionalidades disponibles

- Registro e inicio de sesión con correo y contraseña o Google; perfil, cambio de contraseña y eliminación de cuenta.
- Recuperación de contraseña por código temporal y correo de bienvenida a nuevas cuentas vía Brevo.
- Suscripciones manuales: nombre, plan, categoría, proveedor, valor, moneda, frecuencia, próxima renovación y estado.
- Métodos de pago con etiqueta, tipo, billetera virtual y últimos cuatro dígitos opcionales; nunca se solicitan tarjetas completas, CVV ni vencimiento.
- Resumen por moneda, calendario, historial de cobros, alertas en la aplicación y paginación en el dashboard.
- Suscripciones compartidas: titular o participante, número de personas, aporte individual y costo real estimado.
- Importación opcional desde Gmail, búsqueda de recibos y facturas, reconocimiento de proveedores y sugerencias editables.
- Importación desde imagen o cámara mediante OCR en el navegador; fecha y moneda inferidas se verifican antes de guardar.
- Recurivo Insights: recomendaciones por reglas, comparación de importes facturados/confirmados, revisiones mensuales de uso, simulador de ahorro, ahorro real registrado por el usuario y aportes compartidos por fecha de cobro. Monedas separadas; no se verifican transferencias ni se cancela ningún servicio automáticamente.
- Aportes compartidos: selecciona una suscripción con búsqueda y un ciclo de cobro. Las confirmaciones son independientes por ciclo; puedes desmarcar y guardar un aporte o eliminar únicamente un periodo equivocado. El historial y los participantes se paginan.
- Historial de cobros: genera previsiones desde la fecha configurada (hasta 90 días futuros y 12 meses vencidos); permite editar importe, fecha y estado. No se consideran pagos reales hasta que se facturen o confirmen. La pestaña Cambios de precio de Insights compara solo registros facturados/confirmados. Los aportes se gestionan desde cada suscripción compartida.
- Demo sin cuenta con datos ficticios; los cambios no se guardan de forma persistente.

No tenemos conexión bancaria, no efectuamos pagos ni cancelamos suscripciones externas. Los importes y alertas son estimaciones; registrar una factura no significa que un banco haya confirmado el pago.

## Arquitectura

```mermaid
flowchart LR
    U[Usuario web / móvil] --> W[React + Vite · Vercel]
    W --> A[NestJS REST API · Railway]
    A --> P[(PostgreSQL · Neon)]
    A --> B[Brevo · Correos transaccionales]
    W --> G[Google Identity Services]
    W --> M[Gmail API · permiso opcional]
    W --> O[Tesseract OCR · local en navegador]
```

| Componente | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, Vite, Lucide, CSS |
| Backend | NestJS 11, TypeScript, JWT, Zod, Helmet, throttling |
| Persistencia | PostgreSQL, Prisma ORM, migraciones SQL |
| Identidad | Google Identity Services y contraseña local con scrypt |
| Correo | Brevo Transactional Email API |
| OCR | Tesseract.js, modelos español e inglés servidos desde la app |
| Infraestructura | Vercel (web), Railway (API), Neon (base de datos) |
| Calidad | Pruebas automatizadas de API, funciones del cliente y GitHub Actions |

### Estructura del monorepo

```text
recurivo/
├── apps/
│   ├── api/        # NestJS, autenticación, API REST, Prisma, correo
│   └── web/        # React, dashboard, OCR, Gmail, perfil, ajustes
├── docs/           # Documentación y roadmap
├── scripts/        # Auditoría básica de secretos
├── .github/        # CI
├── .env.example    # Variables de ejemplo, sin credenciales reales
└── docker-compose.yml
```

## Desarrollo local

Requisitos: Node.js 22+, npm, Docker y Docker Compose, Git.

```bash
git clone https://github.com/SaraCA77/recurivo.git
cd recurivo
npm ci
docker compose up -d
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# Genera un JWT_SECRET local único y guárdalo solo en apps/api/.env:
openssl rand -hex 32
npm run db:generate
npm run db:migrate
npm run dev:api
# En otra terminal:
npm run dev:web
```

- Web: http://localhost:5173
- API: http://localhost:3000/api
- Swagger: http://localhost:3000/docs (solo desarrollo)
- Healthcheck: http://localhost:3000/api/health

El modo demo y la autenticación por correo funcionan sin Google. La recuperación requiere una API key y remitente válidos de Brevo. OAuth requiere un cliente de aplicación web propio.

## Variables de entorno

Los valores reales de producción se administran en Railway y Vercel. **Nunca** subas archivos .env, contraseñas, conexiones privadas, claves o tokens al repositorio. Los valores de los archivos .env.example son ejemplos de desarrollo.

### Backend (Railway)

| Variable | Propósito | Clasificación |
|---|---|---|
| DATABASE_URL | PostgreSQL, conexión con pool | Secreto |
| DIRECT_URL | PostgreSQL, conexión directa para migraciones | Secreto |
| JWT_SECRET | Firma de JWT, aleatorio de mínimo 32 caracteres | Secreto |
| GOOGLE_CLIENT_ID | Identificador OAuth de aplicación web | Público |
| WEB_ORIGIN | Orígenes web autorizados por CORS | Configuración |
| PORT | Puerto HTTP (Railway puede asignarlo) | Configuración |
| NODE_ENV | Entorno de ejecución | Configuración |
| BREVO_API_KEY | Clave de correo transaccional con permisos restringidos | Secreto |
| BREVO_FROM_EMAIL | Remitente verificado | Configuración de contacto |

### Frontend (Vercel)

| Variable | Propósito |
|---|---|
| VITE_API_URL | URL pública de la API, incluyendo /api |
| VITE_GOOGLE_CLIENT_ID | Mismo identificador público de OAuth del backend |

Toda variable VITE_ acaba expuesta al navegador. No uses Vercel para almacenar secretos del backend.

## Autenticación e integraciones

### Google

1. Crea el cliente de aplicación web en Google Auth Platform, configura marca, público y consentimiento.
2. Autoriza el origen web de desarrollo o producción correspondiente.
3. Para producción, autoriza exactamente `https://recurivo.vercel.app/api/auth/google/callback` como URI de redirección. La redirección de iOS usa una cookie temporal HttpOnly/Secure y validación CSRF; Vercel reenvía los endpoints correspondientes a Railway.
4. Configura los mismos identificadores públicos de cliente en ambos servicios.
5. La importación de Gmail requiere habilitar Gmail API y solicitar por separado el permiso restringido `gmail.readonly`. Durante las pruebas, añade los usuarios de prueba. Un lanzamiento público de esta función requiere atender los requisitos de verificación de Google que resulten aplicables.

El inicio de sesión con Google y el acceso a Gmail son independientes. No se vinculan automáticamente cuentas locales y cuentas Google que compartan correo. Las cuentas exclusivamente Google gestionan su contraseña con Google.

### Importaciones y datos

Gmail busca hasta 200 mensajes coincidentes de los últimos 365 días con consultas específicas para facturas, Apple, GoDaddy, Hostinger y otros proveedores. La extracción ocurre en el navegador; solo se envían los campos que la persona revisa y confirma. No se guardan los tokens de Gmail ni el contenido de los correos en la base de datos.

La beta privada registra el correo solicitado, la fecha del último envío y la aprobación en PostgreSQL. Se permite un envío por cuenta cada 24 horas desde el último envío exitoso. La administradora inicia sesión con su cuenta Google verificada y usa **Administrar solicitudes de Gmail** para confirmar usuarios después de agregarlos manualmente en Google Cloud; la confirmación de Recurivo no concede permisos de Google.

El OCR se ejecuta localmente en el navegador; las imágenes no se envían al backend para el reconocimiento. Los resultados pueden ser incompletos o incorrectos y requieren confirmación. Las capturas de cámara dependen de los permisos y compatibilidad del navegador.

### Brevo

Verifica un remitente y, preferiblemente, autentica el dominio. Usa una API key restringida a correo transaccional: no se requieren permisos de campañas ni SMS. Configura las IP autorizadas según la infraestructura real y revisa las condiciones de entrega del proveedor; un despliegue exitoso no garantiza que un correo llegue.

- Las nuevas cuentas reciben bienvenida beta en español o inglés; el envío es best effort y no impide crear la cuenta si falla.
- La recuperación devuelve una respuesta genérica que no revela si una dirección está registrada; solo las cuentas con contraseña son elegibles.
- Códigos de recuperación de 16 caracteres hexadecimales, almacenados como digest SHA-256, con caducidad de 20 minutos, cooldown persistente de dos minutos y un solo uso. Cambiar la contraseña invalida las sesiones y los códigos anteriores.
- Los códigos no se incluyen en la URL del correo. No se registran códigos ni claves en logs de aplicación.
- La entrega debe comprobarse en los logs transaccionales de Brevo con una cuenta de prueba.

## API principal

| Método y ruta (prefijo /api) | Uso |
|---|---|
| GET /health | Estado del servicio |
| POST /auth/register · /auth/login · /auth/google | Autenticación |
| POST /auth/google/callback · /auth/google/complete | Retorno de Google en móvil |
| GET /auth/me · POST /auth/password | Perfil y contraseña |
| GET /auth/recovery-status | Presencia de configuración Brevo (no prueba de entrega) |
| POST /auth/forgot-password · /auth/reset-password | Recuperación |
| POST /auth/delete-challenge · DELETE /auth/me | Eliminación de cuenta con verificación |
| POST /auth/consent | Aceptación versionada |
| GET/POST /subscriptions · PUT/DELETE /subscriptions/:id | Suscripciones |
| POST /subscriptions/:id/charges | Registrar cobro |
| GET/POST /payment-methods · DELETE /payment-methods/:id | Métodos de pago |

Las rutas privadas requieren un token Bearer válido. Todas las consultas de suscripciones y métodos se limitan al usuario autenticado. La API usa validación de entradas y PostgreSQL Decimal para datos monetarios; no suma monedas diferentes.

| GET /insights | Revisiones, ahorros y periodos compartidos de la cuenta |
| PUT /insights/reviews/:id · PUT /insights/shared/:id | Guardar revisión mensual y aportes por fecha |
| DELETE /insights/shared/:id/:period | Eliminar un periodo de aportes propio |
| POST /insights/savings · DELETE /insights/savings/:id | Registrar o eliminar ahorro confirmado por el usuario |
| PUT /subscriptions/:id/charges/scheduled/:day · PUT /subscriptions/:id/charges/:chargeId | Editar o confirmar un cobro previsto o registrado |

## Despliegue

- **Vercel:** raíz `apps/web`, framework Vite, variables VITE_. El archivo vercel.json contiene rewrites limitados al retorno de Google. Dominio público: [recurivo.vercel.app](https://recurivo.vercel.app).
- **Railway:** raíz del monorepo. Build: `npm run build -w apps/api`. Pre-deploy: `npm run db:migrate`. Start: `npm run start -w apps/api`. Healthcheck: `/api/health`.
- **Neon:** URL pooled para consultas y URL directa para migraciones. Revisar la migración y la base de destino antes de aplicarla.
- **CI:** instalación reproducible, pruebas y build; auditoría básica de patrones de secretos del historial disponible.

## Pruebas y seguridad

```bash
npm test
npm run build
node scripts/check-secrets.mjs --history
```

Las pruebas cubren validaciones, contraseñas, recuperación, autorización de Google, extracción de Gmail e imágenes, costos compartidos y paginación. La auditoría de secretos es una defensa adicional basada en patrones, no una garantía de ausencia absoluta de datos sensibles. Revisa archivos binarios, documentación, configuración del hosting, permisos, ramas y repositorios externos antes de publicar. Consulta [SECURITY.md](SECURITY.md).

## Estado y próximos pasos

Recurivo está en beta. Están pendientes la verificación inicial del correo local, envío programado de recordatorios, avance automático de renovaciones, importación de PDFs, integración con Outlook, sincronización en segundo plano, deduplicación avanzada y mayor cobertura de integración. Las sugerencias y datos importados deben ser revisados por el usuario. Consulta [docs/ROADMAP.md](docs/ROADMAP.md).

No se ofrece asesoría financiera ni se garantiza la disponibilidad de proveedores externos.


## Autora

**Sara Camacho Albarracín** · Mi Engineering Lab

- [GitHub — SaraCA77](https://github.com/SaraCA77)
- [LinkedIn — Sara Camacho Albarracín](https://www.linkedin.com/in/sara-camacho-albarracin-b267b915a/)

© 2026 Recurivo · Copyright by Sara Camacho. Esta atribución no concede una licencia de uso del código.
