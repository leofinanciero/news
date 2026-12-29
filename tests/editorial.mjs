import assert from "node:assert/strict";
import test from "node:test";
import { isNewsArticle } from "../app/api/news/editorial.ts";

test("excluye fichas de precios y listados sin eliminar cobertura económica", () => {
  for (const title of [
    "CITIGROUP GLOBAL MARKETS FUNDING LUXEMBOURG (2AA1) Bond Price and Quote",
    "Bitcoin price today",
    "Convert 100 USD to MXN",
    "Mexico Standing Desk Market Size, Trends and Forecast to 2035",
    "Dólar hoy: 19.42",
    "Live scores: all games",
  ])
    assert.equal(isNewsArticle({ title, source: "Medio" }), false, title);

  for (const title of [
    "El dólar sube frente al peso tras el anuncio de Banxico",
    "Bitcoin price today: Bitcoin falls after US jobs data",
    "US stocks rise in their final, abbreviated day of trading for the year",
  ])
    assert.equal(isNewsArticle({ title, source: "Medio" }), true, title);
});

test("acepta publicaciones de X que reportan hechos y excluye perfiles y promociones", () => {
  for (const title of [
    "Danielle Smith (@ABDanielleSmith)",
    "Reposts by Maya Averbuch (@mayaaverbuch)",
    "HOO ELSE BUT RYAN DUNN 🪣",
    "Join us for a live seminar on why the Fed cut rates",
    "One good bitcoin habit to take into next year",
  ])
    assert.equal(isNewsArticle({ title, source: "X" }), false, title);

  assert.equal(
    isNewsArticle({
      title:
        "Cuba's state-run newspaper confirmed that US military strikes hit facilities at the port",
      source: "X",
    }),
    true,
  );
});
