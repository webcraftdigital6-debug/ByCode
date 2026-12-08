/**
 * Регресс задачи 16 (`logic_ternary_task`).
 *
 * Переменная answer по условию должна остаться без значения: тогда
 * `answer == null` истинно и третья строка вывода — NO VALUE. Если ученик
 * добавил «присвоить answer = 0», сравнение с «ничто» становится ложным,
 * выводится HAS VALUE, и решение не должно засчитываться. В этом случае
 * валидатор обязан вернуть понятное пояснение, а не общий текст подсказки.
 */
import { describe, it, expect, beforeEach } from "vitest";
import * as Blockly from "blockly";
import { tasks } from "../src/tasks";

function fillOutput(lines: string[]) {
  document.body.innerHTML = `<div id="output">${lines
    .map((l) => `<p>${l}</p>`)
    .join("")}</div>`;
}

const num = (n: number) => ({
  block: { type: "math_number", fields: { NUM: n } },
});
const text = (s: string) => ({ shadow: { type: "text", fields: { TEXT: s } } });
const getV = (name: string) => ({
  block: { type: "variables_get", fields: { VAR: { name } } },
});

/** Три тернарных выбора из условия задачи. */
function ternaryRows() {
  return [
    {
      type: "add_text",
      inputs: {
        TEXT: {
          block: {
            type: "logic_ternary",
            inputs: {
              IF: {
                block: {
                  type: "logic_compare",
                  fields: { OP: "GT" },
                  inputs: { A: num(7), B: num(3) },
                },
              },
              THEN: text("MORE"),
              ELSE: text("LESS"),
            },
          },
        },
      },
    },
    {
      type: "add_text",
      inputs: {
        TEXT: {
          block: {
            type: "logic_ternary",
            inputs: {
              IF: {
                block: {
                  type: "text_isEmpty",
                  inputs: { VALUE: text("") },
                },
              },
              THEN: text("EMPTY"),
              ELSE: text("NOT EMPTY"),
            },
          },
        },
      },
    },
    {
      type: "add_text",
      inputs: {
        TEXT: {
          block: {
            type: "logic_ternary",
            inputs: {
              IF: {
                block: {
                  type: "logic_compare",
                  fields: { OP: "EQ" },
                  inputs: {
                    A: getV("answer"),
                    B: { block: { type: "logic_null" } },
                  },
                },
              },
              THEN: text("NO VALUE"),
              ELSE: text("HAS VALUE"),
            },
          },
        },
      },
    },
  ];
}

function workspace(withAssignment: boolean): Blockly.Workspace {
  const ws = new Blockly.Workspace();
  const blocks: unknown[] = [];
  if (withAssignment) {
    blocks.push({
      type: "variables_set",
      fields: { VAR: { name: "answer" } },
      inputs: { VALUE: num(0) },
    });
  }
  blocks.push(...ternaryRows());
  Blockly.serialization.workspaces.load(
    { blocks: { languageVersion: 0, blocks } } as never,
    ws,
  );
  return ws;
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("задача 16: переменная answer без значения", () => {
  it("каноническое решение без «присвоить» даёт 3 звезды", async () => {
    fillOutput(["MORE", "EMPTY", "NO VALUE"]);
    const res = await tasks["logic_ternary_task"].validate(
      workspace(false) as never,
      ["MORE", "EMPTY", "NO VALUE"],
      "ru",
    );
    expect(res.ok).toBe(true);
    expect(res.stars).toBe(3);
  });

  it("«присвоить answer = 0» не засчитывается и объясняет причину", async () => {
    fillOutput(["MORE", "EMPTY", "HAS VALUE"]);
    const res = await tasks["logic_ternary_task"].validate(
      workspace(true) as never,
      ["MORE", "EMPTY", "HAS VALUE"],
      "ru",
    );
    expect(res.ok).toBe(false);
    expect(res.stars).toBe(0);
    expect(res.message).toContain("присвоить answer");
    expect(res.message).toContain("NO VALUE");
  });
});
