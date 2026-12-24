let pending = Promise.resolve();
async function show(link, origin, windowId) {
  const url = new URL(link);
  if (url.origin !== "https://news.google.com") return;
  const id = url.pathname.split("/").pop();
  if (!/^[\w-]{12,2048}$/.test(id)) return;
  let target = link;
  try {
    const response = await fetch(origin + "/api/image?id=" + id, {
      signal: AbortSignal.timeout(4000),
    });
    const data = await response.json();
    if (data.original?.startsWith("https://")) target = data.original;
  } catch {}
  const key = "reader-" + windowId;
  const tabId = (await chrome.storage.session.get(key))[key];
  if (tabId !== undefined) {
    try {
      await chrome.tabs.update(tabId, { url: target, active: true });
      return;
    } catch {}
  }
  const tab = await chrome.tabs.create({ url: target, windowId, active: true });
  await chrome.storage.session.set({ [key]: tab.id });
}
chrome.runtime.onMessage.addListener(({ link }, sender, reply) => {
  if (
    !sender.tab ||
    !["http://127.0.0.1:3000", "http://localhost:3000"].includes(sender.origin)
  )
    return;
  pending = pending
    .catch(() => {})
    .then(() => show(link, sender.origin, sender.tab.windowId));
  pending.then(
    () => reply(true),
    () => reply(false),
  );
  return true;
});
