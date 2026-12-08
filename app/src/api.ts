/**
 * Адрес API для фронтенда.
 *
 * В dev и при раздаче с того же домена, что и сервер, база пустая — запросы
 * идут по относительным путям. Сборка для GitHub Pages задаёт
 * `API_BASE_URL` (webpack DefinePlugin), и запросы уходят на сервер Render.
 */

declare const process: { env: { API_BASE_URL?: string } };

const RAW_BASE = process.env.API_BASE_URL ?? "";

/** База API без завершающего слэша; пустая строка — запросы на свой домен. */
export const API_BASE = RAW_BASE.replace(/\/+$/, "");

/** Полный адрес запроса к API. */
export function apiUrl(path: string): string {
  if (!API_BASE) return path;
  return `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}
