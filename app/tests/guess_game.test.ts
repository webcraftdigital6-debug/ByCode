/**
 * E2E-тесты задачи 58 (guess_game): эталон принимает ответы через input(),
 * выводит подсказки «больше/меньше» и поздравление после совпадения.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as Blockly from "blockly";
import { javascriptGenerator } from "blockly/javascript";
import { forBlock as jsForBlock } from "../src/generators/javascript";
import { tasks } from "../src/tasks";
import { INPUT_ANSWERS, makeInput } from "./interactive-input";

Object.assign(javascriptGenerator.forBlock, jsForBlock);

function fillOutput(lines: string[]) {
  const out = document.getElementById("output") as HTMLDivElement;
  out.innerHTML = lines.map((l) => `<p>${l}</p>`).join("");
}

function loadSolution(): Blockly.Workspace {
  const xmlPath = path.resolve(__dirname, "../../solutions/guess_game.xml");
  const xml = fs.readFileSync(xmlPath, "utf-8");
  const dom = Blockly.utils.xml.textToDom(xml);
  const ws = new Blockly.Workspace();
  Blockly.Xml.domToWorkspace(dom, ws);
  return ws;
}

function runCode(ws: Blockly.Workspace): string[] {
  const code = javascriptGenerator.workspaceToCode(ws);
  const logs: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const input = makeInput(INPUT_ANSWERS["guess_game"], (line) => logs.push(line));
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

describe("task guess_game (Игра «Угадай число»)", () => {
  it("эталон: ответы 3 → 9 → 6 дают подсказки и поздравление, 3 звезды", async () => {
    const ws = loadSolution();
    const logs = runCode(ws);
    expect(logs).toEqual([
      "> 3",
      "Загаданное число больше!",
      "> 9",
      "Загаданное число меньше!",
      "> 6",
      "Поздравляем! Вы угадали число!",
    ]);

    fillOutput(logs);
    const res = await tasks["guess_game"].validate(ws as never, logs, "ru");
    expect(res.ok).toBe(true);
    expect(res.stars).toBe(3);
  });

  it("один текст поздравления без ввода и цикла не засчитывается", async () => {
    const ws = new Blockly.Workspace();
    Blockly.serialization.blocks.append(
      {
        type: "add_text",
        inputs: {
          TEXT: {
            block: { type: "text", fields: { TEXT: "Поздравляем! Вы угадали число!" } },
          },
        },
      } as never,
      ws,
    );

    const lines = ["Загаданное число больше!", "Поздравляем! Вы угадали число!"];
    fillOutput(lines);
    const res = await tasks["guess_game"].validate(ws as never, lines, "ru");
    expect(res.ok).toBe(false);
  });
});
