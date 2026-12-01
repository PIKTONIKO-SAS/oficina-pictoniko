# Prospección y base de correos con Composio

Pedido por: Pic · Fecha: 2026-12-01 · Estado: Esperando tu «va»
Lee: [[web-pictoniko]] · regla 7 de la oficina (datos de prospectos)

## 1. Qué es Composio (y qué no)

- Es un **puente**: conecta a Claude con 2.000+ apps (Gmail, HubSpot, Apollo, Hunter, Google Maps…) desde una sola conexión MCP.
- **No trae correos propios.** Los correos salen de las apps de prospección que conectes a través de él (Apollo, Hunter, etc.).
- Plan gratis: $0, hasta 3 personas, 10.000 acciones al mes, $2 de crédito una vez. Google Maps y las herramientas «Instant» se cobran aparte en créditos (desde $0,01 por llamada). El plan Standard ($18 por persona/mes) aún no está disponible.
- Seguridad: empresa con SOC 2 e ISO 27001. Ojo: guarda los accesos a todas las apps que conectes. En el plan gratis **no** hay Firewall ni «cero retención de datos». Conectar solo lo necesario.

## 2. Herramientas de prospección que Composio ya tiene (verificado en su catálogo)

| Para qué | App |
|---|---|
| Buscar empresas y cargos, sacar correos | Apollo, People Data Labs, Prospeo, Findymail |
| Correo a partir del dominio de una empresa | Hunter, Dropcontact |
| Verificar que el correo existe (evita rebotes) | ZeroBounce, NeverBounce, Hunter |
| Encontrar agencias locales | Google Maps, Apify, Firecrawl, Exa |
| Guardar la base y el seguimiento | HubSpot (CRM gratis), Google Sheets |
| Enviar correo en frío por secuencias | Instantly, Lemlist |
| Newsletter (solo a quien aceptó) | Brevo, Mailchimp |

Cada app tiene su propio plan y créditos [pendiente: confirmar precios vigentes de Apollo y Hunter antes de pagar].

## 3. A quién buscar (sale de la web de PICTONIKO)

**A. Agencias (white label)**
- Agencias de publicidad, BTL, digitales y de marketing con equipos al límite o que venden SEO sin tenerlo.
- Cargos: director/a general, director/a de cuentas, director/a creativo/a, head of operations.
- Zonas: Colombia primero; luego LATAM, España y EE. UU. hispano (nearshore).
- Mensaje: «tu equipo detrás de escena», 0 contacto con su cliente, NDA, módulos On-Demand / Capacity / Project Partner.

**B. Marcas (Brand Transformation y Search Authority)**
- Foco: **fintech y banca**, **e-commerce**.
- Secundario: médico y farmacéutico, estética, automotriz (salud y estética: publicidad regulada, cero promesas médicas).
- Cargos: CEO, CMO, director/a o líder de marketing, líder de unidad de negocio.
- Disparadores para priorizar: fusión o adquisición, nuevo CEO/CMO, lanzamiento de vertical o producto, migración de web, caída de visibilidad.

## 4. Cómo funcionaría

1. Claude busca empresas por sector, país y tamaño (Apollo / Google Maps).
2. Saca decisores y correo de trabajo (Apollo / Hunter).
3. Verifica cada correo (ZeroBounce o Hunter).
4. Lo guarda en la base (HubSpot o Sheets) con fuente, fecha y segmento.
5. `comercial-inteligencia` arma ficha de los más prometedores.
6. `redactor` + `revisor` escriben la secuencia; **Pic aprueba** antes de enviar.

## 5. Reglas legales y de entregabilidad (importante)

- En Colombia (Ley 1581 de 2012) el nombre + correo de una persona es dato personal. Usar solo **correos de trabajo públicos o de empresa**, decir quién escribe y por qué, y dar **opción clara de darse de baja** que se respete. Nada de datos personales privados (regla 7). [pendiente: validar con abogado antes de campañas grandes]
- Para España/UE aplica el RGPD: más estricto.
- **No** subir listas en frío a Mailchimp o Brevo: sus normas lo prohíben y cierran la cuenta. Ellos son para la newsletter de quien aceptó.
- Enviar en frío desde un **dominio secundario** (p. ej. pictoniko.co o similar) calentado, no desde pictoniko.com, para no quemar el correo principal.
- Volumen bajo y personalizado (decenas al día, no miles). No sacar datos de LinkedIn con scraping: va contra sus normas.

## 6. Pasos para arrancar

1. Pic crea la cuenta gratis en Composio (mejor con Google). Contraseña y códigos los pone Pic.
2. Pic pega aquí la URL o el comando MCP que da Composio → revisión de seguridad → se conecta a Claude.
3. Crear cuenta en Apollo (gratis) y conectarla en Composio.
4. Prueba chica: 20 agencias de Colombia + 20 fintech/e-commerce, verificadas, en una hoja.
5. Con eso, decidir si se paga algún plan.
