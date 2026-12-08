/**
 * Эталонные решения: показываются ученику только ПОСЛЕ верного
 * решения задачи («сравни с оптимальным»). Решения лежат в
 * ./solutions/<taskId>.xml рядом со страницей (копируются webpack'ом из solutions/).
 *
 * Приниципы:
 * - решение недоступно до solve: кнопка появляется в фидбеке задачи
 *   только при ok=true;
 * - загрузка не затирает работу ученика: блоки решения ставятся
 *   рядом (смещение по X), а не вместо.
 */

import * as Blockly from "blockly";
import { getAppLang } from "../localization";
import { isSolvedLocal } from "../progressSync";
import type { TaskId } from "../tasks";

function t(ru: string, en: string): string {
  return getAppLang() === "ru" ? ru : en;
}

/**
 * Загружает ли файл решения для задачи (HEAD-проверка не нужна —
 * просто пробуем fetch, 404 трактуем как «решения нет»).
 */
export async function hasSolution(taskId: TaskId): Promise<boolean> {
  try {
    const res = await fetch(`./solutions/${taskId}.xml`, {
      credentials: "omit",
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Показывает эталонное решение задачи: блоки добавляются на рабочее
 * поле справа от текущих (для сравнения), без затирания работы ученика.
 * Возвращает true при успехе.
 */
export async function showSolution(taskId: TaskId): Promise<boolean> {
  try {
    const res = await fetch(`./solutions/${taskId}.xml`, {
      credentials: "omit",
    });
    if (!res.ok) return false;
    const text = await res.text();

    const ws = Blockly.getMainWorkspace() as Blockly.WorkspaceSvg | null;
    if (!ws) return false;

    // Смещаем решение вправо от занятой области, чтобы не перекрыть
    // блоки ученика — сравнение «бок о бок»
    let offsetX = 40;
    try {
      const blocks = ws.getAllBlocks(false);
      for (const b of blocks) {
        const xy = b.getRelativeToSurfaceXY();
        const w = (b as unknown as { width?: number }).width ?? 100;
        offsetX = Math.max(offsetX, xy.x + w + 80);
      }
    } catch {
      /* дефолтное смещение */
    }

    const dom = Blockly.utils.xml.textToDom(text);
    // Парсим блоки и переносим со смещением, сохраняя взаимное положение
    // корневых блоков (например, определение функции и её вызовы).
    const kids = Array.from(dom.children || []);
    let baseX: number | null = null;
    let baseY: number | null = null;
    for (const kid of kids) {
      const el = kid as Element;
      if (el.tagName.toLowerCase() === "variables") continue;
      const xmlX = Number(el.getAttribute("x")) || 0;
      const xmlY = Number(el.getAttribute("y")) || 0;
      const block = Blockly.Xml.domToBlock(
        el,
        ws,
      ) as Blockly.BlockSvg;
      try {
        const xy = block.getRelativeToSurfaceXY();
        if (baseX === null) baseX = xmlX;
        if (baseY === null) baseY = xmlY;
        const targetX = offsetX + (xmlX - baseX);
        const targetY = 40 + (xmlY - baseY);
        block.moveBy(targetX - xy.x, targetY - xy.y);
        // Разворачиваем свёрнутые блоки для читаемости
        if (typeof block.setCollapsed === "function") block.setCollapsed(false);
        // Отключаем блоки эталона: они нужны для визуального сравнения и не
        // должны удваивать вывод при запуске или штрафовать счётчик блоков.
        const descendants =
          typeof block.getDescendants === "function"
            ? block.getDescendants(false)
            : [block];
        for (const desc of descendants) {
          if (typeof (desc as any).setDisabledReason === "function") {
            (desc as any).setDisabledReason(true, "reference_solution");
          } else if (typeof (desc as any).setEnabled === "function") {
            (desc as any).setEnabled(false);
          }
        }
      } catch {
        /* позиционирование не критично */
      }
    }
    // Показываем оба решения в кадре: иначе эталон может оказаться за
    // пределами видимой области, и ученик решит, что он не появился.
    try {
      if (typeof (ws as any).zoomToFit === "function") (ws as any).zoomToFit();
    } catch {
      /* изменение масштаба не критично */
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Рендерит кнопку «Сравнить с оптимальным» в переданный контейнер
 * фидбека задачи. Вызывается из tasks.ts при верном решении.
 */
export function mountSolutionOffer(
  container: HTMLElement,
  taskId: TaskId,
): void {
  container.innerHTML = "";
  if (!isSolvedLocal(taskId)) return; // защита: только после решения

  void hasSolution(taskId).then((ok) => {
    if (!ok) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn small primary solution-compare-btn";
    btn.textContent = t(
      "🔍 Сравнить с оптимальным решением",
      "🔍 Compare with the optimal solution",
    );
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const loaded = await showSolution(taskId);
      if (loaded) {
        btn.textContent = t(
          "✓ Решение добавлено на поле справа",
          "✓ Solution added on the right",
        );
      } else {
        btn.textContent = t(
          "Не удалось загрузить решение",
          "Could not load the solution",
        );
      }
    });
    container.appendChild(btn);
  });
}
