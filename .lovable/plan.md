## Sección "Talento Glamour y Estilo"

Voy a crear una nueva sección premium para el registro de talento (modelos, reinas de belleza, conductoras, etc.) con formulario público, almacenamiento seguro y panel administrativo.

### 1. Base de datos (Lovable Cloud)

**Tabla `talent_applications`** (perfiles enviados)
- Datos personales: nombre, ciudad, estado, email, teléfono
- Redes: instagram, facebook, tiktok, youtube, sitio web
- Profesional: categoría (enum), experiencia, idiomas
- Disponibilidad: array de tipos de proyecto
- Archivos: URLs de book PDF, CV PDF, fotos (array)
- Estado: `nuevo | en_revision | aprobado | vinculado | no_seleccionado`
- Consentimiento, timestamps

**Tabla `user_roles`** con enum `app_role` (admin, user) + función `has_role()` para gestión de admins.

**Storage buckets** (privados):
- `talent-books` (PDF books)
- `talent-cvs` (PDF currículums)
- `talent-photos` (JPG/PNG/WEBP, hasta 10)

**RLS:**
- INSERT público (anyone) en `talent_applications` para registro
- SELECT/UPDATE solo admins (vía `has_role`)
- Storage: upload público a los buckets, lectura solo admins

### 2. Rutas nuevas

- `/talento` — Landing pública: hero, beneficios, formulario completo
- `/talento/gracias` — Confirmación de envío
- `/_authenticated/admin/talento` — Panel admin con filtros, búsqueda, descarga de archivos, cambio de estado
- `/auth` — Si no existe ya, login email/password + Google para admins

### 3. Componentes

- `TalentHero` — Título dorado, subtítulo, CTA
- `TalentBenefits` — Grid de íconos elegantes con beneficios
- `TalentForm` — Formulario con validación Zod, subida de archivos, compresión cliente de imágenes, consentimiento
- `TalentTrustNotice` — Aviso de privacidad antes del botón
- `AdminTalentTable` — Tabla con filtros (ciudad, categoría, estado, disponibilidad), búsqueda, modal de detalle con galería, descargas, dropdown de estado

### 4. Server functions

- `submitTalentApplication` — Pública: valida con Zod, sube archivos al bucket, inserta fila
- `listTalentApplications` — Admin: lista con filtros
- `updateTalentStatus` — Admin: cambia estado
- `getSignedFileUrl` — Admin: genera URL firmada para descargar book/CV/foto

### 5. Diseño visual

Coherente con el portal (negro `ink`, dorado `gold`, blanco, gris elegante, tipografía display existente). Layout editorial con mucho espacio en blanco, fotos generadas para hero.

### 6. Navegación

Añadir "Talento" al menú principal de `SiteHeader` (después de Personalidades).

### 7. Notas y limitaciones

- **ReCAPTCHA**: requiere claves de Google reCAPTCHA. Implementaré protección anti-spam con honeypot + rate limit por IP por ahora; si quieres reCAPTCHA real, dame las claves después.
- **Correos automáticos** (confirmación a participante + notificación a admin): requiere Resend conectado. Lo dejo preparado pero comentado; lo activo cuando conectes Resend (te aviso cómo).
- **Compresión de imágenes**: cliente con `browser-image-compression` antes de subir.
- **Aviso de Privacidad**: página `/privacidad` con texto base editable.

¿Procedo?
