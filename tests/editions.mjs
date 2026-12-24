import test from "node:test";
import assert from "node:assert/strict";
import { queries, initial, editions } from "../app/editions.ts";
test("La portada incluye noticias de México y mercados internacionales", () => {
  const feeds = queries(initial, "en", 0);
  assert.equal(feeds.length, 3);
  assert.match(feeds[0], /Mexico economy/);
  assert.match(feeds[1], /Banxico/);
  assert.match(feeds[2], /global markets/);
});
test("La selección de antigüedad se aplica a cada feed de portada", () => {
  for (const value of Object.keys(editions)) {
    const hl = value.split("/")[1];
    for (const q of queries(initial, hl, 30)) assert.ok(q.endsWith("when:30d"));
  }
});
test("Las sugerencias se adaptan al idioma y las consultas personalizadas se respetan", () => {
  assert.deepEqual(queries("Ciencia", "en", 0), ["science when:1h", "science"]);
  assert.deepEqual(queries("Ciencia", "fr", 1), [
    "sciences when:1h",
    "sciences when:1d",
  ]);
  assert.deepEqual(queries("F1 when:3d", "en", 0), ["F1 when:3d"]);
});
