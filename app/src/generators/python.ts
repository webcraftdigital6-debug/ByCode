/**
 * @license
 * Copyright 2023 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { Order as PythonOrder } from "blockly/python";
import * as Blockly from "blockly/core";
import { collectJoinParts } from "./textJoin";
import { collectDictPairs } from "./dictPairs";
import { dictGuardIssue } from "./dictGuard";

type BlockGenerator = (
  block: Blockly.Block,
  generator: Blockly.CodeGenerator
) => string | [string, number];
export const forBlock: Record<string, BlockGenerator> = Object.create(null);
// Экспортируем генераторы кода для наших кастомных блоков (Python),
// но не регистрируем их в Blockly напрямую: регистрация делается в index.ts.

// Штатный генератор Blockly оборачивает прибавление в проверку
// isinstance(..., Number) и добавляет «from numbers import Number», из-за чего
// в коде задачи появляется две лишние строки. В JS/Lua/PHP тот же блок — одна
// операция, здесь тоже. Цена: без «присвоить sum = 0» Python падает с явной
// TypeError вместо молчаливого старта с нуля.
forBlock["math_change"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const varName = generator.getVariableName(block.getFieldValue("VAR"));
  const delta = generator.valueToCode(block, "DELTA", PythonOrder.ADDITIVE) || "0";
  return `${varName} += ${delta}\n`;
};

// Штатный генератор даёт ''.join([str(x) for x in [...]]) — генератор
// списка со циклом для новичка непонятен. Склеиваем через +, не-литералы
// оборачиваем в str().
forBlock["text_join"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const parts = collectJoinParts(block, generator, PythonOrder.NONE).map((part) =>
    part.isLiteral ? part.code : `str(${part.code})`
  );
  if (parts.length === 0) return ["''", PythonOrder.ATOMIC];
  if (parts.length === 1) return [parts[0], PythonOrder.ATOMIC];
  return [parts.join(" + "), PythonOrder.ADDITIVE];
};

forBlock["add_text"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const text = generator.valueToCode(block, "TEXT", PythonOrder.NONE) || "''";
  const color = generator.valueToCode(block, "COLOR", PythonOrder.NONE) || "";
  if (color && (color as string).trim && (color as string).trim().length > 0) {
    return `print_colored(${text}, ${color})\n`;
  }
  return `print(${text})\n`;
};

// Штатный генератор Blockly для цикла «по» с переменной в границе добавляет
// в код две служебные функции upRange/downRange и сложное условие выбора
// направления — новичку это непонятно. Генерируем обычный range(...):
// для переменной в конце цикла считаем, что счёт идёт вверх (как во всех
// учебных задачах), постоянные границы учитывают направление.
forBlock["controls_for"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const varName = generator.getVariableName(block.getFieldValue("VAR"));
  const from = generator.valueToCode(block, "FROM", PythonOrder.NONE) || "0";
  const to = generator.valueToCode(block, "TO", PythonOrder.NONE) || "0";
  const by = generator.valueToCode(block, "BY", PythonOrder.NONE) || "1";
  const body = generator.addLoopTrap(generator.statementToCode(block, "DO"), block) || "  pass\n";

  const fromNum = Number(from);
  const toNum = Number(to);
  const byNum = Number(by);
  const allNumeric = Number.isFinite(fromNum) && Number.isFinite(toNum) && Number.isFinite(byNum);

  let args: string;
  if (allNumeric) {
    const step = Math.abs(byNum);
    if (fromNum <= toNum) {
      args = `${fromNum}, ${toNum + 1}`;
      if (step !== 1) args += `, ${step}`;
    } else {
      args = `${fromNum}, ${toNum - 1}, -${step}`;
    }
  } else {
    // Граница — выражение: печатаем простой счёт вверх.
    args = `${from}, ${to} + 1`;
    const step = Number.isFinite(byNum) && byNum > 0 ? String(byNum) : `abs(${by})`;
    if (step !== "1") args += `, ${step}`;
  }

  return `for ${varName} in range(${args}):\n${body}`;
};

// ===== Списки (Python) =====
// Штатные генераторы Blockly для поиска позиции и сортировки добавляют в код
// служебные функции (first_index/last_index, lists_sort с lambda). Для новичка
// это лишний шум, поэтому генерируем обычные выражения Python.

type PythonGeneratorApi = Blockly.CodeGenerator & {
  getAdjustedInt: (
    block: Blockly.Block,
    atId: string,
    delta?: number,
    negate?: boolean
  ) => string | number;
};

/**
 * Код позиции элемента в списке через `list.index()`.
 * `zeroBased` выбирает основание индекса: Blockly считает позиции с 1,
 * а Python — с 0. Если элемент не найден, возвращается 0 (или -1).
 */
