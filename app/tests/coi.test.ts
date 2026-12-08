import { describe, it, expect, vi } from "vitest";

/**
 * На GitHub Pages страница не изолирована (нет COOP/COEP), поэтому их добавляет
 * service worker — после его установки страницу нужно перезагрузить.
 */
async function loadCoi() {
  vi.resetModules();
  return import("../src/coi");
}

function fakeSw(controller: unknown = null) {
  return {
    register: vi.fn().mockResolvedValue({}),
    controller,
    addEventListener: vi.fn(),
  };
}

describe("ensureCrossOriginIsolated", () => {
  it("не трогает service worker на изолированной странице", async () => {
    const { ensureCrossOriginIsolated } = await loadCoi();
    const serviceWorker = fakeSw();
    const reload = vi.fn();
    ensureCrossOriginIsolated({
      crossOriginIsolated: true,
      serviceWorker,
      reload,
    });
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it("регистрирует coi-sw.js относительным адресом", async () => {
    const { ensureCrossOriginIsolated } = await loadCoi();
    const serviceWorker = fakeSw();
    ensureCrossOriginIsolated({
      crossOriginIsolated: false,
      serviceWorker,
      reload: vi.fn(),
    });
    expect(serviceWorker.register).toHaveBeenCalledWith("coi-sw.js");
  });

  it("перезагружает страницу, когда service worker уже управляет ей", async () => {
    const coi = await loadCoi();
    const reload = vi.fn();
    coi.ensureCrossOriginIsolated({
      crossOriginIsolated: false,
      serviceWorker: fakeSw({}),
      reload,
    });
    await Promise.resolve();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(coi.isolationReloadPending).toBe(true);
  });

  it("перезагружает страницу по событию controllerchange", async () => {
    const { ensureCrossOriginIsolated } = await loadCoi();
    let onControllerChange: (() => void) | undefined;
    const serviceWorker = {
      register: vi.fn().mockResolvedValue({}),
      controller: null,
      addEventListener: (_type: string, listener: () => void) => {
        onControllerChange = listener;
      },
    };
    const reload = vi.fn();
    ensureCrossOriginIsolated({
      crossOriginIsolated: false,
      serviceWorker,
      reload,
    });
    await Promise.resolve();
    expect(reload).not.toHaveBeenCalled();
    onControllerChange?.();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("ничего не делает без поддержки service worker", async () => {
    const { ensureCrossOriginIsolated } = await loadCoi();
    const reload = vi.fn();
    ensureCrossOriginIsolated({
      crossOriginIsolated: false,
      serviceWorker: undefined,
      reload,
    });
    expect(reload).not.toHaveBeenCalled();
  });
});
