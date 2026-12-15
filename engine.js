const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function member(id) {
  const c = DB.c[id],
    skills = SKILLS[id];
  const ratios = c.skills.slice(0, 3).map((s, i) => {
    const m = s.desc.match(/#(\d+)\[\w+\]%攻击力的[^，。]*伤害/);
    return m ? Math.round(100 * (s.params[i ? 9 : 5]?.[+m[1] - 1] || 0)) : 0;
  });
  return {
    id,
    cone: id === "1102" ? "23001" : "",
    rank: 1,
    set: id === "1102" ? "108" : "",
    eid: 0,
    speed: 135,
    atk: 75,
    flat: 450,
    cr: 60,
    cd: 140,
    bonus: 39,
    energy: 50,
    a:
      { 1407: 70, 1409: 70, 1413: 70, 1415: 70, 1403: 30, 1217: 50 }[id] ??
      (ratios[0] || 0),
    b: id === "1407" ? 50 : ratios[1] || 0,
    u: { 1403: 30, 1413: 100, 1501: 50 }[id] ?? (ratios[2] || 0),
    seq:
      ratios[1] ||
      ["1015", "1101", "1306", "1407", "1413", "1501", "1506"].includes(id)
        ? "E"
        : "EAA",
    hp: 6000,
    err: 0,
    cap: c.max_sp ?? 0,
    gainA: skills?.a?.energy ?? 20,
    gainE: id === "1501" ? 40 : (skills?.b?.energy ?? 30),
    gainU: skills?.u?.energy ?? 5,
    auto: 1,
    truth: 0,
    independent: 100,
    joy: 0,
    laugh: 0,
    points: 0,
    joySkill: 0,
    pen: 0,

    extra: 0,
  };
}
function stats(x) {
  const c = DB.c[x.id],
    l = DB.l[x.cone],
    p = {};
  for (const item of [
    ...(l?.path === c.path ? l.properties[x.rank - 1] : []),
    ...(DB.r[x.set]?.properties.flat() || []),
  ]) {
    p[item.type] = (p[item.type] || 0) + item.value;
  }
  const base = c.atk + (l?.atk || 0);
  return {
    ...x,
    name: c.name,
    base,
    power: base * (1 + x.atk / 100 + (p.AttackAddedRatio || 0)) + x.flat,
    spd: x.speed + c.spd * (p.SpeedAddedRatio || 0),
    rate: x.cr / 100 + (p.CriticalChanceBase || 0),
    crit: x.cd / 100 + (p.CriticalDamageBase || 0),
    boost:
      (x.bonus + x.extra) / 100 +
      (p[c.element + "AddedRatio"] || 0) +
      (p.AllDamageTypeAddedRatio || 0),
    cost: (c.rarity === 5 ? 1 + x.eid : 0) + (l?.rarity === 5 ? x.rank : 0),
  };
}
/** Factors use fractions internally. The editor stores percentages. */
function multipliers({
  elation = false,
  power,
  ratio,
  bonus,
  crit,
  level,
  shred,
  res,
  vulnerable,
  broken,
  reductions = [],
  truth = 0,
  independent = 1,
  joy = 0,
  laugh = 0,
  points = 0,
}) {
  const defense = 1000 / (1000 + (200 + 10 * level) * (1 - clamp(shred, 0, 1)));
  const dr = reductions.reduce(
    (value, r) => value * (1 - clamp(r, 0, 1)),
    broken ? 1 : 0.9,
  );
  const factors = {
    ...(elation
      ? {
          等级: 7535.107,
          欢愉度: 1 + joy,
          增笑: 1 + laugh,
          笑点: 1 + (5 * points) / (points + 240),
        }
      : { 基础: power, 增伤: bonus }),
    倍率: ratio,
    双暴: crit,
    抗性: 1 - res,
    防御: defense,
    易伤: 1 + vulnerable,
    减伤: dr,
    真伤: 1 + truth,
    独立: independent,
  };
  return { amount: Object.values(factors).reduce((v, n) => v * n, 1), factors };
}
function simulate(team, f, detail = true) {
  const stage = f.stage ? STAGES[f.stage - 1] : null;
  const waves = stage
    ? stage.waves
    : [[{ ...f, resist: {}, weak: [], toughness: 0 }]];
  const party = team.map((m) => ({
    ...stats(m),
    en: (m.cap * m.energy) / 100,
    dist: 10000,
    n: 0,
    sum: 0,
    fast: 0,
    charge: 0,
    stacks: 0,
    fx: {},
    hpNow: m.hp,
    ultCount: 0,
  }));
  const by = (id) => party.find((x) => x.id === String(id));
  const elators = party.filter((x) => DB.c[x.id].path === "Elation");
  const sparkle = by(1306),
    archer = by(1015),
    tribbie = by(1403),
    wolf = by(1506),
    cast = by(1407),
    cyrene = by(1415);
  const maxSp =
    5 +
    (sparkle ? (sparkle.eid >= 4 ? 3 : 2) : 0) +
    (party.some((x) => x.cone === "23053" && DB.c[x.id].path === "Elation")
      ? Math.min(elators.length, 3)
      : 0);
  let sp = Math.min(f.sp, maxSp),
    total = 0,
    effective = 0,
    zeroCycleDamage = 0,
    turns = 0,
    time = 0,
    log = [],
    wave = -1,
    enemies = [],
    cycle = 0,
    deadline = 150,
    phase = 1,
    turb = 0,
    points = 0,
    ahaDist = 10000,
    finished = false;
  const spd = (x) => x.spd + DB.c[x.id].spd * 0.25 * x.fast;
  const ahaSpeed =
    80 +
    elators
      .map(spd)
      .sort((a, b) => b - a)
      .reduce((s, v, i) => s + v / (5 * 2 ** i), 0);
  const status = (x, k) => x?.fx[k]?.value || 0;
  function buff(x, k, value, duration) {
    x.fx[k] = { value, duration };
  }
  function all(k, v, d) {
    party.forEach((x) => buff(x, k, v, d));
  }
  const alive = () => enemies.filter((e) => e.left > 0);
  const target = () => alive()[f.target === 1 ? alive().length - 1 : 0];
  const clear = () => !enemies.some((e) => e.left > 0);
  const gain = (x, v) => {
    if ([cast, cyrene, wolf].includes(x)) return;
    x.en = clamp(x.en + v * (1 + x.err / 100), 0, x.cap);
  };
  const addSP = (n) => (sp = clamp(sp + n, 0, maxSp));
  function punch(n) {
    points += n;
    if (wolf) wolf.en = Math.min(240, wolf.en + n);
  }
  punch(elators.length);
  function record(x, action, dmg = 0, note = "", enemy = null, factors = null) {
    total += dmg;
    if (x) x.sum += dmg;
    if (detail)
      log.push({
        wave: wave + 1,
        cycle,
        time,
        slot: party.indexOf(x),
        name: x?.name || enemy?.name || "关卡",
        action,
        sp,
        en: x?.en ?? null,
        cap: x?.cap,
        dmg,
        total,
        hp: enemy
          ? Math.max(0, enemy.left)
          : alive().reduce((s, e) => s + e.left, 0),
        note,
        factors,
        points,
        target: enemy?.name || "—",
        tough: enemy?.bar,
      });
  }
  function enter() {
    wave++;
    phase = 1;
    enemies = waves[wave].map((e) => ({
      ...e,
      left: e.hp,
      dist: 10000,
      bar: e.toughness,
      def: 0,
      mark: null,
    }));
    party.forEach((x) => (x.dist = 10000));
    if (stage) {
      deadline = time + (cycle ? 100 : 150);
      ahaDist = 10000;
      turb = 0;
      record(
        null,
        "第 " + (wave + 1) + " 波",
        0,
        enemies.map((e) => e.name + " " + e.hp).join(" / "),
      );
    }
  }
  function harm(e, v) {
    if (cycle === 0) zeroCycleDamage += Math.min(e.left, v);
    effective += Math.min(e.left, v);
    e.left = Math.max(0, e.left - v);
  }
  function advancePhase() {
    if (!clear()) return;
    if (stage && wave === 1 && phase < (f.phases || 2)) {
      phase++;
      for (const e of enemies) {
        e.left = e.hp;
        e.bar = e.toughness;
        e.dist = 10000;
        e.def = 0;
        e.mark = null;
      }
      record(null, "首领阶段 " + phase);
    } else if (wave + 1 < waves.length) enter();
    else finished = true;
  }
  function attack(
    x,
    k,
    ratio,
    label,
    {
      aoe = false,
      splash = 0,
      joy = false,
      p = 0,
      bounce = false,
      bonus = 0,
      breakPower = 0,
      note = "",
      memory = false,
    } = {},
  ) {
    const primary = target();
    if (!primary) return;
    const targets = aoe || splash || bounce ? alive() : [primary];
    let sum = 0;
    const c = DB.c[x.id],
      ult = k === "u",
      special = ult || k === "follow";
    const lc =
      x.cone === "23001" && c.path === "Rogue"
        ? DB.l[x.cone].params[x.rank - 1]
        : null;
    const stacks = lc ? clamp(Math.floor((spd(x) - 100) / 10), 0, 6) : 0;
    const hpBased = ["1403", "1407", "1413", "1409", "1415", "1217"].includes(
      x.id,
    );
    const atk =
      x.power +
      x.base *
        (status(x, "atk") +
          status(x, "cipherAtk") +
          (x.cone === "23046" && c.path === "Rogue"
            ? (maxSp >= 6 ? 0.4 : 0) + 0.1 * x.stacks
            : 0));
    for (const e of targets) {
      const rate = clamp(
        x.rate +
          (x.id === "1102" && x.eid >= 1 && e.left <= e.hp * 0.8 ? 0.15 : 0) +
          (x === wolf ? x.en * 0.004 : 0),
        0,
        1,
      );
      const crit =
        1 +
        rate *
          (x.crit +
            status(x, "cd") +
            status(x, "sparkCd") +
            (memory ? status(x, "memoryCd") : 0) +
            (ult && lc ? stacks * lc[3] : 0));
      const dmgBonus =
        1 +
        x.boost +
        bonus +
        status(x, "pull") +
        status(x, "amp") +
        status(x, "hymn") +
        status(x, "chargeBuff") +
        (cyrene ? 0.2 : 0) +
        (stage && special ? 0.5 : 0) +
        (k === "a" && x.set === "102" ? 0.1 : 0) +
        (!ult && lc ? stacks * lc[2] : 0) +
        status(x, "spStacks") * (0.06 + status(x, "cipher"));
      const ignore =
        f.shred / 100 +
        (e.def ? 0.4 : 0) +
        (x.set === "108"
          ? (stage ? e.weak.includes("Quantum") : f.quantum)
            ? 0.2
            : 0.1
          : 0) +
        (sparkle?.eid >= 2 ? 0.08 * status(x, "spStacks") : 0) +
        (joy && x.cone === "23057" ? 0.2 : 0);
      const a = multipliers({
        elation: joy,
        power: hpBased ? x.hp : atk,
        ratio:
          (bounce
            ? ratio / targets.length
            : splash && e !== primary
              ? splash
              : ratio) / 100,
        bonus: dmgBonus,
        crit,
        level: e.level,
        shred: ignore,
        res:
          (e.resist[c.element] || 0) +
          f.res / 100 -
          x.pen / 100 -
          status(tribbie, "pen") -
          status(x, "yaoPen") -
          status(cast, "dragon"),
        vulnerable:
          f.vul / 100 +
          status(tribbie, "zone") +
          status(x, "omen") +
          status(x, "night"),
        broken: stage ? e.bar <= 0 : f.broken,
        reductions: [(f.dr1 || 0) / 100, (f.dr2 || 0) / 100],
        truth: x.truth / 100 + status(cyrene, "true"),
        independent: x.independent / 100,
        joy: x.joy / 100 + status(x, "joy"),
        laugh: x.laugh / 100,
        points: p,
      });
      harm(e, a.amount);
      sum += a.amount;
      let msg = note;
      if (stage && e.bar > 0 && e.weak.includes(c.element)) {
        e.bar = Math.max(0, e.bar - breakPower);
        if (!e.bar) {
          e.dist += 2500;
          msg += " 弱点击破，延后25%";
        }
      }
      record(x, label, a.amount, msg, e, a.factors);
      if (e.mark && e.left > 0) {
        harm(e, e.mark.value);
        record(e.mark.actor, "乱蝶", e.mark.value, "终结技快照", e);
      }
      if (x.id === "1102" && ult && x.eid === 6)
        e.mark = { actor: x, value: a.amount * 0.15 };
    }
    if (special && stage) turb = Math.min(15, turb + 1);
    if (status(tribbie, "zone") && k !== "zone" && !clear()) {
      const e = alive().sort((a, b) => b.left - a.left)[0];
      if (tribbie.eid >= 1) {
        harm(e, sum * 0.24);
        record(tribbie, "结界真伤", sum * 0.24, "按本次攻击总伤害的24%", e);
      }
      if (!clear()) attack(tribbie, "zone", 12 * targets.length, "结界附伤");
    }
    if (archer && x !== archer && archer.charge && k !== "zone" && !clear()) {
      archer.charge--;
      addSP(1);
      gain(archer, 5);
      attack(archer, "follow", 200, "心眼追击", {
        breakPower: 10,
        note: "战技点 +1",
      });
    }
  }
  function instant(fixed = 0) {
    const n = fixed || points;
    if (!n) return;
    if (!fixed) points = 0;
    record(null, "阿哈时刻", 0, "计入 " + n + " 笑点");
    for (const x of elators) {
      const opts = { joy: true, p: n };
      if (x.id === "1502") {
        all("omen", 0.16, 3);
        attack(x, "joy", 100, "赠君一卦", { ...opts, aoe: true });
        attack(x, "joy", 100, "爻光弹射", { ...opts, bounce: true });
      }
      if (x.id === "1501") {
        attack(x, "joy", 50, "信号溢出", { ...opts, aoe: true });
        attack(x, "joy", 500, "火花弹射", { ...opts, bounce: true });
        x.free = 2;
      }
      if (x === wolf)
        attack(x, "joy", 540, "崩坏级伤害演示", { ...opts, bounce: true });
      buff(x, "banger", status(x, "banger") + n, 2);
    }
    if (!fixed) punch(elators.length);
  }
  function lose(x, v) {
    const amount = Math.min(x.hpNow - 1, v);
    x.hpNow -= amount;
    if (cast && !status(cast, "dragon")) {
      cast.en = Math.min(cast.cap, cast.en + amount);
      buff(
        cast,
        "chargeBuff",
        Math.min(0.6, status(cast, "chargeBuff") + 0.2),
        3,
      );
    }
  }
  function burst(x, manual = false) {
    if (
      x.lastBurst === time ||
      (!manual && x.auto !== 1) ||
      !x.cap ||
      x.en + 1e-7 < x.cap ||
      clear() ||
      x.super ||
      x.done
    )
      return;
    x.lastBurst = time;
    const before = x.en;
    x.en = 0;
    gain(x, x.gainU);
    x.ultCount++;
    let note = "释放前 " + before.toFixed(1) + " / " + x.cap;
    if (x.id === "1101") {
      all("atk", 0.55, 2);
      all("cd", 0.16 * x.crit + 0.2, 2);
      note += " 全队攻暴提升";
    }
    if (x.id === "1102") buff(x, "amp", x.eid >= 3 ? 0.88 : 0.8, 2);
    if (x === sparkle) {
      addSP(x.eid >= 4 ? 5 : 4);
      all("cipher", 0.1, x.eid ? 3 : 2);
      if (x.eid) all("cipherAtk", 0.4, 3);
      note += " 谜诡";
    }
    if (x === tribbie) {
      buff(x, "zone", 0.3, 2);
      party.forEach((y) => (y.followed = false));
    }
    if (x === archer) x.charge = Math.min(4, x.charge + 2);
    if (x.id === "1217") {
      for (const y of party)
        if (y !== x && y !== wolf && y !== cast && y !== cyrene)
          y.en = Math.min(y.cap, y.en + 0.2 * y.cap);
      all("atk", 0.4, 2);
    }
    if (x === wolf) {
      x.super = 3;
      x.en = before;
      x.dist = 0;
      if (x.cone === "23057") punch(20);
    }
    if (x.id === "1501") punch(2);
    if (x.id === "1502") {
      punch(5);
      all("yaoPen", 0.2, 3);
    }
    if (x === cyrene) {
      x.done = true;
      buff(x, "true", 0.24, Infinity);
      for (const y of party) if (y !== x) y.en = y.cap;
    }
    if (x === cast) buff(x, "dragon", 0.2, 1);
    if (x.id === "1413") all("night", 0.3, 2);
    if (
      x.id === "1106" ||
      x.id === "1414" ||
      x.id === "1413" ||
      x.id === "1501" ||
      x.u
    ) {
      if (x.id === "1106") gain(x, 10);
      attack(x, "u", x.u + (x.id === "1501" ? 0.6 * x.joy : 0), "终结技", {
        note,
        breakPower: SKILLS[x.id]?.u?.bar ?? 30,
        aoe:
          SKILLS[x.id]?.u?.aoe ||
          ["1106", "1403", "1414", "1413", "1501"].includes(x.id),
      });
      if (x.id === "1106") alive().forEach((e) => (e.def = 2));
    } else
      record(
        x,
        "终结技",
        0,
        note +
          (x.id === "1101" ||
          x === sparkle ||
          x === wolf ||
          x === cast ||
          x === cyrene ||
          ["1217", "1409", "1502"].includes(x.id)
            ? ""
            : " · 效果待适配"),
      );
    if (x.id === "1502") instant(20);
    if (x === cast) {
      for (const r of [25, 33.6, 39.2, 47.6])
        attack(x, "memory", r, "死龙吐息", { aoe: true, memory: true });
      attack(x, "memory", 336, "死龙退场", { bounce: true, memory: true });
    }
    if (x.cone === "21018" && DB.c[x.id].path === DB.l[x.cone].path)
      for (const y of party)
        y.dist = Math.max(
          0,
          y.dist - DB.l[x.cone].params[x.rank - 1][0] * 10000,
        );
    if (tribbie && x !== tribbie && !x.followed && !clear()) {
      x.followed = true;
      gain(tribbie, 5);
      attack(tribbie, "follow", 18, "缇宝追击", { aoe: true, breakPower: 5 });
    }
  }
  function action(x) {
    const seq = x.seq.match(/[AE]U?/g),
      command = seq[x.n++ % seq.length],
      want = command[0] === "E",
      cost = x === archer ? 2 : (SKILLS[x.id]?.b?.cost ?? 1);
    const skill = want && (sp >= cost || x.free) && !x.super && !x.done;
    const k = skill ? "b" : "a",
      label = skill ? "战技" : "普攻";
    const count = x === archer && skill ? 5 : 1;
    x.dist = !skill && x.id === "1101" ? 7000 : 10000;
    if (cyrene && x !== cyrene && x.future !== cyrene.n) {
      x.future = cyrene.n;
      cyrene.en = Math.min(cyrene.cap, cyrene.en + 1);
    }
    for (let i = 0; i < count && !clear(); i++) {
      if (skill && sp < cost && !x.free) break;
      const start = x.en;
      if (skill && x.free) x.free--;
      else if (!x.super) addSP(skill ? -cost : (SKILLS[x.id]?.a?.recover ?? 1));
      if (skill && sparkle)
        all("spStacks", Math.min(3, status(sparkle, "spStacks") + cost), 2);
      if (x !== wolf && x !== cyrene && x !== cast)
        gain(x, skill ? x.gainE : x.gainA);
      if (x === cyrene) {
        x.en = Math.min(x.cap, x.en + (skill ? 3 : 1));
        if (skill) buff(x, "true", 0.24, 3);
      }
      if (x.id === "1106" && target().def) gain(x, 10);
      if (x.id === "1102" && skill) {
        x.fast = Math.min(x.fast + 1, x.eid >= 2 ? 2 : 1);
        x.duration = 3;
      }
      let note =
        want && !skill && !x.super && !x.done ? "战技点不足，改普攻" : "";
      if (skill && x.id === "1101" && x !== party[0]) {
        party[0].dist = 0;
        buff(party[0], "pull", 0.66, 1);
        note += " 首位立即行动，增伤66%";
      }
      if (skill && x === sparkle) {
        const t = party[0];
        if (t !== x) t.dist = Math.max(0, t.dist - 5000);
        const value = 0.45 + x.crit * (x.eid === 6 ? 0.54 : 0.24);
        buff(t, "sparkCd", value, 1);
        if (x.eid === 6 && status(t, "cipher")) all("sparkCd", value, 1);
        if (x.cone === "23034") {
          gain(x, 6);
          buff(t, "hymn", Math.min(0.45, status(t, "hymn") + 0.15), 3);
          if (++x.stacks % 2 === 0) addSP(1);
        }
        note += " 首位行动提前50%";
      }
      if (skill && x === tribbie) buff(x, "pen", 0.24, 3);
      if (skill && x.id === "1502") {
        punch(3);
        all("joy", (0.2 * x.joy) / 100, 3);
      }
      if (skill && x === wolf) punch(5);
      if (skill && x.id === "1501") punch(1);
      if (skill && x === cast) party.forEach((y) => lose(y, 0.3 * y.hpNow));
      if (skill && x.id === "1413") {
        lose(x, x.hpNow * 0.1);
        all("memoryCd", 0.24 * x.crit, 2);
      }
      if (skill && x.id === "1409") {
        let heal = 0;
        for (const y of party) {
          const h = Math.min(y.hp - y.hpNow, 0.08 * x.hp + 160);
          y.hpNow += h;
          heal += h;
        }
        x.heal = heal;
      }
      note +=
        " " +
        (x === wolf
          ? "隐藏分"
          : x === cast
            ? "新蕊"
            : x === cyrene
              ? "追忆"
              : "能量") +
        " " +
        start.toFixed(1) +
        " → " +
        x.en.toFixed(1);
      const n = status(x, "banger") || x.points;
      const value = x.super
        ? 476
        : x.done
          ? 168
          : x.id === "1501" && skill
            ? 160
            : x[k];
      if (value)
        attack(x, k, value, x.super ? "强化普攻" : label, {
          note,
          bonus: x === archer && skill ? Math.min(i, 2) : 0,
          aoe: SKILLS[x.id]?.[k]?.aoe || (x === wolf && skill) || x.done,
          splash:
            skill && x === cast
              ? 30
              : skill && x.id === "1501"
                ? 80
                : x === tribbie && !skill
                  ? 15
                  : 0,
          breakPower: SKILLS[x.id]?.[k]?.bar ?? (skill ? 20 : 10),
          joy: !!(x.super && n),
          p: n,
          bounce: !!x.super,
        });
      else record(x, label, 0, note);
      if (x.id === "1409" && x.heal) {
        attack(x, "memory", (28 * x.heal) / x.hp, "小伊卡", {
          aoe: true,
          memory: true,
        });
        x.heal = 0;
      }
      if (x.id === "1413" && skill)
        attack(x, "memory", 35, "长夜协同估算", { aoe: true, memory: true });
      if (x.super) {
        if (!--x.super) x.en = 0;
      } else if (n && (x === wolf || (x.id === "1501" && skill)))
        attack(x, "joy", x === wolf ? 40 : 60, "好活当赏", {
          joy: true,
          p: n,
          aoe: x === wolf && skill,
        });
      if (skill && x.joySkill)
        attack(x, "joy", x.joySkill, "附加欢愉", { joy: true, p: n });
      if (skill && x.cone === "23046") x.stacks = Math.min(x.stacks + 1, 4);
      if (count > 1) burst(x);
    }
    if (command.endsWith("U") && x.auto === 2 && !clear()) {
      if (x.cap && x.en >= x.cap && !x.super && !x.done) burst(x, true);
      else record(x, "未能开大", 0, "指定时点资源不足或当前状态不允许");
    } else burst(x);
    for (const [key, fx] of Object.entries(x.fx))
      if (--fx.duration <= 0) delete x.fx[key];
    if (x.duration && !--x.duration) x.fast = 0;
  }
  function bursts() {
    for (let i = 0; i < 2; i++) party.forEach(burst);
  }
  enter();
  bursts();
  while (!finished && turns < 5000) {
    if (clear()) {
      advancePhase();
      continue;
    }
    const x = party.reduce((a, b) =>
      a.dist / spd(a) <= b.dist / spd(b) ? a : b,
    );
    const e = alive().reduce((a, b) =>
      a.dist / a.speed <= b.dist / b.speed ? a : b,
    );
    const dt = Math.min(
      x.dist / spd(x),
      e.dist / e.speed,
      stage ? deadline - time : Infinity,
      points ? ahaDist / ahaSpeed : Infinity,
    );
    if (time + dt > f.limit + 1e-8) break;
    time += dt;
    for (const y of party) y.dist = Math.max(0, y.dist - spd(y) * dt);
    for (const y of alive()) y.dist = Math.max(0, y.dist - y.speed * dt);
    if (points) ahaDist = Math.max(0, ahaDist - ahaSpeed * dt);
    if (stage && time >= deadline - 1e-8) {
      cycle++;
      deadline += 100;
      record(null, "第 " + cycle + " 轮", 0, "紊流 " + turb + " 段");
      for (let j = 0; j < turb && !clear(); j++) {
        const es = alive(),
          t = es[j % es.length],
          v = t.hp * 0.012;
        harm(t, v);
        record(null, "记忆紊流", v, "按最大生命1.2%轮流分配", t);
      }
      turb = 0;
    } else if (e.dist < 1e-7) {
      e.dist = 10000;
      e.def = Math.max(0, e.def - 1);
      e.mark = null;
      if (!e.bar) e.bar = e.toughness;
      let note = "减益计时";
      if (f.hitEnergy) {
        gain(party[0], f.hitEnergy);
        note += " · 首位受击回能至 " + party[0].en.toFixed(1);
      }
      record(null, "敌方行动", 0, note, e);
    } else if (points && ahaDist < 1e-7) {
      ahaDist = 10000;
      instant();
    } else {
      turns++;
      action(x);
    }
    bursts();
  }
  return {
    total,
    effective,
    zeroCycleDamage,
    turns,
    kill: finished ? time : null,
    party,
    log,
    wave: wave + 1,
    phase,
    cycle,
    maxSp,
    ahaSpeed,
    remaining: alive().reduce((s, e) => s + e.left, 0),
  };
}
function* candidates(team, f, range, step, rotate) {
  const options = team.map((x) => {
    const list = [];
    for (let i = -Math.floor(range / step) * step; i <= range; i += step)
      for (const seq of rotate ? new Set([x.seq, "E", "A", "EA"]) : [x.seq])
        if (x.speed + i >= 1 && x.speed + i <= 500)
          list.push({ ...x, speed: x.speed + i, seq });
    return list;
  });
  const count = options.reduce((a, b) => a * b.length, 1);
  if (count > 30000)
    throw Error("共 " + count + " 组，请缩小范围或增大步长（上限 30000 组）");
  let best;
  function* visit(t) {
    if (t.length < team.length) {
      for (const x of options[t.length]) yield* visit([...t, x]);
      return;
    }
    const r = simulate(t, f, false);
    if (
      !best ||
      (r.kill ?? Infinity) < (best.kill ?? Infinity) ||
      (r.kill === best.kill &&
        (r.kill === null ? r.effective > best.effective : r.turns < best.turns))
    )
      best = { ...r, team: t };
    yield count;
  }
  yield* visit([]);
  return { ...best, count };
}

function search(...args) {
  const it = candidates(...args);
  let result;
  do {
    result = it.next();
  } while (!result.done);
  return result.value;
}