function listIndexOfCode(
  block: Blockly.Block,
  generator: Blockly.CodeGenerator,
  zeroBased: boolean
): string {
  const list = generator.valueToCode(block, "VALUE", PythonOrder.MEMBER) || "[]";
  const item = generator.valueToCode(block, "FIND", PythonOrder.NONE) || "''";
  const notFound = zeroBased ? "-1" : "0";
  const offset = zeroBased ? "" : " + 1";

  if (block.getFieldValue("END") === "LAST") {
    const last = `len(${list}) - ${list}[::-1].index(${item})`;
    return `(${last}${offset} if ${item} in ${list} else ${notFound})`;
  }
  return `(${list}.index(${item})${offset} if ${item} in ${list} else ${notFound})`;
}

// «позиция элемента»: вместо функции first_index — одно выражение.
forBlock["lists_indexOf"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const oneBased = !!(block.workspace.options as { oneBasedIndex?: boolean }).oneBasedIndex;
  return [listIndexOfCode(block, generator, !oneBased), PythonOrder.CONDITIONAL];
};

// «взять элемент» / «взять и удалить» / «удалить»: если позиция пришла из
// «позиции элемента», используем list.index() напрямую, без int(...).
forBlock["lists_getIndex"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const mode = block.getFieldValue("MODE") || "GET";
  const where = block.getFieldValue("WHERE") || "FROM_START";
  const list =
    generator.valueToCode(
      block,
      "VALUE",
      where === "RANDOM" ? PythonOrder.NONE : PythonOrder.MEMBER
    ) || "[]";

  const atBlock =
    typeof block.getInputTargetBlock === "function" ? block.getInputTargetBlock("AT") : null;
  if (where === "FROM_START" && atBlock && (atBlock as Blockly.Block).type === "lists_indexOf") {
    const index = listIndexOfCode(atBlock as Blockly.Block, generator, true);
    if (mode === "GET") return [`${list}[${index}]`, PythonOrder.MEMBER];
    if (mode === "GET_REMOVE") {
      return [`${list}.pop(${index})`, PythonOrder.FUNCTION_CALL];
    }
    if (mode === "REMOVE") return `${list}.pop(${index})\n`;
  }

  // «взять … с начала, номер = длина списка» — это последний элемент.
  // Штатный генератор превращает такую позицию в int(len(list) - 1),
  // поэтому пишем короткое [-1].
  if (where === "FROM_START" && atBlock && (atBlock as Blockly.Block).type === "lists_length") {
    const atList =
      generator.valueToCode(atBlock as Blockly.Block, "VALUE", PythonOrder.NONE) || "[]";
    if (atList === list) {
      if (mode === "GET") return [`${list}[-1]`, PythonOrder.MEMBER];
      if (mode === "GET_REMOVE") {
        return [`${list}.pop()`, PythonOrder.FUNCTION_CALL];
      }
      if (mode === "REMOVE") return `${list}.pop()\n`;
    }
  }

  const py = generator as PythonGeneratorApi;
  switch (where) {
    case "FIRST":
      if (mode === "GET") return [`${list}[0]`, PythonOrder.MEMBER];
      if (mode === "GET_REMOVE") {
        return [`${list}.pop(0)`, PythonOrder.FUNCTION_CALL];
      }
      if (mode === "REMOVE") return `${list}.pop(0)\n`;
      break;
    case "LAST":
      if (mode === "GET") return [`${list}[-1]`, PythonOrder.MEMBER];
      if (mode === "GET_REMOVE") {
        return [`${list}.pop()`, PythonOrder.FUNCTION_CALL];
      }
      if (mode === "REMOVE") return `${list}.pop()\n`;
      break;
    case "FROM_START": {
      const at = py.getAdjustedInt(block, "AT");
      if (mode === "GET") return [`${list}[${at}]`, PythonOrder.MEMBER];
      if (mode === "GET_REMOVE") {
        return [`${list}.pop(${at})`, PythonOrder.FUNCTION_CALL];
      }
      if (mode === "REMOVE") return `${list}.pop(${at})\n`;
      break;
    }
    case "FROM_END": {
      const at = py.getAdjustedInt(block, "AT", 1, true);
      if (mode === "GET") return [`${list}[${at}]`, PythonOrder.MEMBER];
      if (mode === "GET_REMOVE") {
        return [`${list}.pop(${at})`, PythonOrder.FUNCTION_CALL];
      }
      if (mode === "REMOVE") return `${list}.pop(${at})\n`;
      break;
    }
    case "RANDOM": {
      (
        generator as unknown as { definitions_: Record<string, string> }
      ).definitions_.import_random = "import random";
      if (mode === "GET") return [`random.choice(${list})`, PythonOrder.FUNCTION_CALL];
      // Вместо функции lists_remove_random_item — одно действие.
      const item = `${list}.pop(random.randrange(len(${list})))`;
      if (mode === "GET_REMOVE") return [item, PythonOrder.FUNCTION_CALL];
      if (mode === "REMOVE") return `${item}\n`;
      break;
    }
  }
  throw new Error(`Unhandled combination (lists_getIndex): ${mode}/${where}`);
};

