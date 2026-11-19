/**
 * Автотени пустых слотов (ui/autoShadows.ts).
 *
 * Тернарный оператор «выбрать по ... | если истина ... | если ложь ...» имеет
 * два текстовых слота без значений по умолчанию. Без теней блок выглядит
 * «дырявым» и не совпадает с эталонным решением, где в эти слоты уже вставлены
 * поля «текст». Проверяем, что заглушки появляются сразу, а Boolean-условие
 * остаётся пустым.
 */
import { describe, it, expect } from "vitest";
import * as Blockly from "blockly";
import {
  AUTO_SHADOW_MARKER,
  autoShadowSpec,
  ensureInputShadows,
} from "../src/ui/autoShadows";

describe("autoShadowSpec для тернарного оператора", () => {
  it("даёт пустые поля «текст» для слотов «если истина» и «если ложь»", () => {
    expect(autoShadowSpec("logic_ternary", "THEN")).toEqual(["text", "TEXT", ""]);
    expect(autoShadowSpec("logic_ternary", "ELSE")).toEqual(["text", "TEXT", ""]);
  });

  it("оставляет условие (Boolean) пустым", () => {
    expect(autoShadowSpec("logic_ternary", "IF")).toBeNull();
  });
});

describe("ensureInputShadows для тернарного оператора", () => {
  it("заполняет THEN и ELSE тенями текста, а IF — нет", () => {
    const ws = new Blockly.Workspace();
    const block = ws.newBlock("logic_ternary");

    ensureInputShadows(ws);

    const thenBlock = block.getInput("THEN")?.connection?.targetBlock();
    const elseBlock = block.getInput("ELSE")?.connection?.targetBlock();
    const ifBlock = block.getInput("IF")?.connection?.targetBlock();

    expect(thenBlock?.type).toBe("text");
    expect(elseBlock?.type).toBe("text");
    expect(thenBlock?.isShadow()).toBe(true);
    expect(elseBlock?.isShadow()).toBe(true);
    expect(thenBlock?.data).toBe(AUTO_SHADOW_MARKER);
    expect(elseBlock?.data).toBe(AUTO_SHADOW_MARKER);
    expect(ifBlock).toBeNull();
  });
});