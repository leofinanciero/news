import { parseFeed } from "../app/api/news/rss.ts";
import assert from "node:assert/strict";
import test from "node:test";
test("deduplica, limpia y filtra enlaces", () => {
  const item = (t, url) =>
    `<item><title>${t} - Medio</title><source>Medio</source><link>${url}</link><description>&lt;b&gt;Texto&lt;/b&gt;</description></item>`;
  const rows = parseFeed(
    "<rss><channel>" +
      item("Café", "https://a.mx") +
      item("CAFE!", "https://b.mx") +
      item("Otro", "javascript:void(0)") +
      "</channel></rss>",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "Café");
  assert.equal(rows[0].summary, "Texto");
  assert.throws(() => parseFeed("<bad>"));
});

test("etiqueta publicaciones de X según el dominio de origen", () => {
  const rows = parseFeed(`
    <rss><channel>
      <item><title>Publicación - Twitter</title><source url="https://twitter.com">Twitter</source><link>https://news.google.com/rss/articles/abc</link></item>
      <item><title>Noticia sobre X - Medio</title><source url="https://medio.mx">Medio</source><link>https://medio.mx/noticia</link></item>
    </channel></rss>`);
  assert.deepEqual(
    rows.map(({ title, source }) => [title, source]),
    [
      ["Publicación", "X"],
      ["Noticia sobre X", "Medio"],
    ],
  );
});

test("excluye horarios de FlyTeam y páginas de seguimiento de vuelos", () => {
  const rows = parseFeed(`<rss><channel>
    <item><title>BJX–MID Route</title><source url="https://flyteam.jp">FlyTeam</source><link>https://news.google.com/rss/articles/fly</link></item>
    <item><title>Departures</title><source>Aeropuerto</source><link>https://example.com/flight_schedule/2027/08</link></item>
    <item><title>Airline cancels flights after storms</title><source>Medio</source><link>https://example.com/news</link></item>
  </channel></rss>`);
  assert.deepEqual(
    rows.map(({ title }) => title),
    ["Airline cancels flights after storms"],
  );
});
