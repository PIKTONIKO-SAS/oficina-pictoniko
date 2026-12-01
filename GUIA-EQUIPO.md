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

## Paso 1 · Programas (una vez)

1. **App de Claude** para escritorio: entra con tu cuenta.
2. Abre **PowerShell** y pega, uno por uno:
   ```
   winget install --id Git.Git -e
   winget install --id GitHub.cli -e
   winget install --id Tailscale.Tailscale -e
   ```
   Cierra PowerShell y ábrelo de nuevo.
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

En la app de Claude, pestaña **Code** → **Nueva sesión** → «Elegir entorno» → **Esta computadora** → elige la carpeta `oficina-pictoniko` que clonaste. Nómbrala **Oficina PICTONIKO**. Si pregunta por el plugin `agent-office`, acepta.

Primer mensaje: «Trae los últimos cambios, lee CLAUDE.md y dime qué tengo pendiente».

## Paso 4 · Ver la oficina en vivo

Abre **una vez** en tu navegador el link que te pasó Pic (`http://100.x.x.x:4777/?k=...`). Después basta con `http://100.x.x.x:4777`. Pulsa **Live**. Cuando trabajes, verás a tus empleados moverse con tu nombre («Paola · …»), igual que los de Pic y Juan Fernando.

El link solo funciona con Tailscale conectado y con el computador de Pic encendido y la oficina abierta.

## Dónde y cómo pedir

- **Siempre en tu sesión «Oficina PICTONIKO».** Ahí Claude ya sabe la marca (`marca.md`), lo que vendemos (`cerebro/web-pictoniko.md`), los empleados y las reglas. Un chat normal de Claude no sabe nada de esto.
- Pide como le pedirías a un equipo: «Que el Laboratorio prepare el diagnóstico de autoridad de [empresa] para el viernes». La oficina lo convierte en una ficha (qué, para quién, área, fecha, responsable) y te la confirma.
- En la oficina 3D tu sesión camina con **tu personaje**: Juan Fernando y Paola aparecen con su nombre en su sala, no como «Jefe».

## Todos los días

- **Al empezar:** «trae los últimos cambios».
- **Al terminar:** «guarda y sube mis cambios».
- Pide con tu nombre y revisa en el tablero lo que espera **tu** «va».
- Corrige sin miedo: «así no, siempre hazlo así». La oficina lo aprende.
- Tu perfil: «entrevístame para llenar perfiles/<tu-nombre>.md».
