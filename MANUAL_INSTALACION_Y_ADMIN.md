# Manual de Instalación, Administración y Despliegue
## Registro de Trabajadores/Tercerizados Ex Grupo Vázquez

### 1. Arquitectura y Tecnologías
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4.
- **Autenticación y Base de Datos**: Firebase Authentication + Cloud Firestore + Firebase Storage (`firebase-applet-config.json`).
- **Reportes**: Generación cliente en PDF (`jspdf` / `jspdf-autotable`) y Excel (`xlsx`) con código único de trazabilidad y zona horaria `America/Asuncion`.
- **Seguridad**: Reglas endurecidas en `firestore.rules` validadas con `@firebase/eslint-plugin-security-rules`, índices compuestos en `firestore.indexes.json` y especificación adversarial en `security_spec.md`.

### 2. Instalación Local
1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Verificar variables de entorno en `.env.example` (nunca incluir secretos administrativos en el repositorio).
3. Iniciar servidor de desarrollo en puerto 3000:
   ```bash
   npm run dev
   ```
4. Compilar para producción:
   ```bash
   npm run build
   ```

### 3. Configuración Obligatoria en Firebase Console
La vinculación del proyecto Firebase corresponde al titular **afectadosgrupovazquez@gmail.com**:
1. **Proveedores de Autenticación** (`Authentication -> Sign-in method`):
   - **Google**: Habilitado para inicio de sesión rápido.
   - **Correo electrónico y contraseña**: Habilitar en Firebase Console para permitir registro con correo, verificación obligatoria y recuperación de contraseña.
   - **MFA (Autenticación Multifactor)**: Habilitar Identity Platform / MFA por SMS o TOTP para cuentas con rol `superadmin`, `admin` y `verifier`.
2. **Dominios autorizados** (`Authentication -> Settings -> Authorized domains`):
   - Agregar el dominio de desarrollo y el dominio final de producción (`Firebase Hosting`).
3. **Plantillas de correo electrónico** (`Authentication -> Templates`):
   - Configurar idioma **Español** para verificación de correo y restablecimiento de contraseña.
4. **Firebase Storage**:
   - Activar Firebase Storage y configurar reglas privadas donde solo el UID propietario (`request.auth.uid == uid`) y roles staff puedan leer/subir adjuntos PDF/JPG/PNG menores a 10 MB.
5. **Firebase App Check**:
   - Registrar el sitio con reCAPTCHA Enterprise / v3 en App Check y asignar `VITE_FIREBASE_APPCHECK_RECAPTCHA_KEY`.
6. **Alertas de consumo y presupuesto**:
   - Configurar alertas en Google Cloud Billing / Firebase Usage para monitorear lecturas, escrituras y almacenamiento ante escalamiento de 2.000 a 10.000+ usuarios.
7. **Separación de entornos**:
   - Mantener un proyecto Firebase separado para Pruebas (`staging`) y otro exclusivo para Producción (`production`), evitando cargar datos ficticios en producción.

### 4. Manual de Administración y Primer Superadministrador
1. **Primer Superadministrador**: Al iniciar sesión con la cuenta verificada `afectadosgrupovazquez@gmail.com`, la plataforma asigna automáticamente el rol `superadmin` y ejecuta la inicialización única del catálogo base de empresas (**MONCHIS** y **MUV**) y parámetros generales (`settings/general`).
2. **Módulo Empresas / Empleadores**: Desde el menú lateral administrativo, se pueden dar de alta nuevas empresas sin modificar el código fuente, editar RUC/razón social, realizar bajas lógicas (`Inactivo`) o reactivarlas.
3. **Catálogo Geográfico Paraguay (Codificación ANR)**: Desde *Auditoría y ajustes*, utilizar **Sincronizar Departamentos/Distritos ANR** para poblar las colecciones `departments` (Asunción + 17 departamentos) y `districts`.
4. **Verificación de Facturas**: Verificadores y Administradores pueden dictaminar estados (`En verificación`, `Verificada`, `Observada`, `Rechazada`), adjuntar motivos y autorizar modificaciones excepcionales.

### 5. Despliegue de Reglas, Índices y Hosting
```bash
npx eslint firestore.rules
firebase deploy --only firestore:rules,firestore:indexes,hosting
```
