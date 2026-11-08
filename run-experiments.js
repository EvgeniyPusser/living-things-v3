"use strict";

const fs = require("node:fs");
const path = require("node:path");
const model = require("./model");
const protocol = require("./experiments.json");

function configurations() {
  const keys = Object.keys(protocol.factors);
  return Array.from({ length: 2 ** keys.length }, (_, mask) => {
    const enabled = keys.filter((_, bit) => mask & (1 << bit));
    const config = { ...protocol.baseline };
    for (const key of enabled) config[key] = protocol.factors[key];
    return { id: enabled.join("+") || "baseline", enabled, config };
  });
}

function simulate() {
  const { scenario, policies, firstSeed, pairs, impactTick, checkpoints } = protocol;
  const lastTick = checkpoints.at(-1);
  const baseline = [];
  const trials = [];
  const sensitivityTrials = [];
  const summaries = [];
  const conditions = configurations();
  const all = conditions.at(-1);
  conditions.push({
    id: protocol.sensitivity.id, enabled: all.enabled,
    config: { ...all.config, preferAlternative: protocol.sensitivity.preferAlternative }
  });
  for (const { id, enabled, config } of conditions) {
    const results = checkpoints.map(tick => ({ tick, local: 0, shared: 0, localOnly: 0, sharedOnly: 0 }));
    const collapse = [0, 0];
    const missedTicks = [0, 0];
    for (let seed = firstSeed; seed < firstSeed + pairs; seed++) {
      const root = model.initial(scenario, { ...config, seed });
      const histories = policies.map(policy => model.run(root, policy, lastTick));
      const [local, shared] = histories;
      for (const row of results) {
        const a = local[row.tick].response.service;
        const b = shared[row.tick].response.service;
        row.local += Number(a);
        row.shared += Number(b);
        row.localOnly += Number(a && !b);
        row.sharedOnly += Number(b && !a);
      }
      for (const [index, history] of histories.entries()) {
        const policy = policies[index];
        const postImpact = history.slice(impactTick);
        const outages = postImpact.filter(frame => !frame.response.service).length;
        const failed = history.at(-1).collapsed;
        const firstService = postImpact.find(frame => frame.response.service)?.time;
        collapse[index] += Number(failed);
        missedTicks[index] += outages;
        const records = id === protocol.sensitivity.id ? sensitivityTrials : trials;
        records.push([id, seed, policy, -history[impactTick].load[1],
          Number(history[1].response.service), ...checkpoints.map(tick => Number(history[tick].response.service)),
          Number(failed), outages, firstService, history.at(-1).stock.shared,
          Object.keys(history.at(-1).response.bars).join("+")]);
        if (id === "baseline") {
          for (const frame of history.slice(0, 9)) {
            baseline.push([seed, policy, frame.time, -frame.load[1],
              Number(frame.response.stable), Number(frame.response.service), Number(frame.collapsed),
              frame.response.displacement?.[0], frame.response.displacement?.[1], frame.response.margin,
              frame.stock.local, frame.stock.shared, frame.stock.repair, frame.parts.C.damage,
              frame.parts.C.status, frame.parts.X.status, frame.observation.value, frame.observation.forecast,
              Number(frame.observation.lost), frame.job?.key, frame.job?.due,
              frame.events.join(" | ")]);
          }
        }
      }
    }
    summaries.push({ id, enabled, results, collapse, missedTicks });
  }
  const sensitivity = summaries.pop();
  return { baseline, trials, sensitivityTrials,
    summary: { pairs, firstSeed, checkpoints, impactTick, factors: protocol.factors, conditions: summaries, sensitivity } };
}

function csv(header, rows) {
  const escape = value => {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  };
  return [header, ...rows].map(row => row.map(escape).join(",")).join("\n") + "\n";
}

