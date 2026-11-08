"use strict";

const $ = id => document.getElementById(id);
const t = SiteView.text;
const format = (value, digits = 3) => value == null ? "—" : value.toFixed(digits).replace(".", SiteView.english ? "." : ",");
const units = (ru, en) => SiteView.english ? en : ru;
const palette = ["#187858", "#9e4d25", "#6355a5", "#166184", "#873c59"];
const partStatus = { installed: "Установлен", stock: "На складе", failed: "Разрушен" };
const maxTick = 16;
let branches, current, cursor, timer;
let frequencyRows = [];

function menu(id, entries, selected) {
  $(id).replaceChildren(...Object.entries(entries).map(([value, label]) => new Option(SiteView.event(label), value)));
  $(id).value = selected;
}

function details(id, pairs) {
  $(id).replaceChildren(...pairs.flatMap(([label, value]) => {
    const title = document.createElement("dt");
    const content = document.createElement("dd");
    title.textContent = t(label);
    content.textContent = SiteView.event(value);
    return [title, content];
  }));
}

function table(id, rows) {
  $(id).replaceChildren(...rows.map(row => {
    const tr = document.createElement("tr");
    for (const value of row) tr.insertCell().textContent = SiteView.event(value);
    return tr;
  }));
}

function svg(tag, attributes, label) {
  const item = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
  if (label !== undefined) item.textContent = label;
  return item;
}

function pause() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = t("Пуск");
}

function parameters() {
  for (const id of ["load", "reserve", "seed"]) {
    if (!$(id).reportValidity() || $(id).value === "") return null;
  }
  return {
    load: Number($("load").value), reserve: Number($("reserve").value), seed: Number($("seed").value),
    stochastic: $("stochastic").checked, missEarly: $("miss").checked,
    forcedMountFailure: $("failMount").checked, blockPort: !$("openPort").checked,
    ...($("scenario").value === "rescue" && {
      alternative: $("alternative").checked,
      postImpactLoad: $("uncertainLoad").checked ? experimentResults.factors.postImpactLoad : null,
      refill: $("refill").checked ? experimentResults.factors.refill : null,
      preferAlternative: $("preferAlternative").checked
    })
  };
}

function defaultPolicy(scenario) {
  return ({
    rescue: "local", early: "auto", strengthen: "stiffen", centres: "cooperative",
    route: "recover", hidden: "auto", assembly: "passive"
  })[scenario];
}

function reset(compare = false) {
  if (compare) $("scenario").value = "rescue";
  const config = parameters();
  if (!config) return;
  pause();
  const scenario = $("scenario").value;
  const root = Living.initial(scenario, config);
  const selectedPart = root.parts[$("part").value] ? $("part").value : "C";
  menu("part", Object.fromEntries(Object.keys(root.parts).map(id => [id, id])), selectedPart);
  const names = compare ? ["local", "shared"] : [$("policy").value];
  branches = names.map(name => ({
    label: Living.policies[name], policy: name,
    history: compare ? Living.run(root, name, experimentResults.checkpoints.at(-1)) : [root]
  }));
  current = 0;
  cursor = compare ? 1 : 0;
  frequencyRows = [];
  renderFrequencies();
  render();
}

function advance() {
  const branch = branches[current];
  if (cursor >= maxTick) {
    pause();
    return;
  }
  if (cursor === branch.history.length - 1) {
    const state = branch.history[cursor];
    branch.history.push(Living.step(state, Living.policy(state, branch.policy)));
  }
  cursor++;
  render();
}

function drawMap(state) {
  const map = $("map");
  map.replaceChildren();
  const point = ([x, y]) => [300 + 200 * x, 234 - 158 * y];
  const [px, py] = point(Living.nodes.P);
  const [ux, uy] = state.response.displacement ?? [0, 0];
  const dx = Math.max(-35, Math.min(35, ux * 14));
  const dy = Math.max(-35, Math.min(35, -uy * 14));
  for (const [id, part] of Object.entries(state.parts)) {
    const [x, y] = point(Living.nodes[id]);
    const installed = part.status === "installed";
    const selected = $("part").value === id;
    const color = part.status === "failed" ? "#a63830" : installed ? "#227a5b" : "#82958b";
    const group = svg("g", { tabindex: 0, role: "button", "aria-label": id + " · " + t(partStatus[part.status]) });
    group.style.cursor = "pointer";
    const selectPart = () => { $("part").value = id; render(); $("part").focus(); };
    group.addEventListener("click", selectPart);
    group.addEventListener("keydown", event => {
      if (["Enter", " "].includes(event.key)) { event.preventDefault(); selectPart(); }
    });
    group.append(
      svg("line", { x1: x, y1: y, x2: px, y2: py, stroke: "#d7dfd8", "stroke-width": 1 }),
      svg("line", {
        x1: x, y1: y, x2: px + (installed ? dx : 0), y2: py + (installed ? dy : 0),
        stroke: color, "stroke-width": selected ? 7 : 4, "stroke-dasharray": installed ? "" : "6 6"
      }),
      svg("circle", { cx: x, cy: y, r: 6, fill: color }),
      svg("text", { x, y: y + 25, "text-anchor": "middle", fill: "#173132" }, id + (part.blocked ? " ×" : ""))
    );
    map.append(group);
  }
  map.append(svg("circle", { cx: px + dx, cy: py + dy, r: 8, fill: "#173132" }));
  map.append(svg("text", { x: px, y: py - 38, "text-anchor": "middle", fill: "#173132" },
    "P ↓ " + format(Math.abs(state.load[1]), 2) + units(" кН", " kN")));
  for (const [id, centre] of Object.entries(state.centres)) {
    const [x, y] = point(Living.nodes[centre.node]);
    map.append(svg("rect", { x: x - 16, y: y + 33, width: 32, height: 24, rx: 4, fill: "#e5d69d" }));
    map.append(svg("text", { x, y: y + 50, "text-anchor": "middle", fill: "#173132" }, id));
  }
}

