/**
 * Генерация Python-кода для цикла «по … от … до … с шагом …».
 *
 * Штатный генератор Blockly при переменной в границе добавляет в код
 * функции upRange/downRange и условие выбора направления. Для учебных
 * задач это лишний шум: проверяем, что остаётся обычный range(...).
 */
import { describe, it, expect } from "vitest";
import * as Blockly from "blockly";
import { pythonGenerator } from "blockly/python";
import { forBlock as pyForBlock } from "../src/generators/python";

// Регистрируем переопределения так же, как это делает index.ts.
Object.assign(pythonGenerator.forBlock, pyForBlock);

const num = (n: number) => ({
  block: { type: "math_number", fields: { NUM: n } },
});
const getV = (name: string) => ({
  block: { type: "variables_get", fields: { VAR: { name } } },
});

/** Цикл «по i от from до to с шагом by», внутри — «увеличить sum на i». */
function loop(from: unknown, to: unknown, by: unknown) {
  return {
    type: "controls_for",
    fields: { VAR: { name: "i" } },
    inputs: {
      FROM: from,
      TO: to,
      BY: by,
      DO: {
        block: {
          type: "math_change",
          fields: { VAR: { name: "sum" } },
          inputs: { DELTA: getV("i") },
        },
      },
    },
  };
}

function codeFor(blocks: unknown[]): string {
  const ws = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks } } as never, ws);
    return pythonGenerator.workspaceToCode(ws);
  } finally {
    ws.dispose();
  }
}

function expectNoHelpers(code: string) {
  expect(code).not.toContain("upRange");
  expect(code).not.toContain("downRange");
  expect(code).not.toMatch(/^def /m);
}

describe("Python: цикл «по» без служебных функций", () => {
  it("граница-переменная: for i in range(1, n + 1)", () => {
    const code = codeFor([
      {
        type: "variables_set",
        fields: { VAR: { name: "n" } },
        inputs: { VALUE: num(5) },
      },
      {
        type: "variables_set",
        fields: { VAR: { name: "sum" } },
        inputs: { VALUE: num(0) },
      },
      loop(num(1), getV("n"), num(1)),
      { type: "add_text", inputs: { TEXT: getV("sum") } },
    ]);

    expect(code).toContain("for i in range(1, n + 1):");
    expectNoHelpers(code);
  });

  it("постоянные границы: range учитывает конец включительно", () => {
    const code = codeFor([loop(num(0), num(10), num(1))]);
    expect(code).toContain("for i in range(0, 11):");
    expectNoHelpers(code);
  });

  it("обратный счёт: отрицательный шаг range", () => {
    const code = codeFor([loop(num(10), num(0), num(1))]);
    expect(code).toContain("for i in range(10, -1, -1):");
    expectNoHelpers(code);
  });

  it("шаг 2: range(1, 11, 2)", () => {
    const code = codeFor([loop(num(1), num(10), num(2))]);
    expect(code).toContain("for i in range(1, 11, 2):");
    expectNoHelpers(code);
  });

  it("шаг-переменная: abs(step), без функций-генераторов", () => {
    const code = codeFor([loop(num(1), getV("n"), getV("step"))]);
    expect(code).toContain("for i in range(1, n + 1, abs(step)):");
    expectNoHelpers(code);
  });
});