function overviewSvg(summary) {
  const labels = {
    baseline: "Базовый опыт",
    alternative: "Обход Y",
    postImpactLoad: "Неопределённая нагрузка",
    refill: "Пополнение"
  };
  const rows = [...summary.conditions, summary.sensitivity];
  const width = 960;
  const left = 365;
  const scale = 4.55;
  const percent = count => 100 * count / summary.pairs;
  const format = value => value.toFixed(1).replace(".", ",") + "%";
  const baseline = rows[0].results.find(row => row.tick === 8);
  const sensitivity = summary.sensitivity.results.find(row => row.tick === 8);
  const colors = ["#227a5b", "#9e4d25"];
  const height = 176 + rows.length * 46;
  const marks = [0, 25, 50, 75, 100].map(value => {
    const x = left + value * scale;
    return `<path d="M ${x} 110 V ${height - 35}" stroke="#d9e4db"/><text x="${x}" y="103" text-anchor="middle" font-size="13">${value}%</text>`;
  }).join("\n");
  const bars = rows.map((condition, index) => {
    const label = index === rows.length - 1 ? "Все три · приоритет Y"
      : condition.enabled.length === 3 ? "Все три · приоритет X"
      : condition.id === "baseline" ? labels.baseline
      : condition.enabled.map(key => labels[key]).join(" + ");
    const row = condition.results.find(item => item.tick === 8);
    const y = 127 + index * 46;
    const pair = [row.local, row.shared].map((count, branch) => {
      const value = percent(count);
      const offset = y + branch * 16;
      return `<rect x="${left}" y="${offset}" width="${value * scale}" height="11" rx="2" fill="${colors[branch]}"/><text x="${left + value * scale + 8}" y="${offset + 10}" font-size="13">${format(value)}</text>`;
    }).join("\n");
    return `<text x="25" y="${y + 16}" font-size="14">${label}</text>\n${pair}`;
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="title description">
  <title id="title">Функция на шаге 8</title>
  <desc id="description">${summary.pairs} парных прогонов на условие. Базовый опыт: ${format(percent(baseline.local))} при сохранении запаса и ${format(percent(baseline.shared))} при расходе. Все три фактора с приоритетом Y: ${format(percent(sensitivity.local))} и ${format(percent(sensitivity.shared))}.</desc>
  <rect width="100%" height="100%" fill="#f7faf5"/>
  <g fill="#173132" font-family="system-ui, sans-serif">
    <text x="25" y="43" font-size="27" font-weight="700">Living Things V3 · функция на шаге 8</text>
    <text x="25" y="73" font-size="15">${summary.pairs} парных прогонов на условие</text>
    <rect x="440" y="61" width="14" height="12" rx="2" fill="${colors[0]}"/><text x="462" y="72" font-size="14">Запас сохранён</text>
    <rect x="625" y="61" width="14" height="12" rx="2" fill="${colors[1]}"/><text x="647" y="72" font-size="14">Запас израсходован</text>
    ${marks}
    ${bars}
  </g>
</svg>\n`;
}

function writeResults(directory = path.join(__dirname, "data")) {
  const { baseline, trials, sensitivityTrials, summary } = simulate();
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "baseline-trajectories.csv"), csv([
    "seed", "policy", "tick", "load_kN", "stable", "service", "collapsed", "ux_mm", "uy_mm",
    "margin_kN", "local_stock", "shared_stock", "repair_stock", "C_damage", "C_status", "X_status",
    "strain_observed_microstrain", "strain_forecast_microstrain", "packet_drop", "job", "job_due", "events"
  ], baseline));
  const trialColumns = [
    "condition", "seed", "policy", "post_impact_load_kN", "service_t1",
    ...protocol.checkpoints.map(tick => "service_t" + tick),
    "collapsed", "outage_ticks_t3_to_t12", "first_service_tick_at_or_after_impact", "final_shared_stock", "final_route"
  ];
  fs.writeFileSync(path.join(directory, "factorial-trials.csv"), csv(trialColumns, trials));
  fs.writeFileSync(path.join(directory, "sensitivity-trials.csv"), csv(trialColumns, sensitivityTrials));
  fs.writeFileSync(path.join(directory, "results.js"),
    '"use strict";\n// Generated by node run-experiments.js\nconst experimentResults = ' +
    JSON.stringify(summary, null, 2) + ";\n");
  fs.writeFileSync(path.join(directory, "overview.svg"), overviewSvg(summary));
  return summary;
}

if (require.main === module) {
  const summary = writeResults(process.argv[2]);
  for (const condition of [...summary.conditions, summary.sensitivity]) {
    console.log(condition.id, condition.results.map(row => row.tick + ":" + row.local + "/" + row.shared).join(" "),
      "collapse", condition.collapse.join("/"), "outage ticks", condition.missedTicks.join("/"));
  }
}

module.exports = { configurations, simulate, writeResults };
