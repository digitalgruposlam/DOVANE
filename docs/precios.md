# DOVANE — precios y fondo

Anotado el 8 de diciembre de 2026. La prueba sigue gratis: esto aplica cuando se cobre.

## Fondo

- Al año, sin promos: **$8,689 MXN** (Hostinger $1,800, .com $330, .com.mx $613, SerpAPI $5,946).
- Fondo por cualquier cosa: **$10,000 al año**. En dos años, **$20,000**.
- Google Play: **$25 USD una sola vez** (unos $496 MXN). No se renueva.
- Gemini: **$600 MXN** de créditos, una sola vez, de respaldo.
- SerpAPI en producción: plan de **$25 USD al mes**, **1,000 búsquedas**. Lo que no se usa no se acumula y el precio no baja.

Dólar usado en las cuentas: **$19.82 MXN**.

## Qué se cobra

De cada peso cobrado quedan cerca de **$0.82** después de comisión e IVA. Un Plus de $149 deja unos **$122**.

| Plan | Precio | Tokens al mes |
|---|---:|---:|
| Gratis | $0 | 20 |
| Plus | $149 | 120 |
| Pro | $229 | 200 |
| Recarga | $99 | 50 |

La recarga sale más cara por token que Plus, para que la suscripción convenga.

| Acción | Tokens |
|---|---:|
| Escanear y etiquetar una prenda | 1 |
| Armar outfit con VANE | 2 |
| Búsqueda de texto en Compras | 4 |
| Búsqueda por foto o look | 8 |
| Outfit manual, planificador, subir prenda sin IA | 0 |

El armario sigue disponible cuando se acaban los tokens. Los tokens del plan no se acumulan al mes siguiente. Las recargas sí se pueden acumular.

## Para que sea rentable

Con **10 personas en Plus** los 24 meses entran unos $29,300 netos. Menos el fondo de $20,000, quedan unos **$9,300** de ganancia.

Con **7** en Plus solo se recupera el fondo. Con **5**, a $149, no alcanza.

El plan de 1,000 búsquedas aguanta mientras Compras no se pase de ese cupo. Pro se queda en 200 tokens para no tener que subir SerpAPI a $75 USD.

## Prueba con 10 personas

Sin cobro, en Vercel y Render, sin Google Play.

Cada persona de prueba recibe **84 tokens, una sola vez**, guardados en su cuenta. El número del menú baja en el servidor: escanear 1, outfit de VANE 2, búsqueda de texto 4, búsqueda con foto 8. No se recargan. Si la llamada de IA falla, esos tokens se devuelven. Solo en la prueba, Compras se corta aunque queden tokens:

- **5 búsquedas de texto**, del tema que quieran.
- **1 búsqueda con foto.**

Esas 6 acciones gastan 28 tokens (5 × 4 y 1 × 8). Los otros **56** son para escanear la ropa y armar outfits con VANE: 50 prendas y unos 3 outfits. El armario, el outfit manual y el planificador no gastan.

Entre las 10 personas, ese tope son unas 140 a 180 búsquedas de SerpAPI, dentro de las 250 del plan gratis. Si las 10 suben las 50 fotos el mismo rato, la visión gratis se puede saturar. Repartidas en la semana, aguanta.
