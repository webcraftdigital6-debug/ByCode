/**
 * Генерация Python-кода для списков.
 *
 * Штатные генераторы Blockly добавляют в код служебные функции
 * first_index/last_index и lists_sort с lambda. Для учебных задач это лишний
 * шум: проверяем, что остаются обычные выражения Python.
 */
import { describe, it, expect } from "vitest";
import * as Blockly from "blockly";
import { pythonGenerator } from "blockly/python";
import { forBlock as pyForBlock } from "../src/generators/python";

// Регистрируем переопределения так же, как это делает index.ts.
Object.assign(pythonGenerator.forBlock, pyForBlock);

const strLit = (t: string) => ({ shadow: { type: "text", fields: { TEXT: t } } });
const getVar = (name: string) => ({
  block: { type: "variables_get", fields: { VAR: { name } } },
});

/** Напечатать значение выражения (add_text = «вывести …»). */
const printValue = (value: unknown) => ({
  type: "add_text",
  inputs: { TEXT: value },
});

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
  expect(code).not.toMatch(/^def /m);
  expect(code).not.toContain("lambda");
  expect(code).not.toContain("isinstance");
}

describe("Python: списки без служебных функций", () => {
  it("позиция элемента: list.index() вместо first_index", () => {
    const code = codeFor([
      printValue({
        block: {
          type: "lists_indexOf",
          fields: { END: "FIRST" },
          inputs: { VALUE: getVar("items"), FIND: strLit("b") },
        },
      }),
    ]);

    expect(code).toContain("print((items.index('b') + 1 if 'b' in items else 0))");
    expectNoHelpers(code);
  });

  it("позиция последнего вхождения: тоже без last_index", () => {
    const code = codeFor([
      printValue({
        block: {
          type: "lists_indexOf",
          fields: { END: "LAST" },
          inputs: { VALUE: getVar("items"), FIND: strLit("b") },
        },
      }),
    ]);

    expect(code).toContain(
      "print((len(items) - items[::-1].index('b') + 1 if 'b' in items else 0))"
    );
    expectNoHelpers(code);
  });

  it("взять элемент по найденной позиции: без int() и повторной функции", () => {
    const code = codeFor([
      printValue({
        block: {
          type: "lists_getIndex",
          fields: { MODE: "GET", WHERE: "FROM_START" },
          inputs: {
            VALUE: getVar("items"),
            AT: {
              block: {
                type: "lists_indexOf",
                fields: { END: "FIRST" },
                inputs: { VALUE: getVar("items"), FIND: strLit("b") },
              },
            },
          },
        },
      }),
    ]);

    expect(code).toContain("print(items[(items.index('b') if 'b' in items else -1)])");
    expect(code).not.toMatch(/\bint\(/);
    expectNoHelpers(code);
  });

  it("последний элемент: [-1] вместо int(len(...) - 1)", () => {
    const code = codeFor([
      printValue({
        block: {
          type: "lists_getIndex",
          fields: { MODE: "GET", WHERE: "FROM_START" },
          inputs: {
            VALUE: getVar("items"),
            AT: {
              block: {
                type: "lists_length",
                inputs: { VALUE: getVar("items") },
              },
            },
          },
        },
      }),
    ]);

    expect(code).toContain("print(items[-1])");
    expect(code).not.toMatch(/\bint\(/);
    expectNoHelpers(code);
  });

  it("сортировка: sorted(...) вместо lists_sort с lambda", () => {
    const setSorted = (type: string, direction: string) => ({
      type: "variables_set",
      fields: { VAR: { name: "result" } },
      inputs: {
        VALUE: {
          block: {
            type: "lists_sort",
            fields: { TYPE: type, DIRECTION: direction },
            inputs: { LIST: getVar("items") },
          },
        },
      },
    });

    const ascending = codeFor([setSorted("NUMERIC", "1")]);
    expect(ascending).toContain("result = sorted(items)");
    expectNoHelpers(ascending);

    const descending = codeFor([setSorted("IGNORE_CASE", "-1")]);
    expect(descending).toContain("result = sorted(items, key=str.lower, reverse=True)");
    expectNoHelpers(descending);
  });

  it("случайный элемент: random.choice / pop без функции-обёртки", () => {
    const get = codeFor([
      printValue({
        block: {
          type: "lists_getIndex",
          fields: { MODE: "GET", WHERE: "RANDOM" },
          inputs: { VALUE: getVar("items") },
        },
      }),
    ]);
    expect(get).toContain("import random");
    expect(get).toContain("print(random.choice(items))");
    expectNoHelpers(get);

    const remove = codeFor([
      {
        type: "lists_getIndex",
        fields: { MODE: "GET_REMOVE", WHERE: "RANDOM" },
        inputs: { VALUE: getVar("items") },
      },
    ]);
    expect(remove).toContain("items.pop(random.randrange(len(items)))");
    expectNoHelpers(remove);
  });
});
