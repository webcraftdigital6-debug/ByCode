/**
 * Кросс-доменный доступ к API: фронтенд на GitHub Pages ходит на сервер Render.
 * Проверяем preflight, заголовки CORS, CSRF-проверку Origin и флаги куки.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setup } from "./helpers.js";

const PAGES = "https://webcraftdigital6-debug.github.io";
const EVIL = "https://evil.example";
const CREDENTIALS = { email: "nobody@test.local", password: "secret123" };

let ctx;
beforeAll(async () => {
  ctx = await setup({ NODE_ENV: "production", CORS_ORIGIN: PAGES });
});
afterAll(async () => {
  await ctx.close();
});

describe("CORS", () => {
  it("preflight отвечает 204 и разрешает Origin фронтенда", async () => {
    const res = await ctx
      .raw("options", "/api/auth/login")
      .set("Origin", PAGES)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(PAGES);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
    expect(res.headers["access-control-allow-methods"]).toContain("POST");
    expect(res.headers["access-control-allow-headers"]).toMatch(
      /content-type/i,
    );
  });

  it("ответ с разрешённым Origin несёт ACAO, Vary и CORP", async () => {
    const res = await ctx
      .raw("get", "/api/auth/providers")
      .set("Origin", PAGES);
    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe(PAGES);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
    expect(res.headers["vary"]).toMatch(/Origin/i);
    expect(res.headers["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  it("чужому Origin разрешение не выдаётся", async () => {
    const res = await ctx.raw("get", "/api/auth/providers").set("Origin", EVIL);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("CSRF", () => {
  it("POST с разрешённым Origin доходит до маршрута", async () => {
    const res = await ctx
      .raw("post", "/api/auth/login")
      .set("Origin", PAGES)
      .send(CREDENTIALS);
    expect(res.status).toBe(401);
  });

  it("POST со своего origin доходит до маршрута", async () => {
    const { port } = ctx.server.address();
    const res = await ctx
      .raw("post", "/api/auth/login")
      .set("Origin", `http://127.0.0.1:${port}`)
      .send(CREDENTIALS);
    expect(res.status).toBe(401);
  });

  it("POST с чужим Origin отклоняется с 403", async () => {
    const res = await ctx
      .raw("post", "/api/auth/login")
      .set("Origin", EVIL)
      .send(CREDENTIALS);
    expect(res.status).toBe(403);
    expect(res.body.error).toBeTruthy();
  });

  it("POST без Origin (не браузерный клиент) не отклоняется", async () => {
    const res = await ctx.raw("post", "/api/auth/login").send(CREDENTIALS);
    expect(res.status).toBe(401);
  });

  it("GET с чужим Origin не блокируется", async () => {
    const res = await ctx.raw("get", "/api/auth/providers").set("Origin", EVIL);
    expect(res.status).toBe(200);
  });
});

describe("Сессионная кука в проде", () => {
  it("SameSite=None + Secure: сессия работает с GitHub Pages", async () => {
    const res = await ctx
      .raw("post", "/api/auth/register")
      .send({ email: `cors${Date.now()}@test.local`, password: "secret123" });
    expect(res.status).toBe(201);
    const raw = [].concat(res.headers["set-cookie"] || []).find((c) =>
      /^bc_sid=/.test(c),
    );
    expect(raw).toMatch(/SameSite=None/i);
    expect(raw).toMatch(/Secure/i);
  });
});
