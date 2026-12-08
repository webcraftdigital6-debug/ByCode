import { describe, it, expect, vi } from "vitest";

/**
 * `apiUrl` собирает адрес API: без базы (dev, свой домен) путь остаётся
 * относительным, с базой (сборка для GitHub Pages) — абсолютным.
 */
async function loadApi(base: string | undefined) {
  vi.resetModules();
  if (base === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = base;
  return import("../src/api");
}

describe("apiUrl", () => {
  it("без API_BASE_URL возвращает путь без изменений", async () => {
    const { apiUrl, API_BASE } = await loadApi(undefined);
    expect(API_BASE).toBe("");
    expect(apiUrl("/api/auth/me")).toBe("/api/auth/me");
  });

  it("с API_BASE_URL добавляет базу к пути", async () => {
    const { apiUrl } = await loadApi("https://bycode.onrender.com");
    expect(apiUrl("/api/auth/me")).toBe(
      "https://bycode.onrender.com/api/auth/me",
    );
  });

  it("не дублирует слэш между базой и путём", async () => {
    const { apiUrl } = await loadApi("https://bycode.onrender.com/");
    expect(apiUrl("/api/progress")).toBe(
      "https://bycode.onrender.com/api/progress",
    );
  });

  it("добавляет слэш к пути без ведущего слэша", async () => {
    const { apiUrl } = await loadApi("https://bycode.onrender.com");
    expect(apiUrl("api/feedback")).toBe(
      "https://bycode.onrender.com/api/feedback",
    );
  });
});
