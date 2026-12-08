// Локализация статичных элементов панели задач: заголовки, кнопки и критерии
// звёзд. Строки берутся из глобального (window)._currentLocalizedStrings с
// фолбэком на inline RU/EN тексты. Инфоблоки под условием задачи рендерит
// справочник тем (ui/glossary.ts), поэтому здесь их локализации больше нет.
// Вынесено из index.ts.

/**
 * Извлекает критерий ★★★ из HTML-описания задачи, если он задан строкой
 * «★★★ — …» в конце условия.
 */
export function extractTaskThreeStarCriteria(descriptionHtml: string): string | null {
  const match = descriptionHtml.match(/★★★\s*[—–-]\s*([^<]+)/);
  if (!match) return null;
  const text = match[1].trim().replace(/\.$/, "");
  return text.length > 0 ? text : null;
}

/**
 * Обновляет строку критерия ★★★ в панели задач под текущую задачу:
 * если в описании есть свой критерий, показывает его, иначе — общий.
 */
export function updateTaskStarsCriteria(descriptionHtml: string, lang: "ru" | "en") {
  const optimalEl = document.getElementById("taskStarsCriteriaOptimal");
  if (!optimalEl) return;
  const t = (window as any)._currentLocalizedStrings;
  const specific = extractTaskThreeStarCriteria(descriptionHtml);
  const fallback =
    t?.StarsOptimal ||
    (lang === "ru"
      ? "использована конструкция из условия без лишних блоков"
      : "uses the required construct without extra blocks");
  (optimalEl as HTMLElement).textContent = `★★★ — ${specific || fallback}`;
}

export function localizeTaskSidebarStaticUI(lang: "ru" | "en") {
  const t = (window as any)._currentLocalizedStrings;

  const nextLabel =
    t?.NextTask || (lang === "ru" ? "Следующая задача" : "Next task");
  const prevLabel =
    t?.PrevTask || (lang === "ru" ? "Предыдущая задача" : "Previous task");
  const btn = document.getElementById("nextTaskBtn");
  if (btn) btn.textContent = `${nextLabel} →`;
  const prev = document.getElementById("prevTaskBtn");
  if (prev) prev.textContent = `← ${prevLabel}`;

  const solText = document.getElementById("taskSolutionBtnText");
  if (solText)
    (solText as HTMLElement).textContent = `ℹ️ ${
      t?.TaskSolutions || (lang === "ru" ? "Решение задач" : "Task Solutions")
    }`;

  const checkBtn = document.getElementById("checkTaskBtn");
  if (checkBtn)
    (checkBtn as HTMLElement).textContent =
      t?.CheckSolution ||
      (lang === "ru" ? "Проверить решение" : "Check solution");

  const hintSummary = document.getElementById("taskHintSummary");
  if (hintSummary)
    (hintSummary as HTMLElement).textContent =
      t?.TaskHintLabel || (lang === "ru" ? "Подсказка" : "Hint");

  const diffBasic = document.getElementById("taskDifficultyBasic");
  if (diffBasic)
    (diffBasic as HTMLElement).textContent =
      t?.TaskDifficultyBasic || (lang === "ru" ? "Основа" : "Basic");
  const diffFixbugs = document.getElementById("taskDifficultyFixbugs");
  if (diffFixbugs)
    (diffFixbugs as HTMLElement).textContent =
      t?.TaskDifficultyFixbugs ||
      (lang === "ru" ? "Найди ошибку" : "Find the Bug");
  const diffAdvanced = document.getElementById("taskDifficultyAdvanced");
  if (diffAdvanced)
    (diffAdvanced as HTMLElement).textContent =
      t?.TaskDifficultyAdvanced || (lang === "ru" ? "Продвинутый" : "Advanced");

  const criteriaLabel = document.getElementById("taskStarsCriteriaLabel");
  if (criteriaLabel) {
    (criteriaLabel as HTMLElement).textContent =
      t?.StarsCriteria ||
      (lang === "ru" ? "Критерии звёзд:" : "Stars criteria:");
  }
  const starsOptimal =
    t?.StarsOptimal ||
    (lang === "ru"
      ? "использована конструкция из условия без лишних блоков"
      : "uses the required construct without extra blocks");
  const starsGood =
    t?.StarsGood ||
    (lang === "ru"
      ? "верно, но есть лишние блоки или упущен приём из подсказки"
      : "correct, with extra blocks or a missing step from the hint");
  const starsCorrect =
    t?.StarsCorrect ||
    (lang === "ru" ? "вывод совпал с ожидаемым" : "output matches the expected result");
  const optimalEl = document.getElementById("taskStarsCriteriaOptimal");
  const descEl = document.querySelector("#taskSidebar .task-desc") as HTMLElement | null;
  const specificOptimal = descEl ? extractTaskThreeStarCriteria(descEl.innerHTML) : null;
  if (optimalEl)
    (optimalEl as HTMLElement).textContent = `★★★ — ${specificOptimal || starsOptimal}`;
  const goodEl = document.getElementById("taskStarsCriteriaGood");
  if (goodEl) (goodEl as HTMLElement).textContent = `★★ — ${starsGood}`;
  const correctEl = document.getElementById("taskStarsCriteriaCorrect");
  if (correctEl) (correctEl as HTMLElement).textContent = `★ — ${starsCorrect}`;

}
