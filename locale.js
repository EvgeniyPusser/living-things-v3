"use strict";

const SiteView = (() => {
  const dictionary = new Map(`
Living Things V3 — исследовательский стенд|Living Things V3 — research simulator
Living Things V3 — результаты экспериментов|Living Things V3 — experiment results
Несущая схема и варианты восстановления|Structural response and recovery options
Плоский стенд · квазистатика · синтетические параметры|2D truss · quasi-static mechanics · synthetic parameters
Разделы проекта|Project navigation
Симулятор|Simulator
Результаты и данные|Results and data
Параметры опыта|Experiment settings
Опыт|Experiment
Политика|Policy
Нагрузка, кН|Load, kN
Общий запас|Shared stock
Зерно|Seed
Случайные сбои|Random failures
Пропустить пакет шага 1|Drop the packet at step 1
Отказ монтажа X|Force X installation to fail
Разрешить замену C в опыте с обходом|Allow C replacement in the bypass experiment
Факторы опыта «Спасение и будущие варианты»|Factors for “Rescue and future options”
Обход Y|Bypass Y
Неопределённая нагрузка|Uncertain load
Пополнение|Resupply
Приоритет Y|Try Y first
Новый прогон|New run
Управление траекторией|Trajectory controls
Пуск|Play
Пауза|Pause
Шаг по политике|Step by policy
Шаг|Step
Ветка|Branch
Вмешательство|Intervention
Ответвить и выполнить|Branch and apply
Ослабление компонента ξ|Component weakening ξ
Ответвить и ослабить выбранный стержень|Branch and weaken selected member
Две ветви спасения|Compare two rescue branches
Карта объекта|Object map
Карта стержней и центров|Map of members and repair centres
Сплошная линия — установленный стержень, пунктир — склад или разрушение. Деформация показана с увеличением.|Solid lines show installed members. Dashed lines show spare or failed members. Deformation is exaggerated.
Компонент|Component
Измерения и действия|Measurements and actions
Достижимые варианты|Reachable options
Горизонт|Horizon
Поиск по физическому состоянию, с успешными операциями или принудительным отказом X. Верхняя оценка доступности при ограниченных наблюдениях.|Search uses the true physical state and assumes successful operations unless X is forced to fail. It gives an upper bound for a controller with limited observations.
Сравнение траекторий|Trajectory comparison
Вертикальное перемещение по модулю, мм. Пунктир — предел функции 0,62 мм. Обрыв линии означает потерю устойчивой схемы.|Absolute vertical displacement in mm. The dashed line marks the 0.62 mm service limit. A broken trace indicates loss of structural stability.
График перемещений по ветвям|Displacement plot by branch
Функция|Service
Запас, кН|Strength margin, kN
Общий ресурс|Shared stock
Схема|Load path
Случайные прогоны|Stochastic runs
500 реализаций на политику, шаги 0–8. Пропуск пакета 5%, успех операции 80%, отказ с побочным ущербом 5%.|500 runs per policy, steps 0–8. Packet loss 5%, operation success 80%, failure with secondary damage 5%.
Рассчитать частоты|Calculate frequencies
Нарушение функции|Service interruption
Потеря устойчивости|Loss of stability
Функция на шаге 8|In service at step 8
Спасение и будущие варианты|Rescue and future options
Раннее ослабление|Early weakening
Опасное усиление|Hazardous stiffening
Два центра|Two repair centres
Восстановление через обход|Recovery through a bypass
Скрытое снижение прочности|Hidden strength loss
Сборка из компонентов с паспортами|Assembly from documented components
Наблюдать|Observe
Защита C · локальный заряд|Protect C · local charge
Защита C · общий запас|Protect C · shared stock
Заживление C|Heal C
Удвоить жёсткость L|Double L stiffness
Установить обход X|Install bypass X
Установить обход Y|Install bypass Y
Заменить C на складе|Replace C from stock
Несовместимые заявки|Conflicting requests
Пассивный режим|Passive mode
Защита из локального запаса|Protect with local stock
Защита из общего запаса|Protect with shared stock
По датчику и доступным ресурсам|Respond to sensor and resources
Усилить L|Stiffen L
Центры согласуют заявки|Centres coordinate requests
Центры конфликтуют|Centres conflict
Без координации · A первым|Uncoordinated · A first
Без координации · B первым|Uncoordinated · B first
Установить обход при потере C|Install bypass after loss of C
Установлен|Installed
На складе|In stock
Разрушен|Failed
порт заблокирован|port blocked
Функция выполнена|In service
Схема устойчива · функция нарушена|Stable structure · out of service
Сборка без рабочей нагрузки|Assembly without working load
Да|Yes
Нет|No
Паспорт|Component passport
Стержень|Member
Происхождение|Provenance
Синтетический паспорт стенда|Synthetic test-bed passport
Роль|Role
Левый путь передачи нагрузки|Left load path
Правый путь передачи нагрузки|Right load path
Центральная опора|Central support
Запасной обход|Spare bypass
Обход из независимого комплекта|Bypass from an independent kit
Порты|Ports
Состояние|Condition
Длина / сечение|Length / cross-section
E · исходное / текущее / цель|E · baseline / current / target
f · исходное / текущее / цель|f · baseline / current / target
Повреждение|Damage
Осевое усилие|Axial force
Предыдущие ID|Previous IDs
Неопределённость|Uncertainty
Синтетические точечные значения|Synthetic point values
S-C · измерение / прогноз|S-C · reading / forecast
Отклонение|Residual
Центры|Centres
A ↔ B · радиус доступа 2 м · один общий рабочий слот|A ↔ B · reach 2 m · one shared work slot
Запас · общий / локальный / ремонт|Stock · shared / local / repair
Комплект для Y|Y kit
Текущая операция|Current operation
Просмотрено состояний|States explored
Функциональные классы|Service classes
Достижимые несущие схемы|Reachable load paths
Пример пути|Example sequence
Признак потери|Loss indicator
Путь исключён правилами стенда|Recovery ruled out by test-bed constraints
Есть допустимый путь в горизонте|A feasible path exists within the horizon
В выбранном горизонте пути нет|No path within the selected horizon
Запас ≥ 0,10 кН|Margin ≥ 0.10 kN
Запас < 0,10 кН|Margin < 0.10 kN
Исходная схема собрана|Initial structure assembled
Стержни зарегистрированы на складе|Members registered in stock
Потеря устойчивой несущей схемы|Loss of a stable load path
S-C: отклонение от прогноза|S-C: reading deviates from forecast
S-C: пакет пропущен|S-C: packet dropped
Внешний удар разрушил C и необратимо заблокировал его порт|External impact destroyed C and permanently blocked its port
Внешнее воздействие разрушило C, порт доступен для замены|External event destroyed C, but its port is available for replacement
Первое воздействие на C · ξ = 0,50|First impact on C · ξ = 0.50
Внешнее ослабление C|External weakening of C
Предел C снижен без изменения E|C strength limit reduced with E unchanged
Рост рабочей нагрузки|Working load increased
Операция завершилась без результата|Operation failed
Завершено|Completed
Запущено|Started
Когда сохранённый запас влияет на восстановление|When retained stock affects recovery
Восемь условий · 500 парных прогонов на условие|Eight conditions · 500 paired runs per condition
Доля конструкций с выполненной функцией|Share of structures in service
Второй удар происходит на шаге 3. Показан результат на выбранном шаге. Для обоих способов защиты используются одинаковые зёрна и одинаковая внешняя нагрузка в каждой паре.|The second impact occurs at step 3. Results are shown at the selected step. Both branches in each pair use the same seed and external load.
Проверка порядка ремонта|Repair priority check
При тех же трёх факторах обе политики сначала пробуют Y. В этом сравнении меняется только приоритет обхода.|With the same three factors enabled, both policies try Y first. Only bypass priority changes in this comparison.
Простой и потеря устойчивости|Downtime and loss of stability
Простой — среднее число шагов без функции с 3-го по 12-й включительно. В каждой ячейке сначала указан результат при сохранённом общем запасе.|Downtime is the mean number of steps out of service from step 3 to 12, inclusive. Each cell lists the retained-stock branch first.
Условие|Condition
Простой, шаги|Downtime, steps
Потери устойчивости из 500|Losses of stability out of 500
Что меняется между условиями|What changes across conditions
Обход Y.|Bypass Y.
Второй способ ремонта использует отдельный комплект. Монтаж занимает два шага. Политика выбирает X, если его можно запустить, и Y, если X недоступен. После установки одного обхода второй автоматически не запускается.|The second repair option uses a separate kit. Installation takes two steps. The policy tries X when it can start the job and Y when X is unavailable. Installing one bypass ends automatic repair.
Нагрузка.|Load.
После второго удара нагрузка один раз выбирается из диапазона 0,85–1,15 кН и остаётся постоянной до конца прогона.|After the second impact, the load is drawn once from 0.85–1.15 kN and stays fixed until the run ends.
Пополнение.|Resupply.
На шаге 5 приходят две единицы общего запаса. Если обход запускается сразу, он будет готов на шаге 7.|Two units enter the shared stock at step 5. If installation starts immediately, the bypass is ready at step 7.
Частоты условны на геометрии, политике, распределении нагрузки и правилах отказов этого стенда.|Frequencies are conditional on this test bed's geometry, policy, load distribution and failure rules.
Базовый опыт · все 9 000 записей по шагам|Baseline · all 9,000 step records
Новый эксперимент · все 8 000 ветвей|Factorial experiment · all 8,000 branches
Проверка приоритета Y · все 1 000 ветвей|Y-first check · all 1,000 branches
График на шаге 8 · SVG|Step 8 chart · SVG (Russian)
Точные параметры прогонов|Exact run parameters
Научный комментарий к базовому опыту|Scientific commentary on the baseline (Russian PDF)
Протокол, результаты и воспроизведение|Protocol, results and reproduction
Базовый опыт|Baseline
Нагрузка|Uncertain load
Запас сохранён|Stock retained
Запас израсходован|Stock spent
`.trim().split("\n").map(line => line.split("|")));

  const params = new URLSearchParams(location.search);
  const load = key => {
    try { return params.get(key) ?? localStorage.getItem("living-v3-" + key); }
    catch { return params.get(key); }
  };
  let lang = load("lang") === "en" ? "en" : "ru";
  let theme = load("theme") === "dark" ? "dark" : "white";
  const originals = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const item = walker.currentNode;
    if (item.textContent.trim() && !item.parentElement.closest("script, style")) originals.push([item, item.textContent]);
  }
  const aria = [...document.querySelectorAll("[aria-label]")].map(el => [el, el.getAttribute("aria-label")]);
  const nav = [...document.querySelectorAll("header nav a")];

  function text(value) {
    if (lang !== "en" || typeof value !== "string") return value;
    return dictionary.get(value) ?? value;
  }

  function event(value) {
    if (lang !== "en" || typeof value !== "string") return value;
    const exact = dictionary.get(value);
    if (exact) return exact;
    const prefix = value.match(/^(Ветка \d+|Запущено|Завершено|Операция завершилась без результата) · (.+)$/);
    if (prefix) return event(prefix[1]) + " · " + event(prefix[2]);
    const patterns = [
      [/^Ветка (\d+)$/, "Branch $1"], [/^Ослабление (\w)$/, "Weaken $1"],
      [/^до шага (\d+)$/, "due step $1"], [/^Смонтирован /, "Installed "],
      [/^(\w) разрушен при (.*) кН$/, "$1 failed at $2 kN"],
      [/^Побочный ущерб стержня /, "Secondary damage to member "],
      [/^Новая вертикальная нагрузка/, "New vertical load"],
      [/^Пополнение общего запаса/, "Shared stock replenished"],
      [/^Локальное воздействие на /, "Local impact on "],
      [/^([\d.]+) кН$/, "$1 kN"]
    ];
    return value.split(" · ").map(part => {
      const label = dictionary.get(part);
      return label ?? patterns.reduce((phrase, [pattern, replacement]) => phrase.replace(pattern, replacement), part);
    }).join(" · ");
  }

  function save(key, value) {
    try { localStorage.setItem("living-v3-" + key, value); } catch {}
    try {
      const url = new URL(location.href);
      url.searchParams.set(key, value);
      history.replaceState(null, "", url);
    } catch {}
  }

  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    for (const [node, original] of originals) {
      const translation = lang === "en" && node.parentElement?.dataset.english;
      node.textContent = original.replace(original.trim(), translation || text(original.trim()));
    }
    for (const [node, original] of aria) node.setAttribute("aria-label", text(original));
    for (const link of nav) {
      const url = new URL(link.href);
      url.searchParams.set("lang", lang);
      url.searchParams.set("theme", theme);
      link.href = url.href;
    }
    for (const link of document.querySelectorAll("[data-href-en]")) {
      link.href = lang === "en" ? link.dataset.hrefEn : link.dataset.hrefRu;
    }
    document.querySelector("#language").textContent = lang === "ru" ? "English" : "Русский";
    const themeButton = document.querySelector("#theme");
    themeButton.textContent = lang === "en"
      ? (theme === "dark" ? "White theme" : "Dark theme")
      : (theme === "dark" ? "Белая тема" : "Тёмная тема");
    themeButton.setAttribute("aria-pressed", String(theme === "dark"));
  }

  document.querySelector("#language").onclick = () => {
    lang = lang === "ru" ? "en" : "ru";
    save("lang", lang);
    apply();
    document.dispatchEvent(new Event("living-language"));
  };
  document.querySelector("#theme").onclick = () => {
    theme = theme === "dark" ? "white" : "dark";
    save("theme", theme);
    apply();
  };
  apply();
  return { text, event, get english() { return lang === "en"; } };
})();