function drawComparison() {
  const plot = $("plot");
  plot.replaceChildren();
  const length = Math.max(1, ...branches.map(branch => branch.history.length - 1));
  const maximum = Math.max(1.05, ...branches.flatMap(branch => branch.history.map(
    state => Math.abs(state.response.displacement?.[1] ?? 0))));
  const x = tick => 55 + 635 * tick / length;
  const y = value => 178 - 145 * value / maximum;
  for (const value of [0, 0.62, maximum]) {
    plot.append(svg("line", { x1: 55, y1: y(value), x2: 690, y2: y(value), stroke: "#8b9b93", "stroke-dasharray": value === 0.62 ? "5 4" : "" }));
    plot.append(svg("text", { x: 7, y: y(value) + 4, fill: "#455e58", "font-size": 12 }, format(value, 2)));
  }
  plot.append(svg("line", { x1: x(cursor), y1: 25, x2: x(cursor), y2: 180, stroke: "#c6d4cd" }));
  for (let tick = 0; tick <= length; tick++) {
    plot.append(svg("text", { x: x(tick), y: 201, "text-anchor": "middle", fill: "#455e58", "font-size": 12 }, tick));
  }
  for (const [index, branch] of branches.entries()) {
    const color = palette[index % palette.length];
    let previous = null;
    for (const state of branch.history) {
      if (!state.response.displacement) { previous = null; continue; }
      const point = [x(state.time), y(Math.abs(state.response.displacement[1]))];
      if (previous) plot.append(svg("line", {
        x1: previous[0], y1: previous[1], x2: point[0], y2: point[1], stroke: color,
        "stroke-width": 2.5, "stroke-dasharray": index % 2 ? "5 3" : ""
      }));
      plot.append(svg("circle", { cx: point[0], cy: point[1], r: state.time === cursor ? 4 : 2, fill: color }));
      previous = point;
    }
  }
  table("comparison", branches.map(branch => {
    const state = branch.history[cursor];
    if (!state) return [branch.label, cursor, "—", "—", "—", "—", "—"];
    return [branch.label, cursor, state.response.service ? "Да" : "Нет",
      format(state.response.displacement && Math.abs(state.response.displacement[1])),
      format(state.response.margin), state.stock.shared, Object.keys(state.response.bars).join(" + ")];
  }));
}

