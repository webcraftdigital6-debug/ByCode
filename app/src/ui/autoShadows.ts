/**
 * Автоматические теневые заглушки для пустых слотов динамических блоков.
 *
 * Динамические блоки (список, словарь, тернарный оператор) добавляют слоты
 * на ходу, и их новые поля оказываются пустыми. Тень-заглушка заполняет такой
 * слот типовым значением, чтобы блок сразу выглядел целым и подсказывал, что
 * туда вписать. Помеченные тени (`AUTO_SHADOW_MARKER`) удаляются, если остались
 * без родителя, и не учитываются при подсчёте блоков в валидаторах.
 */
import * as Blockly from "blockly";

/** Метка теней, которые создаёт этот модуль (отличает их от теней из XML). */
export const AUTO_SHADOW_MARKER = "__auto_shadow_placeholder__";

/**
 * Возвращает спецификацию тени для пустого слота блока: `[тип, поле, значение]`.
 * `null` означает, что слот оставляем пустым.
 */
export function autoShadowSpec(
  type: string,
  inputName: unknown,
): [string, string, string] | null {
  if (typeof inputName !== "string") return null;
  if (type === "logic_ternary") {
    if (inputName === "THEN" || inputName === "ELSE")
      return ["text", "TEXT", ""];
    return null;
  }
  if (/^ADD\d+$/.test(inputName)) {
    if (type === "lists_create_with") return ["math_number", "NUM", "0"];
    if (type === "text_join") return ["text", "TEXT", ""];
    return null;
  }
  if (type !== "dict_create_with") return null;
  if (/^KEY\d+$/.test(inputName)) return ["text", "TEXT", "a"];
  if (/^VALUE\d+$/.test(inputName)) return ["math_number", "NUM", "1"];
  return null;
}

/** Переключается, пока идёт заполнение, чтобы не зациклиться на событиях. */
let ensuring = false;

/**
 * Заполняет пустые слоты подходящих блоков теневыми заглушками и убирает
 * осиротевшие. События Blockly на время отключаются, чтобы не порождать
 * лишние перерисовки и повторные вызовы.
 */
export function ensureInputShadows(ws: Blockly.Workspace): void {
  if (ensuring) return;
  ensuring = true;
  const eventsApi = (Blockly as any).Events;
  const hadEventsApi =
    eventsApi &&
    typeof eventsApi.disable === "function" &&
    typeof eventsApi.enable === "function";
  try {
    if (hadEventsApi) eventsApi.disable();
    const cleanupOrphanAutoShadows = () => {
      const all = ws.getAllBlocks(false);
      for (const b of all) {
        const anyB = b as any;
        const isShadow =
          typeof anyB.isShadow === "function" ? anyB.isShadow() : false;
        if (!isShadow) continue;
        if (anyB.data !== AUTO_SHADOW_MARKER) continue;
        const parent =
          typeof anyB.getParent === "function" ? anyB.getParent() : null;
        if (parent) continue;
        try {
          b.dispose(false);
        } catch {}
      }
    };

    cleanupOrphanAutoShadows();

    const blocks = ws.getAllBlocks(false);
    for (const b of blocks) {
      const t = (b as any).type;

      const inputList = (b as any).inputList as Blockly.Input[] | undefined;
      if (!Array.isArray(inputList)) continue;
      for (const input of inputList) {
        const spec = autoShadowSpec(t, (input as any)?.name);
        if (!spec) continue;
        const [shadowType, shadowFieldName, shadowFieldValue] = spec;
        const conn = (input as any)?.connection as Blockly.Connection | null;
        if (!conn || typeof (conn as any).targetBlock !== "function") continue;
        if ((conn as any).targetBlock()) continue;
        const shadow = ws.newBlock(shadowType) as any;
        if (typeof shadow.setShadow === "function") shadow.setShadow(true);
        shadow.data = AUTO_SHADOW_MARKER;
        if (
          typeof shadow.setFieldValue === "function" &&
          shadowFieldName &&
          shadowFieldValue !== null
        ) {
          shadow.setFieldValue(shadowFieldValue, shadowFieldName);
        }
        if (typeof shadow.initSvg === "function") shadow.initSvg();
        if (typeof shadow.render === "function") shadow.render();
        const outConn = shadow.outputConnection as Blockly.Connection | null;
        if (outConn && typeof outConn.connect === "function") {
          outConn.connect(conn);
        }
      }
    }
  } catch {
  } finally {
    if (hadEventsApi) eventsApi.enable();
    ensuring = false;
  }
}
