# Guía para entrar a la Oficina PICTONIKO

Para Paola y Juan Fernando (y quien se sume). Se hace **una sola vez** por computador, en unos 20 minutos.

## Quién responde por qué

| Persona | Da el «va» final de |
|---|---|
| Pic | Comercial (propuestas, correos a prospectos), contenido propio de PICTONIKO, lo que no tenga dueño |
| Paola | Estudio: identidad, piezas, presentaciones, dirección de arte, white label creativo |
| Juan Fernando | Laboratorio: SEO, GEO, contenido de clientes, reputación, informes |
| Elkin | Precios, contratos y negocio (por ahora se le consulta por fuera) |

Cualquiera puede pedirle cualquier cosa a la oficina. Lo que sale hacia fuera necesita el «va» del responsable del área.

> **¿Tienes Mac?** Sigue la sección «Si tu computador es Mac» al final. Lo de abajo es para Windows.

## Paso 1 · Programas (una vez)

1. **App de Claude** para escritorio: entra con tu cuenta.
2. Abre **PowerShell** y pega, uno por uno:
   ```
   winget install --id Git.Git -e
   winget install --id GitHub.cli -e
   winget install --id Tailscale.Tailscale -e
   winget install --id OpenJS.NodeJS.LTS -e
   ```
   Cierra PowerShell y ábrelo de nuevo. (Node mueve a tus empleados en la oficina 3D; sin él no apareces.)
3. **GitHub:** `gh auth login --web --git-protocol https` → abre https://github.com/login/device, pega el código, «Authorize».
   - Juan Fernando: primero **acepta la invitación** al repositorio en el correo de GitHub o en https://github.com/PIKTONIKO-SAS/oficina-pictoniko/invitations
   - Paola: entra con la cuenta **PIKTONIKO-SAS**.
4. **Tailscale** (la red privada que une nuestros computadores): ábrelo desde el menú Inicio y entra con la cuenta que Pic te indique. Pic te agrega a la red del equipo.

## Paso 2 · Traer la oficina

En PowerShell:
```
cd $HOME\Documents
gh repo clone PIKTONIKO-SAS/oficina-pictoniko
cd oficina-pictoniko
powershell -ExecutionPolicy Bypass -File .\configurar-oficina.ps1
```
El configurador pregunta:
- **Quién eres** (tu número de la lista).
- **Papel:** elige **2 · CONECTADO**.
- **IP del servidor** y **clave del equipo:** te las pasa Pic por WhatsApp privado. No las compartas en grupos ni las pegues en el chat de Claude.

## Paso 3 · Abrir tu sesión

En la app de Claude, pestaña **Code** → **Nueva sesión** → «Elegir entorno» → **Esta computadora** → elige la carpeta `oficina-pictoniko` que clonaste. Nómbrala **Oficina PICTONIKO**. Si la app ofrece instalar el plugin `agent-office`, di que **no**: la oficina ya viene conectada en la carpeta.

Primer mensaje: «Trae los últimos cambios, lee CLAUDE.md y dime qué tengo pendiente».

## Paso 4 · Ver la oficina en vivo

Abre **una vez** en tu navegador el link que te pasó Pic (`http://100.x.x.x:4777/?k=...`). Después basta con `http://100.x.x.x:4777`. Pulsa **Live**. Cuando trabajes, verás a tus empleados moverse con tu nombre («Paola · …»), igual que los de Pic y Juan Fernando.

El link solo funciona con Tailscale conectado y con el computador de Pic encendido y la oficina abierta.

## Dónde y cómo pedir

- **Siempre en tu sesión «Oficina PICTONIKO».** Ahí Claude ya sabe la marca (`marca.md`), lo que vendemos (`cerebro/web-pictoniko.md`), los empleados y las reglas. Un chat normal de Claude no sabe nada de esto.
- Pide como le pedirías a un equipo: «Que el Laboratorio prepare el diagnóstico de autoridad de [empresa] para el viernes». La oficina lo convierte en una ficha (qué, para quién, área, fecha, responsable) y te la confirma.
- En la oficina 3D tu sesión camina con **tu personaje**: Juan Fernando y Paola aparecen con su nombre en su sala, no como «Jefe».

