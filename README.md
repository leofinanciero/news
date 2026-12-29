# FlipNews

Usa Node.js 24 con npm. Desde la raíz del proyecto ejecuta

```sh
npm install
npm run dev
```

Abre http://127.0.0.1:3000. Busca un tema y pulsa + para guardarlo en Mis revistas. El globo cambia la edición del feed. La interfaz permanece en español. Los favoritos, la edición y el modo oscuro se guardan en este navegador.

## Proyecto

- `app/page.tsx` controla búsqueda, preferencias, orden y páginas de seis artículos.
- `components/Magazine.tsx` contiene TopicSearchBar, MagazineGrid, ArticleCard y ReaderModal.
- `app/layout.tsx` y `app/style.css` definen el diseño.
- `app/news.ts` define el tipo Article.
- `app/api/news/route.ts` gestiona HTTP, CORS y caché.
- `app/api/news/rss.ts` limpia el XML y elimina duplicados.
- `tests/rss.mjs` contiene las pruebas del parser.

## API y límites

`GET /api/news?topic=Ciencia&hl=es-419&gl=MX` devuelve articles con title, source, date (milisegundos Unix o cero), link, summary e image. El enlace de Google News redirige al medio. Se admite un tema de hasta 120 caracteres. Los errores de parámetros devuelven 400 y los del proveedor 502. Caché RSS en memoria por proceso de 30 segundos y hasta cien consultas. El parámetro sort=featured conserva la prioridad de los feeds y el orden predeterminado es cronológico descendente. Destacados conserva el orden del RSS.

## Imágenes y navegación

Se necesita internet. Si falta el resumen, el lector lo indica. No hay extracción de texto completo ni claves de API.

- `components/Magazine.tsx` comprueba que el navegador pueda decodificar la imagen de cada noticia visible. El orden es RSS, metadatos del medio, imagen libre relacionada y finalmente portada tipográfica.
- `app/api/image/route.ts` guarda los resultados durante siete minutos. Con el parámetro id resuelve el identificador del enlace RSS de Google News. El formato de esa redirección puede cambiar. Con title, topic y lang busca una ilustración mediante la API de Wikipedia.
- `app/api/image/photos.ts` extrae Open Graph o Twitter Cards del HTML inicial. Admite HTTPS en IPv4 pública con hasta tres redirecciones del medio. Algunos medios bloquean las consultas o requieren JavaScript. La imagen editorial elegida por el medio puede ser genérica.
- Las imágenes alternativas se identifican como ilustrativas y enlazan desde el lector a la ficha de Wikimedia Commons con el autor y la licencia. Las imágenes de los medios conservan los derechos de sus titulares.
- El cambio de página usa View Transitions con giro y sombra, una animación alternativa en navegadores sin esa API y cambio inmediato con movimiento reducido.

Ejecuta `npm test` para probar el RSS y la extracción de imágenes. Para producción usa `npm run build` y después `npm start`.

## Hojear la revista

Desliza hacia la izquierda sobre la revista para avanzar y hacia la derecha para volver. En un trackpad usa dos dedos. El desplazamiento vertical, el zoom y los botones de página siguen disponibles.

`components/usePageTurn.ts` agrupa los eventos de inercia del trackpad y evita abrir un artículo al terminar el gesto. La transición anima la vista completa en navegadores con View Transitions. Con movimiento reducido el cambio es inmediato.

La página siguiente empieza a descargar y decodificar sus imágenes mientras lees. Se mantienen montadas hasta tres páginas contiguas para reutilizar las fotos. Esto consume datos adicionales y no bloquea el cambio de página si una imagen sigue pendiente.

## Preferencias y actividad

El menú Aa cambia la tipografía, el tamaño de lectura (80–150 %) y permite pedir a Google News noticias de las últimas 24 horas, 7 o 30 días. Los filtros de fecha se aplican a las búsquedas. Leer después conserva las noticias guardadas. El botón de información muestra el resumen, el medio y la fecha. La aplicación agrega fuentes sin verificar por sí misma la veracidad del contenido.

Cada carga registra una visita, incluidas las recargas. En Vercel, Redis conserva el total mundial y los conteos diarios en UTC. GitHub Actions copia los agregados a `visits.json` en la rama `visits-history` una vez al día. En desarrollo sin Vercel el contador usa `.flipnews-visits`. El registro contiene solo totales, sin identificadores personales. Leídas cuenta enlaces distintos abiertos en este navegador, sin medir si se terminó de leer. La lista de lectura, el historial y las preferencias se guardan en localStorage.

Cada titular y el botón Leer en la fuente abren una pestaña independiente. Los controles de página aparecen arriba y abajo. Compartir permite elegir un canal sin publicar automáticamente. Para Instagram se puede copiar el enlace o elegir la aplicación si aparece en el menú del sistema.

## Ediciones y actualización

La portada abre Economía y finanzas de México y el mundo. La edición inicial es Estados Unidos en inglés y se respeta la edición guardada si existe. El globo permite elegir país e idioma. La interfaz sigue en español. Las sugerencias se adaptan a la edición y las búsquedas escritas se envían como las escribiste.

FlipNews consulta Google News RSS al abrir, al volver a la pestaña y cada minuto mientras esté visible. La publicación e indexación dependen de los medios y de Google. Si falla una actualización, se mantiene la última lista disponible. La portada combina noticias económicas mexicanas y globales del último día con peso mexicano y Banxico de los últimos siete días. El filtro de fecha reemplaza esos plazos. En otros temas se agrega una búsqueda de la última hora.