function render() {
  const branch = branches[current];
  const state = branch.history[cursor];
  const { response, observation } = state;
  $("time").max = branch.history.length - 1;
  $("time").value = cursor;
  $("tick").value = cursor;
  $("policy").value = branch.policy;
  $("step").disabled = cursor >= maxTick;
  $("fork").disabled = cursor >= maxTick;
  $("disturb").disabled = cursor >= maxTick || state.collapsed || state.parts[$("part").value].status !== "installed";
  menu("branch", Object.fromEntries(branches.map((item, index) => [index, item.label])), String(current));
  const available = Object.entries(Living.actions).filter(([key]) => Living.available(state, key));
  menu("action", Object.fromEntries(available.map(([key, action]) => [key, action.label])),
    available.some(([key]) => key === $("action").value) ? $("action").value : "wait");
  $("status").className = "status " + (response.service ? "" : state.collapsed ? "failure" : "warning");
  $("status").textContent = t(response.service ? "Функция выполнена" : state.collapsed
    ? "Потеря устойчивости" : response.stable ? "Схема устойчива · функция нарушена" : "Сборка без рабочей нагрузки");
  drawMap(state);
  const id = $("part").value;
  const part = Living.passport(state, id);
  const force = response.bars[id]?.force ?? response.overloads[id];
  details("passport", [
    ["Паспорт", part.uid + " · " + part.type], ["Происхождение", part.origin], ["Роль", part.role],
    ["Порты", part.ports.join(" — ")], ["Состояние", partStatus[part.status] + (part.blocked ? " · порт заблокирован" : "")],
    ["Длина / сечение", format(part.length) + units(" м / ", " m / ") + format(part.area * 1e6, 0) + units(" мм²", " mm²")],
    ["E · исходное / текущее / цель", [part.baselineE, part.currentE, part.targetE].map(value => format(value / 1e9, 2)).join(" / ") + units(" ГПа", " GPa")],
    ["f · исходное / текущее / цель", [part.baselineStrength, part.currentStrength, part.targetStrength].map(value => format(value / 1e6, 2)).join(" / ") + units(" МПа", " MPa")],
    ["Повреждение", format(part.damage)], ["Осевое усилие", format(force) + (force == null ? "" : units(" кН", " kN"))],
    ["Предыдущие ID", part.replacements.join(", ") || "—"], ["Неопределённость", part.uncertainty]
  ]);
  details("observations", [
    ["S-C · измерение / прогноз", format(observation.value, 1) + " / " + format(observation.forecast, 1) + units(" мкм/м", " µε")],
    ["Отклонение", format(observation.deviation, 1) + units(" мкм/м", " µε")],
    ["Центры", "A ↔ B · радиус доступа 2 м · один общий рабочий слот"],
    ["Запас · общий / локальный / ремонт", state.stock.shared + " / " + state.stock.local + " / " + state.stock.repair],
    ...(state.config.alternative ? [["Комплект для Y", state.stock.kit]] : []),
    ["Текущая операция", state.job ? t(Living.actions[state.job.key].label) + units(" · до шага ", " · due step ") + state.job.due : "—"]
  ]);
  $("events").replaceChildren(...state.events.map(event => {
    const item = document.createElement("li");
    item.textContent = SiteView.event(event);
    return item;
  }));
  const future = Living.reachability(state, Number($("horizon").value));
  details("options", [
    ["Просмотрено состояний", future.states],
    ["Функциональные классы", future.classes.map(t).join(" · ") || "0"],
    ["Достижимые несущие схемы", future.routes.join(" · ") || "0"],
    ["Пример пути", future.witness?.map(key => t(Living.actions[key].label)).join(" → ") || "—"],
    ["Признак потери", future.permanentLoss ? "Путь исключён правилами стенда"
      : future.routes.length ? "Есть допустимый путь в горизонте" : "В выбранном горизонте пути нет"]
  ]);
  drawComparison();
}

menu("scenario", Living.scenarios, "rescue");
menu("policy", Living.policies, "local");
$("scenario").onchange = () => { $("policy").value = defaultPolicy($("scenario").value); reset(); };
$("policy").onchange = () => { branches[current].policy = $("policy").value; };
$("reset").onclick = () => reset();
$("compare").onclick = () => reset(true);
$("step").onclick = () => { pause(); advance(); };
$("play").onclick = () => {
  if (timer) { pause(); return; }
  if (cursor >= maxTick) return;
  $("play").textContent = t("Пауза");
  timer = setInterval(advance, 650);
};
$("time").oninput = () => { pause(); cursor = Number($("time").value); render(); };
$("branch").onchange = () => {
  pause();
  current = Number($("branch").value);
  cursor = Math.min(cursor, branches[current].history.length - 1);
  render();
};
function fork(action, label, disturbance = null) {
  pause();
  const source = branches[current];
  const history = source.history.slice(0, cursor + 1);
  history.push(Living.step(history.at(-1), action, disturbance));
  branches.push({ label: "Ветка " + branches.length + " · " + label, policy: source.policy, history });
  current = branches.length - 1;
  cursor++;
  render();
}
$("fork").onclick = () => fork($("action").value, Living.actions[$("action").value].label);
$("disturb").onclick = () => {
  if (!$("damage").reportValidity() || !$("damage").value) return;
  const target = $("part").value;
  fork("wait", "Ослабление " + target, { target, amount: Number($("damage").value) });
};
$("part").onchange = render;
$("horizon").onchange = render;
function renderFrequencies() {
  table("frequencies", frequencyRows.map(row =>
    [Living.policies[row.policy], ...[row.interrupted, row.collapse, row.restored].map(count =>
      count + " / " + row.samples + " · " + format(100 * count / row.samples, 1) + "%")]));
}
$("ensemble").onclick = () => {
  const origin = branches[current].history[0];
  const names = origin.scenario === "rescue" ? ["local", "shared", "passive"]
    : [...new Set(["passive", ...branches.map(branch => branch.policy)])];
  frequencyRows = Living.ensemble(origin, names);
  renderFrequencies();
};
document.addEventListener("living-language", () => {
  menu("scenario", Living.scenarios, $("scenario").value);
  menu("policy", Living.policies, $("policy").value);
  $("play").textContent = t(timer ? "Пауза" : "Пуск");
  renderFrequencies();
  render();
});
reset(true);
