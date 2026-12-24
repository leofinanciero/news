import { metadata, searches } from "../app/api/image/photos.ts";
import test from "node:test";
import assert from "node:assert/strict";
test("prioriza Open Graph y resuelve rutas relativas y entidades", () => {
  assert.equal(
    metadata(
      '<meta name="twitter:image" content="otra.jpg"><meta content="/foto.jpg?a=1&amp;b=2" property="og:image">',
      "https://medio.mx/nota",
    ),
    "https://medio.mx/foto.jpg?a=1&b=2",
  );
});
test("descarta protocolos inválidos y admite Twitter Cards", () => {
  assert.equal(
    metadata(
      '<meta property="og:image" content="data:text/html,test"><meta name="twitter:image" content="//cdn.mx/a.jpg">',
      "https://medio.mx/",
    ),
    "https://cdn.mx/a.jpg",
  );
  assert.equal(metadata("<title>Nota</title>", "https://medio.mx"), "");
});
test("busca primero por titular y deja el tópico para el final", () => {
  const terms = searches(
    "El cohete Starship de SpaceX despega",
    "Exploración espacial",
  );
  assert.match(terms[0], /Starship SpaceX/);
  assert.equal(terms.at(-1), "Exploración espacial");
});