## Qué puedes hacer desde la oficina 3D

Arriba a la izquierda de la vista hay una barra:
- **Identificarme:** eliges tu nombre y escribes **tu clave personal** (te la pasa Pic por privado; es distinta de la clave del equipo). Sin esto solo puedes mirar.
- **Pendientes de «va»:** lo que espera aprobación. En lo tuyo verás **Dar va** o **Pedir cambios** (con comentario). Con el va de un responsable o de Pic basta. Lo que no es tuyo dice quién lo aprueba.
- **Entregables:** abre los documentos, PDF e imágenes que la oficina ya subió.
- **+ Solicitar:** pide un encargo (qué, área, para cuándo, material). Puedes **adjuntar** imágenes, PDF, Word, Excel, PowerPoint, CSV o ZIP (hasta 25 MB c/u, máx 10). Le llega al responsable del área y a Pic. Los adjuntos quedan solo en el servidor de la oficina, nunca en GitHub.
- **Descargar:** en Entregables y en el visor, cada archivo tiene «Descargar». Si quieres un entregable en PDF, Word, Excel o PowerPoint, pídeselo así a tu sesión. Los **privados** (confidenciales de clientes) solo se abren identificado.
- **Campana:** avisos de solicitudes, va, cambios y de lo que cada uno le pide a su sesión. En el computador de Pic también salen como notificación de Windows (botón «Activar notificaciones»).

Lo que haces en la vista le llega a la sesión «Oficina PICTONIKO» de cada uno como **«[Oficina 3D] Novedades»** al abrirla o al escribirle; Claude lo ejecuta y lo marca como hecho. Si el computador de Pic está apagado, la vista no funciona: pide y aprueba en tu sesión como siempre.

## Todos los días

- **Al empezar:** «trae los últimos cambios».
- **Al terminar:** «guarda y sube mis cambios».
- Pide con tu nombre y revisa en el tablero lo que espera **tu** «va».
- Corrige sin miedo: «así no, siempre hazlo así». La oficina lo aprende.
- Tu perfil: «entrevístame para llenar perfiles/<tu-nombre>.md».

## Si tu computador es Mac

En Mac no hay PowerShell: se usa la **Terminal** (Cmd + Espacio → escribe «Terminal» → Enter). Pega cada línea y pulsa Enter.

1. **Homebrew** (el instalador de programas de Mac; pide la contraseña del Mac, al escribirla no se ve nada, es normal):
   ```
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
   Al terminar, copia y pega las 2 o 3 líneas que te muestra en «Next steps» (empiezan por `echo` y `eval`). Luego cierra la Terminal y ábrela de nuevo.
2. **Programas:**
   ```
   brew install git gh node
   ```
3. **Tailscale:** instálalo desde la **App Store** del Mac (busca «Tailscale»), ábrelo y entra con tu cuenta de GitHub. Acepta el link para compartir que te mande Pic.
4. **GitHub:** acepta la invitación al repositorio (correo de GitHub) y luego:
   ```
   gh auth login --web --git-protocol https
   ```
   Pega el código en https://github.com/login/device y pulsa «Authorize».
5. **Traer la oficina** (queda en Documentos/oficina-pictoniko):
   ```
   cd ~/Documents && gh repo clone PIKTONIKO-SAS/oficina-pictoniko
   ```
6. **Configurar:** elige tu número y **2 · CONECTADO**; pega la IP y la clave que te pasó Pic por WhatsApp.
   ```
   cd ~/Documents/oficina-pictoniko && bash configurar-oficina.sh
   ```
7. **Sesión:** app de Claude → **Code** → **Nueva sesión** → **Esta computadora** (no «repositorio») → elige la carpeta `Documentos/oficina-pictoniko` → nómbrala **Oficina PICTONIKO**.
8. **Ver la oficina:** abre una vez en Safari o Chrome el link que te mostró el configurador.
