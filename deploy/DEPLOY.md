# Despliegue de Plastitec Segura en Windows Server con IIS

Portal interno de sensibilización en ciberseguridad. Un solo servicio de Node.js entrega el portal y la API en `127.0.0.1:3080`; IIS lo publica por HTTPS como proxy inverso. No hay paquetes de npm que instalar ni paso de compilación.

```
Navegador --HTTPS--> IIS (URL Rewrite + ARR) --HTTP local--> Servicio Node --> SQLite + imágenes
```

| Elemento | Ubicación usada en esta guía |
|----------|------------------------------|
| Código (rama `produccion`) | `C:\Apps\PlastitecSegura` |
| Datos: base, imágenes, registros y copias | `C:\ProgramData\PlastitecSegura` |
| Registro de las copias (solo administradores) | `C:\ProgramData\PlastitecSeguraBackup\backup.log` |
| Sitio de IIS (carpeta con solo `web.config`) | `C:\inetpub\PlastitecSeguraProxy` |
| Servicio de Windows | `PlastitecSegura` |

Todos los comandos se ejecutan en **PowerShell como administrador**, desde `C:\Apps\PlastitecSegura` (salvo que se indique otra cosa).

## Antes de empezar

| Requisito | Detalle |
|-----------|---------|
| Node.js 24 LTS | Instalador oficial MSI de nodejs.org, para todos los usuarios |
| Git | Para clonar y actualizar |
| IIS | `Install-WindowsFeature Web-Server -IncludeManagementTools` |
| URL Rewrite y Application Request Routing (ARR) | Módulos oficiales de Microsoft para IIS |
| NSSM | De nssm.cc; por ejemplo en `C:\Tools\nssm\nssm.exe` |
| Nombre DNS y certificado | Por ejemplo `seguridad.suempresa.local`, con certificado de la entidad interna |