// «отсортировать список»: sorted(...) с человеческим key вместо функции
// lists_sort с вложенным try_float и словарём из lambda.
forBlock["lists_sort"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const list = generator.valueToCode(block, "LIST", PythonOrder.NONE) || "[]";
  const type = block.getFieldValue("TYPE") || "NUMERIC";
  const reverse = block.getFieldValue("DIRECTION") === "-1";
  const args = [list];
  if (type === "IGNORE_CASE") args.push("key=str.lower");
  if (reverse) args.push("reverse=True");
  return [`sorted(${args.join(", ")})`, PythonOrder.FUNCTION_CALL];
};

// Генератор для блока angle_demo (Python)
forBlock["angle_demo"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const angleStr = block.getFieldValue("ANGLE");
  const angle = angleStr ? Number(angleStr) : 0;
  const code = `print('Angle: ' + str(${angle}))\n`;
  return code;
};

// Генератор для блока-выражения angle_value (Python)
forBlock["angle_value"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const angleStr = block.getFieldValue("ANGLE");
  const angle = angleStr ? Number(angleStr) : 0;
  // Возвращаем код и порядок операций (атомарное значение)
  return [String(angle), PythonOrder.ATOMIC];
};

// ===== Словарные блоки (Python) =====
forBlock["dict_create"] = function (_block: Blockly.Block, _generator: Blockly.CodeGenerator) {
  return ["{}", PythonOrder.ATOMIC];
};

// `{ключ: значение, ...}` — ровно та форма, с которой начинается глава про
// словари в учебниках, а не «пустой dict, потом запись по ключу».
forBlock["dict_create_with"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const pairs = collectDictPairs(block, generator, PythonOrder.NONE);
  if (pairs.length === 0) return ["{}", PythonOrder.ATOMIC];
  const body = pairs.map((pair) => `${pair.key}: ${pair.value}`).join(", ");
  return [`{${body}}`, PythonOrder.ATOMIC];
};

forBlock["dict_set"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const issue = dictGuardIssue(block);
  if (issue) return `# ${issue}\n`;
  const dict = generator.valueToCode(block, "DICT", PythonOrder.NONE) || "{}";
  const key = generator.valueToCode(block, "KEY", PythonOrder.NONE) || "''";
  const value = generator.valueToCode(block, "VALUE", PythonOrder.NONE) || "None";
  const code = `${dict}[${key}] = ${value}\n`;
  return code;
};

forBlock["dict_get"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  if (dictGuardIssue(block)) return ["None", PythonOrder.ATOMIC];
  const dict = generator.valueToCode(block, "DICT", PythonOrder.NONE) || "{}";
  const key = generator.valueToCode(block, "KEY", PythonOrder.NONE) || "''";
  const code = `${dict}[${key}]`;
  return [code, PythonOrder.ATOMIC];
};

forBlock["dict_has_key"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  if (dictGuardIssue(block)) return ["False", PythonOrder.ATOMIC];
  const key = generator.valueToCode(block, "KEY", PythonOrder.NONE) || "''";
  const dict = generator.valueToCode(block, "DICT", PythonOrder.NONE) || "{}";
  const code = `${key} in ${dict}`;
  return [code, PythonOrder.RELATIONAL];
};

// Генератор для блока bitmap_demo (Python)
forBlock["bitmap_demo"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  const bitmapData = String(block.getFieldValue("FIELDNAME") || "");
  const code = `print('Bitmap data: ' + ${JSON.stringify(bitmapData)})\n`;
  return code;
};

// Генератор для блока date_value (Python)
forBlock["date_value"] = function (block: Blockly.Block, _generator: Blockly.CodeGenerator) {
  const value = String(block.getFieldValue("DATE") ?? "");
  return [JSON.stringify(value), PythonOrder.ATOMIC];
};

// Генератор для блока slider_value (Python)
forBlock["slider_value"] = function (block: Blockly.Block, _generator: Blockly.CodeGenerator) {
  const v = Number(block.getFieldValue("SLIDER") ?? 0);
  return [String(v), PythonOrder.ATOMIC];
};

forBlock["hsv_colour_value"] = function (block: Blockly.Block, _generator: Blockly.CodeGenerator) {
  const v = String(block.getFieldValue("COLOUR") ?? "#000000");
  return [JSON.stringify(v), PythonOrder.ATOMIC];
};

// Генератор для блока py_input (Python)
forBlock["py_input"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  // Поле подсказки удалено, возвращаем просто input()
  // Значение может использоваться как строка или число.
  // Для числовых контекстов пользователь может конвертировать значение самостоятельно,
  // либо использовать его напрямую как строку.
  return ["input()", PythonOrder.ATOMIC];
};

// Генератор для блока py_input_number (Python)
forBlock["py_input_number"] = function (block: Blockly.Block, generator: Blockly.CodeGenerator) {
  // Преобразуем ввод в число (float для универсальности)
  return ["float(input())", PythonOrder.ATOMIC];
};
