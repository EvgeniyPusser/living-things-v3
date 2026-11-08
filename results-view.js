"use strict";

const labels = { alternative: "Обход Y", postImpactLoad: "Нагрузка", refill: "Пополнение" };
const t = SiteView.text;
const format = (value, digits = 1) => value.toLocaleString(SiteView.english ? "en-US" : "ru-RU", {
  maximumFractionDigits: digits, minimumFractionDigits: digits
});
const percent = count => 100 * count / experimentResults.pairs;
const conditionLabel = condition => condition.enabled.map(key => t(labels[key])).join(" + ") || t("Базовый опыт");
const select = document.getElementById("checkpoint");

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function bar(label, count, className) {
  const row = node("div", null, "bar-row");
  const rail = node("div", null, "bar-rail");
  const fill = node("div", null, "bar-fill " + className);
  fill.style.width = percent(count) + "%";
  rail.setAttribute("aria-hidden", "true");
  rail.append(fill);
  row.append(node("span", t(label)), rail, node("strong", format(percent(count)) + "%"));
  return row;
}

function comparison(condition, tick, title) {
  const row = condition.results.find(result => result.tick === tick);
  const difference = percent(row.local - row.shared);
  const entry = node("div", null, "condition");
  const heading = node("div", null, "condition-heading");
  const delta = (difference > 0 ? "+" : "") + format(difference) + (SiteView.english ? " pp" : " п. п.");
  heading.append(node("h3", title), node("span", delta, "delta"));
  entry.append(heading, bar("Запас сохранён", row.local, "retained"),
    bar("Запас израсходован", row.shared, "spent"));
  return entry;
}

function render() {
  const tick = Number(select.value);
  document.getElementById("condition-chart").replaceChildren(...experimentResults.conditions.map(
    condition => comparison(condition, tick, conditionLabel(condition))
  ));
  document.getElementById("sensitivity-chart").replaceChildren(
    comparison(experimentResults.sensitivity, tick, SiteView.english ? "Y first · step " + tick : "Приоритет Y · шаг " + tick)
  );
  const metrics = document.getElementById("metrics");
  metrics.replaceChildren();
  for (const condition of experimentResults.conditions) {
    const row = metrics.insertRow();
    const label = node("th", conditionLabel(condition));
    label.scope = "row";
    row.append(label);
    row.insertCell().textContent = condition.missedTicks.map(n => format(n / experimentResults.pairs, 2)).join(" / ");
    row.insertCell().textContent = condition.collapse.join(" / ");
  }
}

for (const tick of experimentResults.checkpoints) select.add(new Option(tick, tick));
select.value = "8";
select.onchange = render;
document.addEventListener("living-language", render);
render();
