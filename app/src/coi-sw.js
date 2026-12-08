/* Service worker: добавляет COOP/COEP к ответам.
 *
 * GitHub Pages не умеет отдавать собственные заголовки, а без COOP/COEP
 * браузер не даёт SharedArrayBuffer (синхронный input() и отладчик).
 * Заголовки добавляются ко всем ответам, которые проходят через worker.
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // Служебный запрос devtools — отдаём как есть
  if (request.cache === "only-if-cached" && request.mode !== "same-origin") {
    return;
  }
  event.respondWith(
    fetch(request).then((response) => {
      // Непрозрачный ответ (no-cors, редирект) изменить нельзя
      if (response.status === 0) return response;
      const headers = new Headers(response.headers);
      headers.set("Cross-Origin-Embedder-Policy", "require-corp");
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Cross-Origin-Resource-Policy", "cross-origin");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }),
  );
});
