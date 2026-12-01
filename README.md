# Oficina PICTONIKO

Oficina virtual de PICTONIKO (Brand Transformation y Search Authority) para Claude Code. Repositorio **privado**: solo el equipo.

## Cómo entrar desde tu computador

1. Instala la app de escritorio de Claude y entra con tu cuenta.
2. Instala Git (`winget install Git.Git`) y GitHub CLI (`winget install GitHub.cli`), y entra con `gh auth login`.
3. Clona la oficina:
   ```
   gh repo clone PIKTONIKO-SAS/oficina-pictoniko
   ```
4. En Claude, pestaña **Code** → **Nueva sesión** → elige la carpeta `oficina-pictoniko` que acabas de clonar. Nómbrala **Oficina PICTONIKO**.
5. Primer mensaje: «Lee CLAUDE.md y preséntame el equipo».

## Reglas para trabajar varios a la vez

- **Antes de empezar:** dile a la sesión «trae los últimos cambios» (hace `git pull`).
- **Al terminar:** «guarda y sube mis cambios» (hace commit y `git push` con tu nombre).
- Anota tus encargos en `tablero.md` con tu nombre para no duplicar trabajo.
- Nada de contraseñas ni datos privados de clientes en estos archivos. Lo confidencial va en `privado/`, que no se sube.

## La vista 3D

La oficina 3D (plugin Agent Office personalizado) por ahora corre en cada computador por separado. La vista compartida en vivo está en preparación.
