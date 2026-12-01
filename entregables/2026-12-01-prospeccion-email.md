# Prospección y base de correos: Clay (y Composio como alternativa)

Pedido por: Pic · Fecha: 2026-12-01 · Estado: Esperando tu «va»
Lee: [[web-pictoniko]] · regla 7 de la oficina (datos de prospectos)

## 0. Clay (la herramienta que pidió Pic) — revisado en clay.com el 2026-12-01

**Qué es:** una hoja de cálculo con superpoderes para prospectar. Metes empresas o cargos, y Clay busca correos, teléfonos y datos de empresa en **150+ proveedores en cascada** (si uno no lo encuentra, prueba el siguiente) y los valida. Trae un agente de IA (Claygent) que investiga cada empresa en su web, y un enviador de correos en frío (Clay Sequencer).

**Se conecta a Claude:** tiene su propio MCP oficial (buscar personas, enriquecer, mandar a CRM o al enviador; hasta 1.000 resultados por búsqueda). También está en Composio. [pendiente: confirmar si el MCP funciona en el plan gratis]

**Precios (página oficial):**

| Plan | Precio | Créditos de datos/mes | Acciones/mes | Filas por tabla | Lo importante |
|---|---|---|---|---|---|
| Free | $0 | 100 | 500 | 200 | Cascada de proveedores, Claygent, Sequencer. Usuarios ilimitados |
| Launch | desde $185/mes | 2.500 | 15.000 | 50.000 | + teléfonos, señales (cambio de cargo), conexión con herramientas de envío |
| Growth | desde $495/mes | 6.000 | 40.000 | — | + sincroniza con CRM, webhooks, señales de visitas web |
| Enterprise | a medida, anual | 100.000+ | 200.000+ | ilimitadas | SSO, API, estratega dedicado |

- **Créditos de datos** = comprar un dato (un correo, un teléfono). Desde $0,05 cada uno. Si no encuentra nada, no cobra. Se acumulan hasta 2x en Launch/Growth.
- **Acciones** = el trabajo de la plataforma (menos de $0,01 cada una). No se acumulan.
- Si usas tus propias claves (p. ej. de Apollo o Hunter) no gasta créditos de datos, solo acciones.
- Seguridad: SOC 2 Type II, ISO 27001 e ISO 42001, GDPR y CCPA (soporta bajas y listas de «no contactar»).

**Lectura para PICTONIKO**
- Lo mejor: la cascada (más correos encontrados que con un solo proveedor), la validación incluida y que Claygent puede leer la web de cada agencia o marca y detectar disparadores (nuevo CMO, nueva línea, migración web).
- El límite: el plan gratis (100 créditos, 200 filas) solo sirve para **una prueba chica**. Una base real pide Launch ($185/mes ≈ 740.000 COP [pendiente: tasa del día]).
- Cuántos correos salen de 100 créditos depende del proveedor que use cada búsqueda [pendiente: medirlo en la prueba].

**Recomendación:** empezar en **Clay Free** con la prueba de 40 prospectos (sección 6). Si encuentra correos válidos en más de la mitad, pasar a Launch. Si no, la ruta barata es Composio + Apollo + Hunter (secciones 1–2).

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

## Resultado de la prueba en Clay (2026-12-01)

Cuenta: «Pictoniko's Workspace», plan Free con 1.000 créditos de bienvenida. Gasto de la prueba: **80 créditos**.

| Segmento | Filtro en Clay | Personas encontradas | Con correo | Útiles para PICTONIKO |
|---|---|---|---|---|
| Agencias Colombia (publicidad + marketing, 11–200 empleados) | Fundador, dueño, socio, C-suite, director | 50 (de 73) | 35 de 37 procesadas (13 quedaron trabadas) | **16** decisores en 9 agencias |
| Fintech y banca Colombia (51–500 empleados) | CMO, director/gerente de mercadeo, head of marketing, marca | 17 | 11 (+1 por confirmar) | **11** en 7 empresas (+1 fintech que salió con las agencias) |

Lo que salió mal y cómo se corrige:
- **Globant** se coló en las agencias (una de ellas es «división de Globant»): unos 20 de los 50 eran de Globant. Hay que quitar esa empresa antes de buscar personas.
- Algunas «agencias» no lo eran (bolsas de empleo, fintech). Hay que revisar la lista de empresas antes de gastar créditos.
- El filtro de industria «Online and Mail Order Retail» casi no trajo e-commerce. Para e-commerce hay que buscar por descripción («tienda online», «e-commerce») o por lista de marcas.
- 13 filas se quedaron en «esperando otra columna». Hay que relanzarlas.

La base con nombres y correos está en `privado/prospectos/2026-12-01-prueba-clay.csv` (no se sube a GitHub).

**Lectura:** Clay encuentra correo de trabajo en casi todas las filas que procesa. El cuello de botella no son los correos: es **elegir bien las empresas**. Con 1.000 créditos de bienvenida alcanza para unas 700–800 personas más antes de decidir si se paga Launch. [pendiente: confirmar cuánto duran los créditos de bienvenida]

## Ampliación a 7 países (2026-12-01)

Países: Colombia, Chile, México, Ecuador, Guatemala, Costa Rica y España. Filtros nuevos: Globant excluido; agencias solo si su descripción dice «agencia» o «agency»; e-commerce por descripción («ecommerce», «e-commerce», «tienda online») + industria retail.

**Base unida: 167 contactos con correo de trabajo** (227 filas leídas → 172 con correo → 167 tras quitar ruido y duplicados).

| Segmento | Contactos |
|---|---|
| Agencias (white label) · Colombia | 16 |
| Agencias (white label) · LATAM (Chile, México, Ecuador, Guatemala) | 36 |
| Agencias (white label) · España | 33 |
| Marcas fintech / banca | 44 |
| Marcas e-commerce / retail | 38 |

Por país: España 69 · Chile 33 · México 32 · Colombia 28 · Ecuador 5. Guatemala y Costa Rica casi sin datos en Clay.

**Dónde está:**
- Base completa (CSV y Excel) y los 4 originales de Clay: `E:\PCTNK\BASES DE DATOS` (disco Toshiba).
- Copia en `privado/prospectos/2026-12-01-base-prospectos-pictoniko.csv` (no se sube a GitHub).
- Scripts para repetir la unión y el Excel: `herramientas/bases-de-datos/`.

**Límites aprendidos:**
- El plan gratis solo deja usar **50 filas por tabla**. Hay que trabajar en tablas de máximo 50 (en Colombia quedaron 52 decisores bloqueados).
- A veces «Run 50 rows» solo procesa las primeras 10: hay que revisar el % de cada tabla y relanzar.
- Créditos: quedan unos 680 de los 1.000 de bienvenida [pendiente: confirmar saldo exacto en Clay].

## 6. Pasos para arrancar

1. Pic crea la cuenta gratis en Clay (mejor con Google). Contraseña y códigos los pone Pic.
2. Conectar el MCP de Clay a Claude, con revisión de seguridad antes.
3. Prueba chica: 20 agencias de Colombia + 20 fintech/e-commerce, verificadas, en una tabla de Clay.
4. Con el resultado, decidir: Clay Launch, o la ruta Composio + Apollo + Hunter.
