if (location.port === "3000" && window === top) {
  document.addEventListener("flipnews-reader", (event) => {
    if (!chrome.runtime?.id || !navigator.userActivation.isActive) return;
    const link = event.detail;
    if (
      typeof link !== "string" ||
      !link.startsWith("https://news.google.com/rss/articles/")
    )
      return;
    event.preventDefault();
    chrome.runtime
      .sendMessage({ link })
      .catch(() =>
        alert("No se pudo abrir la pestaña de lectura. Recarga FlipNews."),
      );
  });
}
