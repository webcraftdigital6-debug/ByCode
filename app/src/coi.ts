/**
 * Изоляция страницы (COOP/COEP) на хостингах без собственных заголовков.
 *
 * GitHub Pages не отдаёт кастомные заголовки, а без COOP/COEP браузер не даёт
 * SharedArrayBuffer — ломаются синхронный `input()` и отладчик. Заголовки
 * добавляет service worker (`coi-sw.js`), после его установки страницу нужно
 * перезагрузить.
 */

/** Минимальный контракт `navigator.serviceWorker`. */
export interface CoiServiceWorker {
  register(url: string): Promise<unknown>;
  readonly controller: unknown;
  addEventListener(type: string, listener: () => void): void;
}

/** Окружение страницы; в тестах подменяется целиком. */
export interface CoiEnv {
  crossOriginIsolated: boolean;
  serviceWorker?: CoiServiceWorker;
  reload(): void;
}

/** true, когда страница перезагружается ради изоляции: `beforeunload` не должен мешать. */
export let isolationReloadPending = false;

function browserEnv(): CoiEnv {
  return {
    crossOriginIsolated: window.crossOriginIsolated === true,
    serviceWorker:
      typeof navigator !== "undefined" && "serviceWorker" in navigator
        ? (navigator.serviceWorker as unknown as CoiServiceWorker)
        : undefined,
    reload: () => window.location.reload(),
  };
}

/** Регистрирует service worker и перезагружает страницу, если она ещё не изолирована. */
export function ensureCrossOriginIsolated(env: CoiEnv = browserEnv()): void {
  if (env.crossOriginIsolated) return;
  const serviceWorker = env.serviceWorker;
  if (!serviceWorker) return;

  const reload = () => {
    isolationReloadPending = true;
    env.reload();
  };

  void serviceWorker
    .register("coi-sw.js")
    .then(() => {
      if (serviceWorker.controller) {
        reload();
        return;
      }
      serviceWorker.addEventListener("controllerchange", reload);
    })
    .catch((e: unknown) => {
      console.warn("Не удалось установить service worker для COOP/COEP", e);
    });
}
