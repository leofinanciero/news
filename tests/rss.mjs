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
