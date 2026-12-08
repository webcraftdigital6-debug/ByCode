/**
 * Регресс (ui): плашка «✓ Решение добавлено на поле справа» живёт в
 * #taskSolutionOffer и не должна переноситься на другие задачи —
 * setActiveTask обязан очищать контейнер при любом переходе.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as Blockly from "blockly";

import { setActiveTask } from "../src/tasks";
import { showSolution } from "../src/ui/solutions";
import { countNonShadowBlocks } from "../src/workspaceUtils";

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("смена задачи и предложение решения", () => {
  it("setActiveTask очищает #taskSolutionOffer", () => {
    document.body.innerHTML = `
      <div id="taskSolutionOffer">
        <button disabled>✓ Решение добавлено на поле справа</button>
      </div>`;

    setActiveTask("hello_world");
    expect(document.getElementById("taskSolutionOffer")?.innerHTML).toBe("");

    // и при повторном переходе — тоже
    document.getElementById("taskSolutionOffer")!.innerHTML = "<b>остаток</b>";
    setActiveTask("add_2_7");
    expect(document.getElementById("taskSolutionOffer")?.innerHTML).toBe("");
  });

  it("setActiveTask подставляет критерий ★★★ конкретной задачи в #taskStarsCriteriaOptimal", () => {
    document.body.innerHTML = `
      <div id="taskSidebar">
        <div class="task-desc"></div>
        <li id="taskStarsCriteriaOptimal"></li>
      </div>`;

    setActiveTask("loop_while_count");
    expect(document.getElementById("taskStarsCriteriaOptimal")?.textContent).toContain(
      "★★★ — цикл «пока», сравнение и «увеличить на 1»",
    );

    setActiveTask("hello_world");
    expect(document.getElementById("taskStarsCriteriaOptimal")?.textContent).toBe(
      "★★★ — использована конструкция из условия без лишних блоков",
    );
  });

  it("showSolution вставляет эталон отключёнными блоками и не увеличивает countNonShadowBlocks", async () => {
    const ws = new Blockly.Workspace();
    Blockly.common.setMainWorkspace(ws);
    Blockly.serialization.blocks.append({ type: "add_text" } as never, ws);
    expect(countNonShadowBlocks(ws)).toBe(1);

    const xml = fs.readFileSync(
      path.resolve(__dirname, "../../solutions/add_2_7.xml"),
      "utf-8",
    );
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true, text: async () => xml } as Response);

    try {
      const ok = await showSolution("add_2_7");
      expect(ok).toBe(true);
      // Блоки эталона добавлены на поле, но отключены: счётчик блоков ученика не вырос
      expect(ws.getAllBlocks(false).length).toBeGreaterThan(1);
      expect(countNonShadowBlocks(ws)).toBe(1);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
