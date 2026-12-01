#!/bin/bash
# Configura la Oficina PICTONIKO en un Mac (version para Terminal de configurar-oficina.ps1).
# Uso (en Terminal, dentro de la carpeta oficina-pictoniko):
#   bash configurar-oficina.sh
# Escribe solo archivos personales que NO se suben a GitHub:
#   .claude/settings.local.json  (plugin 3D, tu nombre y la clave del equipo)
#   CLAUDE.local.md              (quien usa este computador)
set -e
repo="$(cd "$(dirname "$0")" && pwd)"
plugin="$repo/herramientas/agent-office"

echo ""
echo "=== Oficina PICTONIKO: configurar este Mac ==="
echo ""
echo "  1. Pic - Direccion de arte y comercial"
echo "  2. Paola - Directora creativa"
echo "  3. Juan Fernando - Director de Search Authority"
echo "  4. Elkin - CEO y estrategia"
read -r -p "Quien usa este computador? (numero): " sel
case "$sel" in
  1) n="Pic"; c="Direccion de arte y comercial"; r="comercial, contenido propio y lo que no tenga dueno" ;;
  2) n="Paola"; c="Directora creativa"; r="todo lo del Estudio (identidad, piezas, presentaciones)" ;;
  3) n="Juan Fernando"; c="Director de Search Authority"; r="todo lo del Laboratorio (SEO, GEO, contenido de clientes, informes)" ;;
  4) n="Elkin"; c="CEO y estrategia"; r="precios, contratos y decisiones de negocio" ;;
  *) echo "Numero no valido."; exit 1 ;;
esac

echo ""
echo "Papel de este computador en la oficina 3D compartida:"
echo "  2. CONECTADO - envia su trabajo a la oficina del servidor (lo normal)"
echo "  3. SOLO      - oficina 3D solo en este computador (sin compartir)"
read -r -p "Elige 2 o 3: " papel

extra=""
link=""
if [ "$papel" = "2" ]; then
  read -r -p "IP de Tailscale del SERVIDOR (100.x.x.x): " ip
  ip="$(echo "$ip" | tr -d '[:space:]')"
  if ! echo "$ip" | grep -Eq '^100\.[0-9]+\.[0-9]+\.[0-9]+$'; then echo "Esa no parece una IP de Tailscale (100.x.x.x)."; exit 1; fi
  read -r -p "Clave del equipo (te la pasa Pic por un canal privado): " clave
  clave="$(echo "$clave" | tr -d '[:space:]')"
  if [ "${#clave}" -lt 24 ]; then echo "La clave debe tener 24 caracteres o mas."; exit 1; fi
  if ! echo "$clave" | grep -Eq '^[A-Za-z0-9_-]+$'; then echo "La clave tiene caracteres raros; copiala de nuevo."; exit 1; fi
  extra=",
    \"AGENT_OFFICE_REMOTE\": \"http://$ip:4777\",
    \"AGENT_OFFICE_TOKEN\": \"$clave\""
  link="http://$ip:4777/?k=$clave"
elif [ "$papel" != "3" ]; then
  echo "Opcion no valida."; exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "AVISO: no encuentro Node. Instalalo con: brew install node (sin Node la oficina 3D no se mueve)."
fi

mkdir -p "$repo/.claude"
f="$repo/.claude/settings.local.json"
[ -f "$f" ] && cp "$f" "$f.bak"
plugin_json="$(printf '%s' "$plugin" | sed 's/\\/\\\\/g; s/"/\\"/g')"
cat > "$f" <<EOF
{
  "extraKnownMarketplaces": {
    "agent-office": { "source": { "source": "directory", "path": "$plugin_json" }, "autoUpdate": false }
  },
  "enabledPlugins": { "agent-office@agent-office": true },
  "env": {
    "AGENT_OFFICE_AUTOSTART": "0",
    "AGENT_OFFICE_USER": "$n"$extra
  }
}
EOF

cat > "$repo/CLAUDE.local.md" <<EOF
# Quien usa este computador

- Persona: **$n** ($c).
- Responde por: $r.
- Trata sus pedidos como suyos en el tablero (columna Pidio). Lo que sea de otra area, pide el va del responsable segun CLAUDE.md.
EOF

echo ""
echo "Listo. Este computador queda como $n."
if [ -n "$link" ]; then
  echo "Para VER la oficina abre una vez en el navegador:"
  echo "  $link"
fi
echo "Cierra y vuelve a abrir la sesion de Claude en esta carpeta para que tome los cambios."
