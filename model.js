"use strict";

const Living = (() => {
  const nodes = {
    L: [-1, 0], C: [0, 0], R: [1, 0], X: [0.5, 0], Y: [-0.35, 0], P: [0, 1]
  };
  const catalog = {
    L: { limit: 0.8, role: "Левый путь передачи нагрузки" },
    C: { limit: 1.2, role: "Центральная опора" },
    R: { limit: 0.8, role: "Правый путь передачи нагрузки" },
    X: { limit: 0.8, role: "Запасной обход" },
    Y: { limit: 0.8, role: "Обход из независимого комплекта" }
  };
  const scenarios = {
    rescue: "Спасение и будущие варианты",
    early: "Раннее ослабление",
    strengthen: "Опасное усиление",
    centres: "Два центра",
    route: "Восстановление через обход",
    hidden: "Скрытое снижение прочности",
    assembly: "Сборка из компонентов с паспортами"
  };
  const actions = {
    wait: { label: "Наблюдать" },
    local: { label: "Защита C · локальный заряд", target: "C", stock: "local", cost: 1, delay: 1 },
    shared: { label: "Защита C · общий запас", target: "C", stock: "shared", cost: 2, delay: 1 },
    heal: { label: "Заживление C", target: "C", stock: "repair", cost: 1, delay: 1 },
    stiffen: { label: "Удвоить жёсткость L", target: "L", stock: "repair", cost: 1, delay: 1 },
    mount: { label: "Установить обход X", target: "X", stock: "shared", cost: 2, delay: 2 },
    mountAlt: { label: "Установить обход Y", target: "Y", stock: "kit", cost: 1, delay: 2 },
    replace: { label: "Заменить C на складе", target: "C", stock: "replacement", cost: 1, delay: 2 },
    conflict: { label: "Несовместимые заявки", target: "C", stock: "repair", cost: 1, delay: 1 }
  };
  const policies = {
    passive: "Пассивный режим", local: "Защита из локального запаса",
    shared: "Защита из общего запаса", auto: "По датчику и доступным ресурсам",
    stiffen: "Усилить L", cooperative: "Центры согласуют заявки",
    conflict: "Центры конфликтуют", firstA: "Без координации · A первым",
    firstB: "Без координации · B первым", recover: "Установить обход при потере C"
  };
  const area = 0.0001;
  const tolerance = 1e-9;
  const round = n => Math.round(n * 1e9) / 1e9;
  const clone = value => structuredClone(value);

  // Metres, kilonewtons and millimetres. kN/mm = MN/m.
  function solve(state, load = state.load, predicted = false) {
    let xx = 0, xy = 0, yy = 0;
    const bars = {};
    for (const [id, part] of Object.entries(state.parts)) {
      if (part.status !== "installed") continue;
      const [x, y] = nodes[id];
      const length = Math.hypot(nodes.P[0] - x, nodes.P[1] - y);
      const nx = (nodes.P[0] - x) / length;
      const ny = (nodes.P[1] - y) / length;
      const damage = predicted ? 0 : part.damage;
      const k = part.multiplier * (1 - damage);
      const limit = part.limit * (1 - damage) * (predicted ? 1 : part.strength);
      bars[id] = { nx, ny, k, length, limit };
      xx += k * nx * nx;
      xy += k * nx * ny;
      yy += k * ny * ny;
    }
    const determinant = xx * yy - xy * xy;
    if (determinant <= tolerance) {
      return { stable: false, service: false, displacement: null, bars, margin: null };
    }
    const [fx, fy] = load;
    const ux = (yy * fx - xy * fy) / determinant;
    const uy = (xx * fy - xy * fx) / determinant;
    for (const bar of Object.values(bars)) {
      const extension = bar.nx * ux + bar.ny * uy;
      bar.force = bar.k * extension;
      bar.strain = 1000 * extension / bar.length;
      bar.margin = bar.limit - Math.abs(bar.force);
    }
    const margin = Math.min(...Object.values(bars).map(bar => bar.margin));
    return {
      stable: true, displacement: [ux, uy], bars, margin,
      service: Math.abs(ux) <= 0.60 + tolerance && Math.abs(uy) <= 0.62 + tolerance && margin >= -tolerance
    };
  }

  function initial(scenario = "rescue", config = {}) {
    if (!Object.hasOwn(scenarios, scenario)) throw new Error("Неизвестный опыт");
    const setup = {
      seed: 7, stochastic: false, drop: 0.05, success: 0.80, adverse: 0.05,
      load: 1, reserve: 2, forcedMountFailure: false, ...config
    };
    const state = {
      scenario, config: setup, time: 0, load: [0, -setup.load],
      parts: Object.fromEntries(Object.entries(catalog).filter(([id]) => id !== "Y" || setup.alternative).map(([id, part]) => [
        id, {
          uid: "LT-" + id + "-01", origin: "Синтетический паспорт стенда",
          type: "Стержень", role: part.role,
          status: ["X", "Y"].includes(id) || scenario === "assembly" ? "stock" : "installed",
          limit: id === "R" && scenario === "strengthen" ? 0.38 : part.limit,
          damage: 0, strength: 1, multiplier: 1, protection: 0, blocked: false,
          replacements: []
        }
      ])),
      centres: {
        A: { node: "L", radius: 2, links: ["B"], capabilities: ["local", "shared", "stiffen", "mount", "replace"] },
        B: { node: "R", radius: 2, links: ["A"], capabilities: ["heal", "mount", "mountAlt", "replace"] }
      },
      stock: { local: 1, shared: setup.reserve, repair: 5, replacement: 1 },
      job: null, collapsed: false, alarm: false, lossAnnounced: false,
      events: [scenario === "assembly" ? "Стержни зарегистрированы на складе" : "Исходная схема собрана"],
      observation: null, response: null
    };
    if (setup.alternative) state.stock.kit = 1;
    if (scenario === "assembly") state.load = [0, 0];
    evaluate(state);
    observe(state);
    return state;
  }

  function random(seed, time, channel) {
    let hash = (seed ^ Math.imul(time + 1, 0x9e3779b9)) >>> 0;
    for (const char of channel) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
    hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  }

  function evaluate(state) {
    let response = solve(state);
    const overloads = {};
    while (response.stable) {
      const failures = Object.entries(response.bars).filter(([, bar]) => bar.margin < -tolerance);
      if (!failures.length) break;
      for (const [id, bar] of failures) {
        state.parts[id].status = "failed";
        overloads[id] = bar.force;
        state.events.push(id + " разрушен при |N| = " + Math.abs(bar.force).toFixed(3) + " кН");
      }
      response = solve(state);
    }
    if (!response.stable && state.load.some(value => value !== 0) && !state.collapsed) {
      state.collapsed = true;
      state.events.push("Потеря устойчивой несущей схемы");
    }
    state.response = { ...response, overloads };
  }

  function observe(state) {
    const config = state.config;
    const bar = state.response.bars.C;
    const forecast = solve(state, state.load, true).bars.C?.strain;
    const forcedDrop = config.missEarly && state.time === 1;
    const lost = forcedDrop || (config.stochastic && random(config.seed, state.time, "drop C") < config.drop);
    const noise = config.stochastic ? (random(config.seed, state.time, "noise C") < 0.5 ? -10 : 10) : 0;
    const value = lost || bar?.strain === undefined ? null : bar.strain + noise;
    const deviation = value === null || forecast === undefined ? null : value - forecast;
    const alarm = deviation !== null && Math.abs(deviation) >= 30;
    state.alarm ||= alarm;
    state.observation = { id: "S-C", value, forecast: forecast ?? null, deviation, alarm, lost };
    if (alarm) state.events.push("S-C: отклонение от прогноза");
    if (lost && bar) state.events.push("S-C: пакет пропущен");
  }

  function affected(state, centre, id) {
    const [x, y] = nodes[state.centres[centre].node];
    const [tx, ty] = nodes[id];
    return Math.hypot((tx + nodes.P[0]) / 2 - x, (ty + nodes.P[1]) / 2 - y) <= state.centres[centre].radius;
  }

  function available(state, key) {
    const action = actions[key];
    if (!action) return false;
    if (key === "wait") return true;
    if (state.collapsed || state.job || state.scenario === "assembly") return false;
    const part = state.parts[action.target];
    if (!part || state.stock[action.stock] < action.cost) return false;
    const accessible = Object.keys(state.centres).some(centre =>
      (key === "conflict" || state.centres[centre].capabilities.includes(key)) && affected(state, centre, action.target)
    );
    if (!accessible) return false;
    if (key === "mount" || key === "mountAlt") return part.status === "stock";
    if (key === "replace") return part.status === "failed" && !part.blocked;
    if (key === "stiffen") return part.status === "installed" && part.multiplier === 1;
    return part.status === "installed";
  }

  function finish(state) {
    const job = state.job;
    if (!job || state.time < job.due) return;
    state.job = null;
    const action = actions[job.key];
    const target = state.parts[action.target];
    const config = state.config;
    const channel = ["local", "shared"].includes(job.key) ? "protection" : job.key;
    const draw = random(config.seed, state.time, "operation " + channel);
    const failed = (config.forcedMountFailure && job.key === "mount") || (config.stochastic && draw >= config.success);
    if (job.key === "conflict" || failed || target.blocked) {
      state.events.push("Операция завершилась без результата · " + action.label);
      if (failed && config.stochastic && draw >= 1 - config.adverse) {
        const neighbour = Object.keys(state.parts).find(id => id !== action.target && state.parts[id].status === "installed");
        if (neighbour) {
          damage(state, neighbour, 0.1, false);
          state.events.push("Побочный ущерб стержня " + neighbour);
        }
      }
      return;
    }
    if (job.key === "local" || job.key === "shared") target.protection = 0.5;
    if (job.key === "heal") target.damage = round(Math.max(0, target.damage - 0.1));
    if (job.key === "stiffen") target.multiplier = 2;
    if (job.key === "mount" || job.key === "mountAlt") target.status = "installed";
    if (job.key === "replace") {
      target.replacements.push(target.uid);
      target.uid = "LT-C-" + String(target.replacements.length + 1).padStart(2, "0");
      Object.assign(target, { status: "installed", damage: 0, strength: 1, multiplier: 1 });
    }
    state.events.push("Завершено · " + action.label);
  }

  function damage(state, id, amount, protectedExposure = true) {
    const part = state.parts[id];
    if (part.status !== "installed") return;
    const protection = protectedExposure ? part.protection : 0;
    part.damage = round(Math.min(1, part.damage + (1 - protection) * amount));
    if (part.damage >= 1) part.status = "failed";
  }

  function demolition(state, blocked) {
    const part = state.parts.C;
    Object.assign(part, { status: "failed", damage: 1, blocked });
    state.lossAnnounced = true;
    state.events.push(blocked
      ? "Внешний удар разрушил C и необратимо заблокировал его порт"
      : "Внешнее воздействие разрушило C, порт доступен для замены");
  }

  function eventsAtTick(state) {
    const { time, scenario } = state;
    if (scenario === "rescue" && time === 1) {
      damage(state, "C", 0.50);
      state.events.push("Первое воздействие на C · ξ = 0,50");
    }
    if (scenario === "rescue" && time === 3) {
      demolition(state, true);
      if (state.config.postImpactLoad) {
        const [low, high] = state.config.postImpactLoad;
        const draw = random(state.config.seed, time, "post-impact load");
        state.load[1] = -state.config.load * (low + (high - low) * draw);
        state.events.push("Новая вертикальная нагрузка · " + Math.abs(state.load[1]).toFixed(3) + " кН");
      }
    }
    if (scenario === "rescue" && time === state.config.refill?.tick) {
      state.stock.shared += state.config.refill.amount;
      state.events.push("Пополнение общего запаса · +" + state.config.refill.amount);
    }
    if (scenario === "route" && time === 1) demolition(state, state.config.blockPort !== false);
    if (scenario === "early" || scenario === "centres") {
      if (time === 1) damage(state, "C", 0.20);
      if (time === 2) damage(state, "C", 0.35);
      if (time === 1 || time === 2) state.events.push("Внешнее ослабление C");
    }
    if (scenario === "hidden" && time === 1) {
      state.parts.C.strength = 0.45;
      state.events.push("Предел C снижен без изменения E");
    }
    if (scenario === "hidden" && time === 3) {
      state.load[1] = -1.25 * state.config.load;
      state.events.push("Рост рабочей нагрузки");
    }
    if (scenario === "assembly" && time <= 3) {
      const id = ["L", "C", "R"][time - 1];
      state.parts[id].status = "installed";
      state.events.push("Смонтирован " + state.parts[id].uid);
      if (time === 3) state.load[1] = -state.config.load;
    }
  }

  function step(previous, key = "wait", disturbance = null) {
    if (!available(previous, key)) throw new Error("Действие недоступно: " + key);
    if (disturbance && (previous.collapsed || previous.parts[disturbance.target]?.status !== "installed" ||
        !Number.isFinite(disturbance.amount) || disturbance.amount <= 0 || disturbance.amount > 1)) {
      throw new Error("Недопустимое локальное воздействие");
    }
    const state = clone(previous);
    state.events = [];
    state.response.overloads = {};
    if (key !== "wait") {
      const action = actions[key];
      state.stock[action.stock] -= action.cost;
      state.job = { key, due: state.time + action.delay };
      state.events.push("Запущено · " + action.label);
    }
    state.time++;
    if (!state.collapsed) {
      finish(state);
      eventsAtTick(state);
      if (disturbance) {
        damage(state, disturbance.target, disturbance.amount);
        state.events.push("Локальное воздействие на " + disturbance.target + " · ξ = " + disturbance.amount);
      }
      evaluate(state);
      for (const part of Object.values(state.parts)) part.protection = 0;
    }
    observe(state);
    return state;
  }

  function policy(state, name) {
    const { scenario, time, observation, lossAnnounced } = state;
    let key = "wait";
    if (name === "passive") return key;
    if (name === "stiffen" && time === 0) key = "stiffen";
    if (scenario === "rescue" && time === 0 && (name === "local" || name === "shared")) key = name;
    if (scenario === "centres" && time === 1) {
      const proposal = { cooperative: "local", conflict: "conflict", firstA: "local", firstB: "heal" };
      key = proposal[name] ?? key;
    }
    if (scenario === "centres" && name === "cooperative" && time >= 2 && time <= 5 && state.alarm) key = "heal";
    if (name === "auto" && time === 1 && observation.alarm) key = "local";
    if (name === "auto" && time >= 2 && time <= 7 && state.alarm) key = "heal";
    if (lossAnnounced && ["local", "shared", "auto", "recover"].includes(name)) {
      if (state.parts.X.status === "installed" || state.parts.Y?.status === "installed") return "wait";
      if (state.config.preferAlternative && available(state, "mountAlt")) return "mountAlt";
      key = available(state, "mount") ? "mount" : "mountAlt";
    }
    return available(state, key) ? key : "wait";
  }

  function run(state, name, until = 8) {
    const history = [state];
    while (state.time < until) {
      state = step(state, policy(state, name));
      history.push(state);
    }
    return history;
  }

  function signature(state) {
    return JSON.stringify([
      state.time, state.collapsed, state.stock, state.job, state.load,
      Object.values(state.parts).map(p => [p.status, p.damage, p.strength, p.multiplier, p.blocked])
    ]);
  }

  function reachability(origin, horizon = 4) {
    // Conditional plant graph with successful operations unless a forced failure is selected.
    const root = clone(origin);
    root.config.stochastic = false;
    const seen = new Set([signature(root)]);
    const queue = [{ state: root, path: [] }];
    const routes = new Set();
    const classes = new Set();
    let witness = null;
    for (const { state, path } of queue) {
      if (state.time === root.time + horizon) {
        if (state.response.service) {
          routes.add(Object.keys(state.response.bars).join("+"));
          classes.add(state.response.margin >= 0.10 ? "Запас ≥ 0,10 кН" : "Запас < 0,10 кН");
          witness ??= path;
        }
        continue;
      }
      for (const key of Object.keys(actions)) {
        if (key === "conflict" || !available(state, key)) continue;
        const next = step(state, key);
        const identity = signature(next);
        if (seen.has(identity)) continue;
        seen.add(identity);
        queue.push({ state: next, path: [...path, key] });
      }
    }
    const permanentLoss = root.collapsed || (
      root.parts.C.blocked && !root.config.alternative && !root.config.refill &&
      root.parts.X.status === "stock" && root.stock.shared < actions.mount.cost && root.job?.key !== "mount" &&
      0.75 * root.config.load > 0.62 + tolerance
    );
    return { states: seen.size, routes: [...routes], classes: [...classes], witness, permanentLoss };
  }

  function ensemble(origin, names, samples = 500, horizon = 8) {
    return names.map(name => {
      let interrupted = 0, collapse = 0, recovered = 0, restored = 0;
      for (let index = 0; index < samples; index++) {
        const state = initial(origin.scenario, {
          ...origin.config, stochastic: true, seed: origin.config.seed + index
        });
        const history = run(state, name, horizon);
        const wasInterrupted = history.some(frame => !frame.response.service);
        interrupted += Number(wasInterrupted);
        collapse += Number(history.some(frame => frame.collapsed));
        restored += Number(history.at(-1).response.service);
        recovered += Number(wasInterrupted && history.at(-1).response.service);
      }
      return { policy: name, samples, interrupted, collapse, restored, recovered };
    });
  }

  function passport(state, id) {
    const part = state.parts[id];
    const length = Math.hypot(nodes[id][0] - nodes.P[0], nodes[id][1] - nodes.P[1]);
    const baselineE = 1e6 * length / area;
    const baselineStrength = part.limit * 1000 / area;
    return {
      ...part, ports: [id, "P"], length, area,
      baselineE, currentE: baselineE * (1 - part.damage) * part.multiplier,
      baselineStrength, currentStrength: baselineStrength * (1 - part.damage) * part.strength,
      targetE: baselineE, targetStrength: baselineStrength,
      thermalConductivity: null, permeability: null, uncertainty: "Синтетические точечные значения"
    };
  }

  return { nodes, scenarios, actions, policies, initial, available, step, policy, solve, run, reachability, ensemble, passport };
})();

if (typeof module !== "undefined") module.exports = Living;
