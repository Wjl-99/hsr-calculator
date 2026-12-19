const fs = require("node:fs");
const assert = require("node:assert/strict");
const source = [
  "data.js",
  "skills.js",
  "stages.js",
  "reference.js",
  "engine.js",
]
  .map((name) => fs.readFileSync(name, "utf8"))
  .join("\n");
const load = (relics) =>
  new Function(
    "Relics",
    source + "\nreturn {member, simulate, reference, search}",
  )(relics);
const { member, simulate, reference, search } = load();
const teamMember = (id, patch = {}) => ({
  ...member(id),
  speed: 100,
  energy: 0,
  ...patch,
});
const field = {
  ...reference(3).f,
  hp: 1e9,
  stage: 0,
  speed: 40,
  tech: 0,
  limit: 200,
  sp: 1,
};
const dan = teamMember("1002");
const keys = (prompt) => prompt.options.map((o) => o.key);
const manual = (team, plan = [], overrides = {}) =>
  simulate(team, { ...field, ...overrides }, true, plan);

// A paused choice has not spent an action, energy or skill points. Only legal
// options are visible. Stale or invalid plans truncate before the bad command.
{
  const start = manual([dan]);
  assert.equal(start.turns, 0);
  assert.equal(start.party[0].n, 0);
  assert.equal(start.party[0].en, 0);
  assert.equal(start.time, 100);
  assert.equal(start.total, 0);
  assert.deepEqual(keys(start.prompt), ["A", "E"]);
  const step = manual([dan], ["E"]);
  assert.equal(step.turns, 1);
  assert.equal(step.party[0].en, 30);
  assert.equal(step.sp, 0);
  assert.equal(step.prompt.time, 200);
  assert.deepEqual(keys(step.prompt), ["A"]);
  assert.match(step.prompt.reason, /战技/);
  for (const invalid of ["E", "u:0", "A@2", "skip", null]) {
    assert.deepEqual(manual([dan], ["E", invalid]), step);
  }
  const end = manual([dan], ["E", "A"]);
  assert.equal(end.prompt, null);
  assert.equal(end.turns, 2);
  assert.equal(end.sp, 1);
  assert.equal(end.party[0].en, 50);
  assert.equal(end.kill, null);
  assert.equal(manual([dan], ["A"], { hp: 1 }).kill, 100);
}

// All ready slots are offered at the opening even if auto is disabled.
// Deferring passes the entire window. A new action opens the next one.
{
  const team = [
    teamMember("1002", { energy: 100, auto: 0 }),
    teamMember("1102", { energy: 100, auto: 2 }),
  ];
  const start = manual(team);
  assert.equal(start.prompt.time, 0);
  assert.equal(start.prompt.type, "burst");
  assert.deepEqual(keys(start.prompt), ["u:0", "u:1", "skip"]);
  const chosen = manual(team, ["u:1"]);
  assert.equal(chosen.party[1].ultCount, 1);
  assert.equal(chosen.turns, 0);
  assert.deepEqual(keys(chosen.prompt), ["u:0", "skip"]);
  const later = manual(team, ["u:1", "skip"]);
  assert.equal(later.prompt.type, "turn");
  assert.equal(later.prompt.time, 100);
  const next = manual(team, ["u:1", "skip", "A"]);
  assert.equal(next.prompt.type, "burst");
  assert.equal(next.prompt.slot, 0);
  const resumed = manual(team, ["u:1", "skip", "A", "skip"]);
  assert.equal(resumed.prompt.type, "turn");
  assert.equal(resumed.prompt.slot, 1);
  assert.equal(resumed.time, 100);
  assert.deepEqual(manual(team, ["u:1", "skip"]), later);
}

// An enemy can provide the energy for an ultimate before an ally acts.
{
  const charged = manual([{ ...dan, energy: 90 }], [], {
    speed: 200,
    hitEnergy: 10,
  });
  assert.equal(charged.prompt.time, 50);
  assert.equal(charged.prompt.type, "burst");
  assert.equal(charged.party[0].en, 100);
  assert.equal(charged.log[0].action, "敌方行动");
  const wolf = manual([teamMember("1506", { energy: 100 })], ["u:0"]);
  assert.equal(wolf.time, 0);
  assert.equal(wolf.turns, 0);
  assert.equal(wolf.prompt.options[0].label, "强化普攻");
  assert.deepEqual(keys(wolf.prompt), ["A"]);
}

