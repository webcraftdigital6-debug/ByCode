/**
 * Негативные тесты привязки к именам переменных.
 *
 * Валидатор засчитывает задачу только тогда, когда ученик завёл переменные,
 * названные в условии. Раньше подходили любые имена (или даже просто вывод
 * нужного числа), поэтому «обходные» решения проходили проверку.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as Blockly from "blockly";
import { tasks } from "../src/tasks";
import type { TaskId } from "../src/tasks";

const num = (n: number) => ({ block: { type: "math_number", fields: { NUM: n } } });
const getV = (name: string) => ({
  block: { type: "variables_get", fields: { VAR: { name } } },
});
const setV = (name: string, value: unknown) => ({
  type: "variables_set",
  fields: { VAR: { name } },
  inputs: { VALUE: value },
});
const setNum = (name: string, n: number) => setV(name, num(n));
const printB = () => ({ type: "add_text" });
const getTop = (name: string) => ({ type: "variables_get", fields: { VAR: { name } } });
const changeB = (name: string, delta: number) => ({
  type: "math_change",
  fields: { VAR: { name } },
  inputs: { DELTA: num(delta) },
});
const compareTop = (op: string, left: unknown, right: unknown) => ({
  type: "logic_compare",
  fields: { OP: op },
  inputs: { A: left, B: right },
});

type NegativeRow = {
  id: TaskId;
  output: string[];
  blocks: unknown[];
};

/** Решения с «чужими» именами: вывод правильный, конструкция — нет. */
const rows: NegativeRow[] = [
  {
    id: "var_my_age",
    output: ["10"],
    blocks: [setNum("age", 10), getTop("age"), printB()],
  },
  {
    id: "calc_sum",
    output: ["30"],
    blocks: [
      setNum("x", 10),
      setNum("y", 20),
      setV("z", {
        block: {
          type: "math_arithmetic",
          fields: { OP: "ADD" },
          inputs: { A: getV("x"), B: getV("y") },
        },
      }),
      getTop("z"),
      printB(),
    ],
  },
  {
    id: "inc_counter",
    output: ["1"],
    blocks: [setNum("count", 0), changeB("count", 1), getTop("count"), printB()],
  },
  {
    id: "discount_calc",
    output: ["80"],
    blocks: [setNum("p", 100), setNum("d", 20), getTop("p"), getTop("d"), printB()],
  },
  {
    id: "first_condition",
    output: ["The weather is warm"],
    blocks: [
      setNum("temp", 25),
      getTop("temp"),
      {
        type: "controls_if",
        inputs: {
          IF0: { block: compareTop("GT", getV("temp"), num(0)) },
          DO0: { block: printB() },
        },
      },
    ],
  },
  {
    id: "even_or_odd",
    output: ["The number is even"],
    blocks: [
      setNum("n", 10),
      getTop("n"),
      {
        type: "controls_if",
        inputs: {
          IF0: {
            block: {
              type: "math_number_property",
              fields: { PROPERTY: "EVEN" },
              inputs: { NUMBER_TO_CHECK: getV("n") },
            },
          },
          DO0: { block: printB() },
        },
      },
    ],
  },
  {
    id: "time_of_day",
    output: ["Good afternoon"],
    blocks: [setNum("h", 14), getTop("h"), printB()],
  },
  {
    id: "guess_game",
    output: ["Загаданное число больше!", "Поздравляем! Вы угадали число!"],
    blocks: [
      setNum("s", 6),
      setV("g", { block: { type: "py_input_number" } }),
      {
        type: "controls_whileUntil",
        fields: { MODE: "WHILE" },
        inputs: {
          BOOL: {
            block: {
              type: "logic_compare",
              fields: { OP: "NEQ" },
              inputs: { A: getV("g"), B: getV("s") },
            },
          },
          DO: {
            block: {
              type: "controls_if",
              inputs: {
                IF0: { block: compareTop("LT", getV("g"), getV("s")) },
                DO0: { block: printB() },
              },
            },
          },
        },
      },
    ],
  },
];

function fillOutput(lines: string[]) {
  const out = document.getElementById("output") as HTMLDivElement;
  out.innerHTML = lines.map((l) => `<p>${l}</p>`).join("");
}

beforeAll(() => {
  document.body.innerHTML = `<div id="output"></div>`;
});

describe("имена переменных привязаны к условию задачи", () => {
  it.each(rows.map((r) => r.id))("%s: чужие имена не засчитываются", async (id) => {
    const row = rows.find((r) => r.id === id)!;
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(
      { blocks: { languageVersion: 0, blocks: row.blocks } } as never,
      ws,
    );
    fillOutput(row.output);

    const res = await tasks[id].validate(ws as never, row.output, "ru");
    expect(res.ok, `${id}: решение с другими именами не должно засчитываться`).toBe(false);
  });
});