Revisa primero [lo que debe decidir TI](#lo-que-debe-decidir-ti).

## 1. Clonar y configurar

```powershell
git clone --branch produccion <URL-del-repositorio> C:\Apps\PlastitecSegura
cd C:\Apps\PlastitecSegura
Copy-Item deploy\env.example .env
notepad .env
```

Ajusta como mínimo:

| Variable | Qué poner |
|----------|-----------|
| `PUBLIC_ORIGIN` | La dirección exacta que escribirá la gente, sin barra final: `https://seguridad.suempresa.local` |
| `DATA_DIR` | `C:\ProgramData\PlastitecSegura` |
| `BACKUP_DIR` | Idealmente otro disco. Debe ser una carpeta propia: ni la raíz del disco ni la misma `DATA_DIR` |
| `PORT` | `3080`; si lo cambias, cámbialo también en `web.config` |

`COOKIE_SECURE` debe quedar en `true`.

## 2. Crear la base de datos y el primer administrador

```powershell
node server\scripts\init-db.js
node server\scripts\create-user.js --username nombre.apellido --role admin
```

- `init-db` crea la base con el contenido inicial. Si ya existe, no la toca.
- La contraseña se escribe en un campo oculto (mínimo 12 caracteres). No hay usuarios ni contraseñas por defecto.
- Para una instalación desatendida se puede definir la variable `PS_USER_PASSWORD`; bórrala apenas termine.

## 3. Instalar el servicio

```powershell
.\deploy\install-service.ps1 -NssmPath C:\Tools\nssm\nssm.exe
```

El script:

- instala el servicio con inicio automático y la cuenta virtual `NT SERVICE\PlastitecSegura` (sin privilegios);
- restringe los permisos: el servicio solo lee el código, escribe en los datos y **no** tiene acceso a las copias de seguridad (solo administradores, aunque estén dentro de `DATA_DIR`);
- guarda la salida en `C:\ProgramData\PlastitecSegura\logs\service.log`;
- inicia el servicio y consulta `/api/health`.

Si el servidor sale a internet por un proxy, agrega `-HttpsProxy http://proxy.suempresa.local:8080`.

Si PowerShell no permite ejecutar el script, habilítalo solo para la ventana actual con `Set-ExecutionPolicy -Scope Process RemoteSigned`, o consulta la política de tu empresa.

## 4. Publicar en IIS

1. Habilita el proxy de ARR:
   ```powershell
   & "$env:windir\system32\inetsrv\appcmd.exe" set config -section:system.webServer/proxy /enabled:"True" /commit:apphost
   ```
2. Crea la carpeta del sitio y copia **solo** `web.config`:
   ```powershell
   New-Item -ItemType Directory -Force C:\inetpub\PlastitecSeguraProxy
   Copy-Item deploy\web.config C:\inetpub\PlastitecSeguraProxy\
   ```
3. En el Administrador de IIS, crea un sitio con esa carpeta como ruta física.
4. Agrega el enlace **https** (puerto 443) con el nombre de host y el certificado.
5. Agrega el enlace **http** (puerto 80) con el mismo nombre de host; `web.config` lo redirige a HTTPS.

Nunca uses la carpeta del repositorio como ruta del sitio.

## 5. Firewall

```powershell
New-NetFirewallRule -DisplayName "Plastitec Segura web" -Direction Inbound -Protocol TCP -LocalPort 80,443 -Action Allow
```

No abras el puerto 3080: el servicio solo escucha en el propio servidor.

Para la bandeja semanal de noticias, el servidor necesita **salida** por HTTPS (443) a: `www.welivesecurity.com`, `www.ciberseguridadlatam.com`, `unaaldia.hispasec.com`, `blog.segu-info.com.ar`, `www.eltiempo.com` y `www.enter.co`. Sin esa salida, el resto del portal funciona igual.

## 6. Copias de seguridad

```powershell
.\deploy\backup-task.ps1 -Time 02:00
node server\scripts\backup.js
```

La primera línea programa la copia diaria; la segunda hace una de inmediato para comprobar que funciona.

- Cada copia es una carpeta `backup-AAAAMMDD-HHMMSS` (hora UTC) con la base y las imágenes.
- Se conservan las últimas `BACKUP_KEEP` (14 por defecto).
- Las copias contienen las contraseñas cifradas (hash) de los usuarios: protégelas y llévalas a otro equipo.
- La tarea programada escribe su resultado en `C:\ProgramData\PlastitecSeguraBackup\backup.log`.
- Si cambias `BACKUP_DIR` después de instalar el servicio (o instalas el servicio con otra herramienta), restringe la carpeta de copias:
  ```powershell
  icacls "D:\ruta\de\las\copias" /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F"
  ```

## 7. Comprobar

- [ ] `https://seguridad.suempresa.local/api/health` responde `{"status":"ok"}`.
- [ ] La página de inicio carga con noticias e imágenes.
- [ ] `http://` redirige a `https://`.
- [ ] Puedes ingresar en `/#admin`, guardar un cambio y verlo desde otro equipo.
- [ ] Un borrador no se ve sin iniciar sesión.
- [ ] Existe al menos una copia de seguridad.
- [ ] El servicio vuelve a subir después de reiniciar el servidor.

Después, en el panel, crea las cuentas desde **Usuarios**. El rol **editor** administra contenidos; el rol **administrador** además gestiona usuarios, apariencia, campaña, canal de reporte, registro de actividad e importación.

## Traer el contenido de la demostración

Solo si en la versión de demostración (la que guardaba en el navegador) se hicieron cambios que quieres conservar.

1. En el **mismo navegador** donde se editó, abre la demostración, entra al panel y guarda cualquier cambio (así el contenido queda en el formato actual).
2. Abre las herramientas del navegador (F12), pestaña **Consola**, y pega:
   ```js
   const data = localStorage.getItem('plastitec-segura-v3');
   if (data) {
     const link = document.createElement('a');
     link.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
     link.download = 'plastitec-demo.json';
     link.click();
   } else console.log('No hay contenido guardado en este navegador.');
   ```
3. En el portal nuevo: **Panel > Contenido y respaldo > Importar contenido (JSON)**.

La importación reemplaza todo el contenido; la versión anterior queda disponible en la misma pantalla.

## Operación

### Restaurar

Para deshacer un cambio de contenido basta con **Contenido y respaldo > versiones anteriores**. Para recuperar la base completa:

```powershell
$data = 'C:\ProgramData\PlastitecSegura'
$copy = "$data\backups\backup-AAAAMMDD-HHMMSS"   # elige la carpeta (o dentro de BACKUP_DIR)
Stop-Service PlastitecSegura
Move-Item "$data\plastitec.db" "$data\plastitec.db.anterior"
Remove-Item "$data\plastitec.db-wal", "$data\plastitec.db-shm" -ErrorAction SilentlyContinue
Copy-Item "$copy\plastitec.db" $data
if (Test-Path "$copy\uploads") { Copy-Item "$copy\uploads\*" "$data\uploads" -Force }
Start-Service PlastitecSegura
```

Después de restaurar, todas las personas deben iniciar sesión de nuevo.

### Actualizar

```powershell
node server\scripts\backup.js
git log -1 --oneline          # anota la versión actual
Stop-Service PlastitecSegura
git pull
Start-Service PlastitecSegura
```

- Las migraciones de la base se aplican solas al iniciar.
- Una actualización **nunca** sobrescribe el contenido ya guardado.
- Si `web.config` cambió, cópialo otra vez a la carpeta del sitio.
- Si Git reporta `dubious ownership`: `git config --global --add safe.directory C:/Apps/PlastitecSegura`.

### Volver a la versión anterior

```powershell
Stop-Service PlastitecSegura
git checkout <version-anotada>
Start-Service PlastitecSegura
```

Si la actualización traía una migración (archivo nuevo en `server\db\migrations`), restaura además la copia hecha antes de actualizar. Para volver a la versión más reciente: `git switch produccion`.

## Solución de problemas

| Síntoma | Causa probable y solución |
|---------|---------------------------|
| IIS responde 502 | El servicio está detenido o el puerto no coincide. Revisa `Get-Service PlastitecSegura` y `service.log` |
| IIS responde 500.19 | Falta el módulo URL Rewrite |
| IIS responde 404 en todo | El proxy de ARR no está habilitado (paso 4.1) |
| "La solicitud no viene de la dirección autorizada" | `PUBLIC_ORIGIN` no coincide con la dirección del navegador. Corrige `.env` y ejecuta `Restart-Service PlastitecSegura` |
| Ingresa y enseguida pide iniciar sesión | Se está entrando por `http://`. Usa HTTPS |
| "Demasiados intentos fallidos" | Bloqueo temporal de 15 minutos. Reiniciar el servicio lo levanta |
| El único administrador olvidó la contraseña | `node server\scripts\create-user.js --username nombre.apellido --reset` |
| La bandeja semanal no carga fuentes | Sin salida a internet, o falta el proxy (ver abajo) |
| El servicio no inicia | Revisa `service.log`; casi siempre es un valor inválido en `.env` o el puerto ocupado |

**Proxy corporativo.** Se configura como variables del servicio, no en `.env`. Este comando reemplaza la lista completa:

```powershell
C:\Tools\nssm\nssm.exe set PlastitecSegura AppEnvironmentExtra NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://proxy.suempresa.local:8080 NO_PROXY=localhost,127.0.0.1
Restart-Service PlastitecSegura
```

Si el proxy inspecciona el tráfico HTTPS, agrega al mismo comando `NODE_EXTRA_CA_CERTS=C:\ruta\certificado-raiz.pem`.

## Lista de seguridad

- [ ] HTTPS con certificado válido; `COOKIE_SECURE=true`.
- [ ] `PUBLIC_ORIGIN` definido.
- [ ] El puerto 3080 no está abierto en el firewall.
- [ ] El sitio de IIS apunta a una carpeta que solo contiene `web.config`.
- [ ] El servicio corre con la cuenta virtual, no con LocalSystem.
- [ ] Una cuenta por persona; las cuentas de quien se retira se deshabilitan.
- [ ] Al menos dos administradores.
- [ ] Copias diarias verificadas, guardadas fuera del servidor y restauración probada una vez.
- [ ] Windows, Node.js, IIS y sus módulos con actualizaciones al día.
- [ ] `PS_USER_PASSWORD` no quedó definida en el sistema.

## Cosas que conviene saber

- Las imágenes subidas son accesibles para quien conozca su dirección (un nombre aleatorio), incluso si la noticia sigue en borrador.
- La exportación de contenido no incluye los archivos de imagen; las copias de seguridad sí.
- Historial de contenido: se conservan las últimas `CONTENT_HISTORY` versiones, las últimas guardadas por administradores y la última de cada día de los 30 días anteriores.
- En el modo de portada **Expectativa**, quien no ha iniciado sesión solo recibe lo necesario para esa portada y para reportar un incidente.
- Si dos personas editan al tiempo, la segunda recibe un aviso y debe recargar antes de guardar; conviene copiar el texto antes.
- El avance en las rutas de aprendizaje se guarda en el navegador de cada persona, no en el servidor.

## Lo que debe decidir TI

| Decisión | Sugerencia |
|----------|-----------|
| Nombre del sitio y certificado | Nombre interno con certificado de la entidad de la empresa |
| ¿Solo red interna o también VPN o internet? | Solo red interna y VPN |
| Carpeta de datos y destino de las copias | Copias en otro disco y réplica fuera del servidor |
| Retención de copias | 14 días o la política de la empresa |
| Quiénes son administradores y editores | Mínimo dos administradores |
| Uso de NSSM | Si no está permitido, usar la herramienta de servicios aprobada |
| Proxy y salida a internet para la bandeja | Permitir solo las seis fuentes listadas |
| HSTS | Activarlo en `web.config` cuando HTTPS esté comprobado |