// A one-action target override expires for the next action. A defeated unit
// cannot be selected, and area attacks do not get duplicate target buttons.
{
  const stage = { stage: 4 };
  const start = manual([dan], [], stage);
  assert.deepEqual(keys(start.prompt), ["A", "A@1", "E", "E@1"]);
  const retargeted = manual([dan], ["A@1", "A"], stage);
  const hits = retargeted.log.filter((o) => o.action === "普攻");
  assert.deepEqual(
    hits.map((o) => o.target),
    [start.enemies[1].name, start.enemies[0].name],
  );
  const ult = manual([{ ...dan, energy: 100 }], ["u:0@1"], stage);
  assert.equal(
    ult.log.find((o) => o.action === "终结技").target,
    start.enemies[1].name,
  );
  const area = manual([teamMember("1506")], [], stage);
  assert.ok(!keys(area.prompt).includes("E@1"));
  const huge = {
    ...dan,
    a: 9999,
    flat: 9999,
    independent: 999,
    truth: 999,
    speed: 400,
  };
  const single = manual([huge], ["A@1"], stage);
  assert.equal(single.enemies[1].left, 0);
  assert.deepEqual(keys(single.prompt), ["A", "E"]);
  const newWave = manual([huge], ["A@1", "A"], stage);
  assert.equal(newWave.wave, 2);
  assert.equal(newWave.prompt.wave, 2);
  assert.equal(newWave.turns, 2);
}

// Archer must still cast a scheduled ultimate after his last affordable shot.
{
  const team = [
    teamMember("1015", { auto: 2, seq: "EU", energy: 100 }),
    teamMember("1306", { auto: 0, energy: 100 }),
  ];
  const f = { ...field, sp: 2, limit: 100 };
  const auto = simulate(team, f);
  assert.equal(auto.party[0].ultCount, 1);
  assert.deepEqual(
    simulate(
      team,
      f,
      true,
      auto.decisions.map((d) => d.key),
    ),
    auto,
  );
  assert.equal(simulate(team, f, false).total, auto.total);
}

// All six default routes replay through exact prefixes, including wave
// transitions, repeated AV values, forced attacks and nested follow-up hits.
for (let i = 0; i < 6; i++) {
  const { team, f } = reference(i);
  const before = JSON.stringify({ team, f });
  const auto = simulate(team, f);
  const plan = auto.decisions.map((d) => d.key);
  assert.equal(auto.prompt, null);
  assert.ok(plan.length > 0);
  assert.deepEqual(simulate(team, f, true, plan), auto);
  const compact = simulate(team, f, false);
  assert.equal(compact.total, auto.total);
  assert.deepEqual(compact.decisions, []);
  for (let j = 0; j < plan.length; j++) {
    const paused = simulate(team, f, true, plan.slice(0, j));
    const d = auto.decisions[j];
    assert.equal(paused.prompt.suggested, d.key);
    assert.ok(keys(paused.prompt).includes(d.key));
    assert.equal(paused.prompt.type, d.type);
    assert.equal(paused.log.length, d.logIndex);
    assert.equal(paused.time, d.time);
    assert.equal(paused.sp, paused.prompt.sp);
    assert.equal(paused.points, paused.prompt.points);
    assert.equal(paused.decisions.length, j);
    assert.equal(paused.wave, d.wave);
    assert.equal(paused.cycle, d.cycle);
    assert.equal(paused.total, auto.log[d.logIndex - 1]?.total ?? 0);
  }
  assert.equal(JSON.stringify({ team, f }), before);
}

// The optional relic adapter is applied once per member. Search keeps the
// original input along with equipped piece identifiers.
{
  let calls = 0;
  const sim = load({
    apply(x) {
      calls++;
      return { ...x, hp: x.hp + 100 };
    },
  });
  const unit = { ...dan, relics: ["piece"] };
  const state = sim.simulate([unit], field, true, []);
  assert.equal(calls, 1);
  assert.equal(state.party[0].hpNow, unit.hp + 100);
  const best = sim.search([unit], field, 0, 1, false);
  assert.deepEqual(best.team, [unit]);
}
console.log("Manual timeline checks passed");

{
  const { team, f } = reference(3);
  const prefix = ["A@1", "E"];
  const complete = simulate(team, f, true, prefix, true);
  assert.equal(complete.prompt, null);
  assert.deepEqual(
    complete.decisions.slice(0, 2).map((d) => d.key),
    prefix,
  );
  const replay = simulate(
    team,
    f,
    true,
    complete.decisions.map((d) => d.key),
  );
  assert.deepEqual(replay.log, complete.log);
  assert.equal(
    simulate(team, f, true, [], true).total,
    simulate(team, f).total,
  );
  assert.ok(simulate(team, f, true, ["bad"], true).prompt);
}

{
  const { team, f } = reference(3);
  const explore = new Function(
    "Relics",
    source + "\nreturn exploreRotations",
  )();
  const it = explore(team, f, 2);
  let next;
  do {
    next = it.next();
  } while (!next.done);
  const { baseline, best, tested } = next.value;
  assert.ok(best.length > 0 && tested > 0);
  for (const b of best) {
    const r = simulate(team, f, true, b.plan, true);
    assert.equal(r.kill, b.kill);
    assert.equal(r.total, b.total);
    assert.ok(b.kill <= baseline.kill);
  }
  console.log("Rotation search checks passed");
}
