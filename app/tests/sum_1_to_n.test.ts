/**
 * Регрессионные тесты задачи 21 (sum_1_to_n).
 *
 * Главный сценарий — порядок блоков из подсказки: сначала n, затем sum = 0.
 * Раньше валидатор брал последнее присвоенное число и принимал 0 за n,
 * поэтому верное решение с выводом 15 не проходило проверку.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as Blockly from "blockly";
import { javascriptGenerator } from "blockly/javascript";
import { forBlock as jsForBlock } from "../src/generators/javascript";
import { tasks } from "../src/tasks";

Object.assign(javascriptGenerator.forBlock, jsForBlock);

const num = (n: number) => ({ block: { type: "math_number", fields: { NUM: n } } });
const getV = (name: string) => ({
  block: { type: "variables_get", fields: { VAR: { name } } },
});
const setV = (name: string, value: unknown, next?: unknown) => ({
  type: "variables_set",
  fields: { VAR: { name } },
  inputs: { VALUE: value },
  ...(next ? { next: { block: next } } : {}),
});

/** Решение из подсказки: n = 5, sum = 0, цикл 1..n, sum += i, печать sum. */
const solutionJson = {
  blocks: {
    languageVersion: 0,
    blocks: [
      setV(
        "n",
        num(5),
        setV(
          "sum",
          num(0),
          {
            type: "controls_for",
            fields: { VAR: { name: "i" } },
            inputs: {
              FROM: num(1),
              TO: getV("n"),
              BY: num(1),
              DO: {
                block: {
                  type: "math_change",
                  fields: { VAR: { name: "sum" } },
                  inputs: { DELTA: getV("i") },
                },
              },
            },
            next: {
              block: {
                type: "add_text",
                inputs: { TEXT: getV("sum") },
              },
            },
          },
        ),
      ),
    ],
  },
};

/** Только вывод 15 без цикла и накопителя — конструкция не изучена. */
const outputOnlyJson = {
  blocks: {
    languageVersion: 0,
    blocks: [
      setV(
        "n",
        num(5),
        setV(
          "sum",
          num(0),
          {
            type: "add_text",
            inputs: {
              TEXT: { block: { type: "text", fields: { TEXT: "15" } } },
            },
          },
        ),
      ),
    ],
  },
};

function fillOutput(lines: string[]) {
  const out = document.getElementById("output") as HTMLDivElement;
  out.innerHTML = lines.map((l) => `<p>${l}</p>`).join("");
}

function buildWorkspace(json: unknown): Blockly.Workspace {
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(json as never, ws);
  return ws;
}

function runCode(ws: Blockly.Workspace): string[] {
  const code = javascriptGenerator.workspaceToCode(ws);
  const logs: string[] = [];
  const orig = console.log;
  console.log = (...args: unknown[]) => logs.push(args.map(String).join(" "));
  try {
    eval(code);
  } finally {
    console.log = orig;
  }
  return logs;
}

beforeAll(() => {
  document.body.innerHTML = `<div id="output"></div>`;
});

describe("task sum_1_to_n (Сумма чисел)", () => {
  it("порядок «n, затем sum = 0»: вывод 15, ok и 3 звезды", async () => {
    const ws = buildWorkspace(solutionJson);
    const logs = runCode(ws);
    expect(logs).toEqual(["15"]);

    fillOutput(logs);
    const res = await tasks["sum_1_to_n"].validate(ws as never, logs, "ru");
    expect(res.ok).toBe(true);
    expect(res.stars).toBe(3);
  });

  it("третье число после sum не подменяет границу n", async () => {
    // limit = 100 идёт последним: старый валидатор принял бы 100 за n
    // и ждал 5050 вместо 15.
    const json = JSON.parse(JSON.stringify(solutionJson));
    json.blocks.blocks.push(setV("limit", num(100)));
    const ws = buildWorkspace(json);
    const logs = runCode(ws);

    fillOutput(logs);
    const res = await tasks["sum_1_to_n"].validate(ws as never, logs, "ru");
    expect(res.ok).toBe(true);
    expect(res.stars).toBe(3);
  });

  it("один вывод 15 без цикла и накопителя не засчитывается", async () => {
    const ws = buildWorkspace(outputOnlyJson);

    fillOutput(["15"]);
    const res = await tasks["sum_1_to_n"].validate(ws as never, ["15"], "ru");
    expect(res.ok).toBe(false);
  });
});
