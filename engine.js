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
    energy: ["1511", "1506"].includes(id) ? 0 : 50,
    a:
      { 1511: 50, 1407: 70, 1409: 70, 1413: 70, 1415: 70, 1403: 30, 1217: 50 }[
        id
      ] ??
      (ratios[0] || 0),
    b: id === "1511" ? 50 : id === "1407" ? 50 : ratios[1] || 0,
    u: { 1511: 200, 1403: 30, 1413: 100, 1501: 50 }[id] ?? (ratios[2] || 0),
    seq:
      ratios[1] ||
      ["1015", "1101", "1306", "1407", "1413", "1501", "1506", "1511"].includes(
        id,
      )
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
  if (typeof Relics !== "undefined") x = Relics.apply(x);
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
    baseSpeed: c.spd + (p.BaseSpeed || 0),
    spd:
      x.speed +
      (p.BaseSpeed || 0) +
      (c.spd + (p.BaseSpeed || 0)) * (p.SpeedAddedRatio || 0),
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
// A plan is a prefix of decision keys. Re-simulating a shorter prefix restores
// the exact earlier state, including nested attacks and same-AV interruptions.
function simulate(team, f, detail = true, plan, autoTail = false) {
  const manual = Array.isArray(plan);
  const interactive = manual || detail;
  const decisions = [];
  let prompt = null;
  const stage = f.stage ? STAGES[f.stage - 1] : null;
  const waves = stage
    ? stage.waves
    : [[{ ...f, resist: {}, weak: [], toughness: 0 }]];
  const party = team.map((input) => {
    const m = stats(input);
    return {
      ...m,
      cap: m.id === "1511" ? 8 : m.id === "1506" ? 60 : m.cap,
      en:
        m.id === "1511"
          ? Math.floor((8 * m.energy) / 100)
          : m.id === "1506"
            ? (60 * m.energy) / 100
            : (m.cap * m.energy) / 100,
      dist: 10000,
      n: 0,
      sum: 0,
      fast: 0,
      charge: 0,
      stacks: 0,
      fx: {},
      batches: [],
      hpNow: m.hp,
      ultCount: 0,
    };
  });
  const by = (id) => party.find((x) => x.id === String(id));
  const elators = party.filter((x) => DB.c[x.id].path === "Elation");
  const modern = stage?.id >= 30127121;
  const aha = by(1511),
    yao = by(1502),
    fire = by(1501);
  const lcParams = (x, id) =>
    x?.cone === String(id) && DB.c[x.id].path === DB.l[id].path
      ? DB.l[id].params[x.rank - 1]
      : null;
  const sign = lcParams(yao, 23054);
  const sparkle = by(1306),
    archer = by(1015),
    tribbie = by(1403),
    wolf = by(1506),
    cast = by(1407),
    cyrene = by(1415);
  const maxSp =
    5 +
    (archer ? 2 : 0) +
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
  let ascension = 0,
    emanator = null,
    forty = false,
    shielded = false,
    coneIgnore = 0,
    moments = 0,
    returned = 0,
    debtLoss = 0;
  let momentBase = null;
  const ascend = () => ascension > 0;
  const boosted = () => ascend() && aha.eid >= 2;
  const banger = (x) => x.batches.reduce((a, v) => a + v.n, 0) || x.points;
  const extraPoints = (x) =>
    x === aha && aha.eid >= 4
      ? party.reduce((s, y) => s + (y === aha ? 0 : banger(y)), 0)
      : 0;
  const traceJoy = (x) => {
    const speed = spd(x);
    if (x === aha) return speed >= 150 ? 1.5 : speed >= 125 ? 1.2 : 0;
    if (x === wolf && speed >= 160)
      return 0.5 + Math.min(100, Math.floor(speed - 160)) * 0.02;
    if (x === yao && speed >= 120)
      return 0.3 + Math.min(200, Math.floor(speed - 120)) * 0.01;
    if (x === fire)
      return clamp(Math.floor((x.power - 2000) / 100) * 0.05, 0, 0.8);
    return 0;
  };
  const ownJoy = (x) =>
    x.joy / 100 +
    traceJoy(x) +
    (x === emanator ? (aha.eid >= 5 ? 0.22 : 0.2) : 0);
  const joyOf = (x) =>
    ownJoy(x) + (status(yao, "field") ? 0.2 * ownJoy(yao) : 0);
  const wish = (n) => {
    if (aha) aha.en = Math.min(10, aha.en + n);
  };
  function supportWish() {
    if (aha && !shielded) {
      shielded = true;
      wish(1);
      record(aha, "行迹回愿", 0, "受到队友治疗或护盾，愿力 +1");
    }
  }
  function hidden(n) {
    if (wolf)
      wolf.en = Math.min(ascend() ? (boosted() ? 999 : 360) : 240, wolf.en + n);
  }
  const spd = (x) => x.spd + DB.c[x.id].spd * 0.25 * x.fast;
  const ahaSpeed =
    (aha?.baseSpeed ??
      (stage && !modern ? 80 : [80, 94, 106][f.ownership || 0])) +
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
  let focus = null;
  const defaultTarget = () => {
    const remaining = alive();
    return remaining[f.target === 1 ? remaining.length - 1 : 0];
  };
  const target = () => (focus?.left > 0 ? focus : defaultTarget());
  const clear = () => !enemies.some((e) => e.left > 0);
  const gain = (x, v) => {
    if ([cast, cyrene, wolf, aha].includes(x)) return;
    x.en = clamp(
      x.en +
        v *
          (1 + x.err / 100 + (x === yao && status(yao, "sign") ? sign[4] : 0)),
      0,
      x.cap,
    );
  };
  let bank = 0;
  function addSP(n) {
    const before = sp;
    sp = clamp(sp + n, 0, maxSp);
    if (archer && sp > before && sp >= 4) buff(archer, "archerCrit", 1.2, 1);
  }
  function punch(n) {
    points += n;
    hidden(n);
    if (aha && !forty && points >= 40) {
      forty = true;
      wish(1);
      all("cheer", aha.eid >= 5 ? 0.44 : 0.4, 3);
      record(aha, "笑点达标", 0, "愿力 +1，全队暴伤提升 3 回合");
    }
  }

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
        wish: aha?.en,
        ascension,
        banger: x ? banger(x) : 0,
        debt: enemy?.debt,
        moment: moments,
        target: enemy?.name || "—",
        tough: enemy?.bar,
      });
  }
  function enter() {
    wave++;
    phase = 1;
    enemies = waves[wave].map((e) => ({
      ...e,
      debt: aha?.eid >= 6 ? e.hp * 0.2 : 0,
      left: e.hp * (aha?.eid >= 6 ? 0.8 : 1),
      dist: 10000,
      bar: e.toughness,
      def: 0,
      mark: null,
    }));
    party.forEach((x) => (x.dist = 10000));
    debtLoss += enemies.reduce((s, e) => s + e.debt, 0);
    if (sign) yao.en = Math.min(yao.cap, yao.en + sign[5]);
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
  // Only HP inside the claimed portion is lost. Never count a claim as an extra hit.
  function harm(e, v, ally = true) {
    const lost = Math.min(e.left, v);
    if (cycle === 0) zeroCycleDamage += lost;
    effective += lost;
    e.left -= lost;
    if (ally && aha) e.debt = Math.min(e.hp, e.debt + lost * 0.25);
  }
  function advancePhase() {
    if (!clear()) return;
    if (stage && wave === 1 && phase < (f.phases || 2)) {
      phase++;
      for (const e of enemies) {
        e.debt = Math.max(
          aha?.eid >= 6 ? e.hp * 0.2 : 0,
          Math.min(e.hp * 0.1, e.debt),
        );
        debtLoss += e.debt;
        e.left = e.hp - e.debt;
        e.bar = e.toughness;
        e.dist = 10000;
        e.def = 0;
        e.mark = null;
      }
      record(null, "首领阶段 " + phase);
    } else if (wave + 1 < waves.length) {
      enter();
      wolfTechnique();
    } else finished = true;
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
      secondary = false,
      fixed = null,
      joyOverride = null,
      spent = false,
      independent = 1,
    } = {},
  ) {
    const primary = fixed ?? target();
    if (!primary) return;
    const targets = aoe || splash || bounce ? alive() : [primary];
    let sum = 0;
    const c = DB.c[x.id],
      ult = k === "u",
      special = ult || k === "follow" || (x === aha && k === "b"),
      basic = k === "a" || (x === fire && k === "b"),
      turbulence = stage && !secondary && (modern ? basic : special);
    const luck = status(yao, "sign") ? sign : null;
    const fireLC = lcParams(x, 23053);
    const wolfLC = lcParams(x, 23057);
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
          status(x, "sparkAtk") +
          status(x, "cipherAtk") +
          (x.cone === "23046" && c.path === "Rogue"
            ? (maxSp >= 6 ? 0.4 : 0) + 0.1 * x.stacks
            : 0));
    for (const e of targets) {
      const rate = clamp(
        x.rate +
          (luck?.[1] || 0) +
          (ascend() && x === aha ? (boosted() ? 0.2 : 0.12) : 0) +
          (x.id === "1102" && x.eid >= 1 && e.left <= e.hp * 0.8 ? 0.15 : 0) +
          (x === wolf ? x.en * 0.004 : 0),
        0,
        1,
      );
      const crit =
        1 +
        rate *
          (x.crit +
            (luck?.[2] || 0) +
            status(x, "cheer") +
            status(x, "archerCrit") +
            (x === yao ? 0.6 : 0) +
            (fire ? Math.min(0.8, points * 0.08) : 0) +
            (x === wolf
              ? (ascend() ? 0.4 : 0) +
                Math.min(
                  x.en * 0.008,
                  2 * Math.max(0, x.rate + (luck?.[1] || 0) + x.en * 0.004 - 1),
                )
              : 0) +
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
        status(x, "tribbieBoost") +
        status(x, "hymn") +
        status(x, "chargeBuff") +
        (cyrene ? 0.2 : 0) +
        (turbulence ? 0.5 : 0) +
        (k === "a" && x.set === "102" ? 0.1 : 0) +
        (!ult && lc ? stacks * lc[2] : 0);
      const ignore =
        f.shred / 100 +
        (e.def ? 0.4 : 0) +
        (x.set === "108"
          ? (stage ? e.weak.includes("Quantum") : f.quantum)
            ? 0.2
            : 0.1
          : 0) +
        (sparkle?.eid >= 2 ? 0.1 * status(x, "spStacks") : 0) +
        (joy && wolfLC ? wolfLC[1] : 0) +
        (joy && fireLC ? fireLC[5] * x.stacks : 0) +
        coneIgnore +
        (ascend() && fire ? (boosted() ? 0.2 : 0.15) : 0) +
        (ascend() && x === aha ? (boosted() ? 0.6 : 0.3) : 0);
      const a = multipliers({
        elation: joy,
        power: hpBased
          ? x.hp +
            (x === tribbie && status(x, "zone")
              ? 0.09 * party.reduce((s, y) => s + y.hp, 0)
              : 0)
          : atk,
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
          status(cast, "dragon") -
          (status(x, "sparkCd") ? 0.1 : 0),
        vulnerable:
          f.vul / 100 +
          (wolf?.super && wolf.eid >= 1 ? 0.2 : 0) +
          status(x, "spStacks") *
            ((sparkle?.eid >= 3 ? 0.044 : 0.04) + status(x, "cipher")) +
          status(tribbie, "zone") +
          status(x, "omen") +
          status(x, "night"),
        broken: stage ? e.toughness > 0 && e.bar <= 0 : f.broken,
        reductions: [(f.dr1 || 0) / 100, (f.dr2 || 0) / 100],
        truth: x.truth / 100 + status(cyrene, "true"),
        independent: (x.independent / 100) * independent,
        joy: joy ? (joyOverride ?? joyOf(x)) : 0,
        laugh: x.laugh / 100 + (aha?.eid >= 1 ? 0.15 : 0),
        points: p + extraPoints(x),
      });
      if (momentBase !== null) momentBase += a.amount / a.factors.真伤;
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
      if (!secondary && e.mark && e.left > 0) {
        harm(e, e.mark.value);
        record(e.mark.actor, "乱蝶", e.mark.value, "终结技快照", e);
      }
      if (x.id === "1102" && ult && x.eid === 6)
        e.mark = { actor: x, value: a.amount * 0.15 };
    }
    if (secondary) return;
    if (turbulence) turb = Math.min(15, turb + 1);
    if (tribbie && x !== tribbie) gain(tribbie, 1.5 * targets.length);
    if (yao && banger(yao) && !clear()) {
      attack(
        x,
        "luck",
        20 * (spent ? 2 : 1) * (ascend() ? (boosted() ? 1.4 : 1.2) : 1),
        "大吉大利",
        {
          secondary: true,
          joy: true,
          p: banger(yao),
          joyOverride: Math.max(joyOf(yao), joyOf(x)),
          note: spent ? "消耗战技点，合计两次" : "一次",
        },
      );
    }
    if (status(tribbie, "zone") && k !== "zone" && !clear()) {
      const e = targets
        .filter((e) => e.left > 0)
        .sort((a, b) => b.left - a.left)[0];
      if (e) {
        if (tribbie.eid >= 1) {
          harm(e, sum * 0.24);
          record(tribbie, "结界真伤", sum * 0.24, "按本次攻击总伤害的24%", e);
        }
        if (e.left > 0)
          attack(tribbie, "zone", 12 * targets.length, "结界附伤", {
            secondary: true,
            fixed: e,
          });
      }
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
    if (clear()) return;
    moments++;

    record(
      null,
      "阿哈时刻",
      0,
      (fixed ? "额外回合 · 不消耗" : "常规回合 · 消耗") +
        n +
        (ascend() ? " 爽点" : " 笑点"),
    );
    momentBase = 0;
    // Performance numbers 116, 144, 999. Aeon always performs last.
    for (const x of [yao, fire, wolf].filter(Boolean)) {
      const opts = { joy: true, p: n };
      if (x === yao) {
        all("omen", 0.16, 3);
        attack(x, "joy", 100, "赠君一卦", { ...opts, aoe: true });
        attack(x, "joy", 100, "爻光弹射", {
          ...opts,
          bounce: true,
          secondary: true,
        });
        addSP(1);
      }
      if (x === fire) {
        const factor = ascend() ? (boosted() ? 2.2 : 1.5) : 1;
        attack(x, "joy", 50 * factor, "信号溢出", { ...opts, aoe: true });
        attack(x, "joy", 500 * factor, "火花弹射", {
          ...opts,
          bounce: true,
          secondary: true,
        });
        x.free = (x.free || 0) + 2;
      }
      if (x === wolf) {
        x.boxReady = true;
        hidden((n >= 20 ? 20 : 0) + (n >= 40 ? 20 : 0) + (x.super ? 0 : 15));
        if (x.super)
          attack(x, "joy", 540, "崩坏级伤害演示", { ...opts, bounce: true });
        else record(x, "普通欢愉技", 0, "获得隐藏分");
      }
    }
    if (aha) {
      wish(1);
      attack(
        aha,
        "joy",
        aha.eid >= 5 ? 66 : aha.eid >= 3 ? 63 : 60,
        "阿哈压轴",
        { joy: true, p: n, aoe: true },
      );
      const enemiesLeft = alive(),
        fraction = aha.eid >= 4 ? 0.25 : 0.2;
      for (const e of enemiesLeft) {
        const v = (momentBase * fraction) / enemiesLeft.length;
        harm(e, v);
        record(
          aha,
          "压轴真伤",
          v,
          "本次非真伤 " +
            momentBase.toFixed(1) +
            " × " +
            fraction * 100 +
            "% ÷ " +
            enemiesLeft.length,
          e,
        );
      }
    }
    momentBase = null;
    for (const x of elators) x.batches.push({ n, duration: x === yao ? 3 : 2 });
    if (ascend()) hidden(Math.floor(n * (boosted() ? 0.4 : 0.2)));
    forty = false;
    const refund = !fixed && ascend() ? Math.floor(n * 0.1) : 0;
    returned += refund;
    if (!fixed) {
      points = Math.max(0, points - n);
      punch((f.afterMoment ?? elators.length) + refund);
    }
    record(
      null,
      "时刻结算",
      0,
      "各获得 " +
        n +
        (ascend() ? " 绝活共赏" : " 好活当赏") +
        (refund ? "，返还 " + refund + " 爽点" : ""),
    );
  }
  // Count guaranteed drops only. Optional rewards model a fixed outcome.
  function wolfTechnique() {
    if (!f.tech || !wolf || clear()) return;
    attack(wolf, "box", 90, "秘技盲盒", {
      joy: true,
      p: 99,
      bounce: true,
      secondary: true,
      note: "固定计入 99 点好活当赏",
    });
    punch(3);
    record(wolf, "怪怪怪味豆", 0, "秘技笑点 +3");
  }
  function box(count, source) {
    if (!wolf?.super || !banger(wolf)) return;
    for (let i = 0; i < count && !clear(); i++) {
      const before = wolf.sum;
      attack(wolf, "box", 90, "头号补给盲盒", {
        joy: true,
        p: banger(wolf),
        bounce: true,
        secondary: true,
        note: source,
      });
      if (f.box === 1 && !clear()) {
        const e = alive().sort((a, b) => b.left - a.left)[0],
          v = (wolf.sum - before) * 0.2;
        harm(e, v);
        record(wolf, "超超超大剑", v, "盲盒总伤的 20%", e);
      }
      if (f.box === 2) {
        addSP(2);
        record(wolf, "爆爆爆炸蛋", 0, "战技点 +2");
      }
      if (f.box === 3) {
        punch(3);
        record(wolf, "怪怪怪味豆", 0, "笑点 +3");
      }
    }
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
  function decide(type, options, suggested, reason = "") {
    const awaitingChoice =
      manual && (!autoTail || decisions.length < plan.length);
    const key = awaitingChoice ? plan[decisions.length] : suggested;
    const selected = options.find((o) => o.key === key);
    const event = {
      type,
      time,
      wave: wave + 1,
      cycle,
      phase,
      logIndex: log.length,
    };
    if (!selected) {
      prompt = {
        ...event,
        slot: options[0].slot,
        options,
        suggested,
        reason,
        sp,
        points,
      };
      return null;
    }
    decisions.push({ ...event, ...selected, options });
    return selected;
  }

  // Omit target variants for party buffs, area attacks and random bounces.
  // The bare key always follows the configured focus order, even on wave 2.
  function choices(x, k, key, label) {
    const slot = party.indexOf(x);
    const available = alive();
    if (available.length < 2 || !canAim(x, k)) return [{ slot, key, label }];
    const primary = defaultTarget();
    return [primary, ...available.filter((e) => e !== primary)].map((e) => {
      const index = enemies.indexOf(e);
      return {
        slot,
        key: e === primary ? key : key + "@" + index,
        label: label + " · " + e.name,
        target: index,
      };
    });
  }
  function isArea(x, k) {
    if (SKILLS[x.id]?.[k]?.aoe) return true;
    if (k === "u")
      return (
        x === aha || ["1106", "1403", "1414", "1413", "1501"].includes(x.id)
      );
    return ((x === wolf || x === aha) && k === "b") || x.done;
  }
  function canAim(x, k) {
    if (isArea(x, k) || (x.super && k !== "u")) return false;
    return !!x[k] || (x === fire && k === "b");
  }
  const ready = (x) =>
    x.lastBurst !== time &&
    x.cap > 0 &&
    x.en + 1e-7 >= x.cap &&
    !x.super &&
    !x.done;
  // A skip passes the entire current interrupt window. Reopen it only after
  // a real event, never because the same frame was checked a second time.
  let deferred = false;
  function offerBurst(preferred) {
    if (prompt || deferred || clear()) return false;
    let caster = preferred;
    const savedFocus = focus;
    if (interactive) {
      const options = party
        .filter(ready)
        .flatMap((x) =>
          choices(x, "u", "u:" + party.indexOf(x), x.name + "终结技"),
        );
      if (!options.length) return false;
      options.push({ slot: -1, key: "skip", label: "暂缓全部终结技" });
      const selected = decide(
        "burst",
        options,
        preferred ? "u:" + party.indexOf(preferred) : "skip",
      );
      if (!selected) return false;
      if (selected.key === "skip") {
        deferred = true;
        return false;
      }
      caster = party[selected.slot];
      focus = enemies[selected.target] || null;
    }
    if (!caster) return false;
    burst(caster);
    focus = savedFocus;
    return true;
  }

  // Manual-only inserts. A cast can refill another teammate at the same AV.
  // Auto records one pass so every prefix replays through the same windows.
  function optionalBursts() {
    if (!interactive) return;
    while (offerBurst(null)) {
      if (!party.some(ready)) break;
    }
  }
  function burst(x) {
    x.lastBurst = time;
    const before = x.en;
    x.en = x === aha ? before - 8 : 0;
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
      const restored = x.eid >= 4 ? 7 : 6;
      bank = Math.min(10, bank + Math.max(0, sp + restored - maxSp));
      addSP(restored);
      all("cipher", x.eid >= 5 ? 0.0648 : 0.06, 3);
      note += " 溢出储存 " + bank;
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
        if (y !== x && y !== wolf && y !== cast && y !== cyrene && y !== aha)
          y.en = Math.min(y.cap, y.en + 0.2 * y.cap);
      all("atk", 0.4, 2);
    }
    if (x === wolf) {
      x.boxReady = true;
      x.super = 3;
      x.en = before;
      x.dist = 0;
      hidden(20);
      if (x.cone === "23057") punch(DB.l[x.cone].params[x.rank - 1][2]);
    }
    if (x === fire) {
      const tier = Math.min(elators.length, 3) - 1;
      punch(2 + [2, 4, 8][tier]);
      x.free = (x.free || 0) + [1, 1, 4][tier];
    }
    if (x.id === "1502") {
      if (sign) buff(x, "sign", 1, sign[3]);
      punch(5);
      all("yaoPen", 0.2, 3);
    }
    if (x === cyrene) {
      x.done = true;
      buff(x, "true", 0.24, Infinity);
      for (const y of party) if (y !== x && y !== aha) y.en = y.cap;
    }
    if (x === cast) buff(x, "dragon", 0.2, 1);
    if (x.id === "1413") all("night", 0.3, 2);
    if (x === aha) {
      ascension = 3;
      shielded = false;
      ahaDist = Math.max(0, ahaDist - 2000);
      const scale = aha.eid >= 3 ? 1.08 : 1;
      attack(x, "u", x.u * scale, "终结技", {
        aoe: true,
        joy: true,
        p: banger(x),
        breakPower: 20,
        note: note + " · 升格 3 回合，阿哈时刻提前 20%",
      });
      attack(x, "u", 300 * scale, "终结技弹射", {
        bounce: true,
        secondary: true,
        joy: true,
        p: banger(x),
      });
      if (x.eid >= 6 && x.ultCount === 1) {
        ahaDist = 0;
        punch(100);
      }
    } else if (
      x.id === "1106" ||
      x.id === "1414" ||
      x.id === "1413" ||
      x.id === "1501" ||
      x.u
    ) {
      if (x.id === "1106") gain(x, 10);
      attack(x, "u", x.u + (x === fire ? 60 * joyOf(x) : 0), "终结技", {
        note,
        breakPower: SKILLS[x.id]?.u?.bar ?? 30,
        aoe: isArea(x, "u"),
      });
      if (x.id === "1106") alive().forEach((e) => (e.def = 2));
      if (x === fire && banger(x))
        attack(x, "joy", 48, "火花终结技附伤", {
          joy: true,
          p: banger(x),
          aoe: true,
          secondary: true,
        });
    } else {
      if (stage && !modern) turb = Math.min(15, turb + 1);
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
    }
    if (x === yao) {
      instant(20);
      if (ascend()) {
        x.en = Math.min(x.cap, x.en + (boosted() ? 30 : 12));
        punch(10);
        record(x, "升格回能", 0, "额外获得 10 爽点");
      }
    }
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
      buff(
        tribbie,
        "tribbieBoost",
        Math.min(2.16, status(tribbie, "tribbieBoost") + 0.72),
        3,
      );
      x.followed = true;
      gain(tribbie, 5);
      attack(tribbie, "follow", 18, "缇宝追击", { aoe: true, breakPower: 5 });
    }
  }
  function action(x) {
    if (x === aha && ascension > 0) {
      if (!--ascension) record(x, "升格结束");
    }
    if (x === emanator) {
      const hadWish = ready(aha);
      wish(1);
      record(aha, "令使回愿", 0, x.name + " 回合开始，愿力 +1");
      if (interactive && !hadWish && ready(aha)) {
        optionalBursts();
        if (prompt || clear()) return;
      }
    }
    if (x === yao && status(x, "field") && !--x.fx.field.value)
      delete x.fx.field;
    const seq = x.seq.match(/[AE]U?/g),
      command = seq[x.n % seq.length],
      want = command[0] === "E",
      cost = x === archer ? 2 : (SKILLS[x.id]?.b?.cost ?? 1);
    const canSkill = (sp >= cost || x.free) && !x.super && !x.done;
    let skill = want && canSkill;
    if (interactive) {
      const options = choices(x, "a", "A", x.super ? "强化普攻" : "普攻");
      if (canSkill) options.push(...choices(x, "b", "E", "战技"));
      const reason =
        x.super || x.done
          ? "当前形态仅可普攻"
          : canSkill
            ? ""
            : "战技需要 " + cost + " 点，当前仅有 " + sp + " 点";
      const selected = decide("turn", options, skill ? "E" : "A", reason);
      if (!selected) return;
      skill = selected.key.startsWith("E");
      focus = enemies[selected.target] || null;
    }
    x.n++;
    turns++;
    const k = skill ? "b" : "a",
      label = skill ? "战技" : "普攻";
    let iSpent = 0;
    const count = x === archer && skill ? 5 : 1;
    x.dist = !skill && x.id === "1101" ? 7000 : 10000;
    if (cyrene && x !== cyrene && x.future !== cyrene.n) {
      x.future = cyrene.n;
      cyrene.en = Math.min(cyrene.cap, cyrene.en + 1);
    }
    for (let i = 0; i < count && !clear(); i++) {
      if (skill && sp < cost && !x.free) break;
      deferred = false;
      const start = x.en;
      const spent = skill && cost > 0 && (!x.free || x === fire);
      if (skill && x.free) x.free--;
      else if (!x.super) addSP(skill ? -cost : (SKILLS[x.id]?.a?.recover ?? 1));
      if (spent) iSpent += cost;
      if (spent && status(x, "sparkCd") && sparkle) gain(sparkle, 1);
      if (spent && x === fire && lcParams(x, 23053))
        x.stacks = Math.min(4, x.stacks + 1);
      if (spent && sparkle)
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
        want && !canSkill && !x.super && !x.done ? "战技点不足，改普攻" : "";
      if (skill && x.id === "1101" && x !== party[0]) {
        party[0].dist = 0;
        buff(party[0], "pull", 0.66, 1);
        note += " 首位立即行动，增伤66%";
      }
      if (skill && x === sparkle) {
        const t = party[0];
        if (t !== x) t.dist = Math.max(0, t.dist - 5000);
        const value =
          (x.eid >= 3 ? 0.486 : 0.45) +
          x.crit * (x.eid === 6 ? 0.564 : x.eid >= 3 ? 0.264 : 0.24);
        buff(t, "sparkCd", value, 2);
        if (x.eid === 6 && status(t, "cipher")) all("sparkCd", value, 2);
        if (x.cone === "23034") {
          gain(x, 6);
          buff(t, "hymn", Math.min(0.45, status(t, "hymn") + 0.15), 3);
          if (++x.stacks % 2 === 0) addSP(1);
        }
        note += " 首位行动提前50%";
      }
      if (skill && x === tribbie) buff(x, "pen", 0.24, 3);
      if (x === aha) {
        wish(1);
        if (skill) {
          emanator =
            party[f.emanator || 0] === aha
              ? party.find((y) => y !== aha)
              : party[f.emanator || 0];
          const lc = lcParams(x, 23065);
          if (emanator) {
            if (lc) {
              punch(lc[1]);
              coneIgnore = Math.max(coneIgnore, lc[3]);
            }
            addSP(1);
            note += " 令使 " + emanator.name + "，返还 1 战技点";
          }
        }
      }
      if (skill && ["1409", "1217", "1414"].includes(x.id)) supportWish();
      if (x === yao) {
        if (skill) buff(x, "field", 3, Infinity);
        if (status(x, "field")) punch(3);
      }
      if (skill && x === wolf) punch(5);
      if (skill && x === fire) {
        if (f.gift) {
          addSP(2);
          punch(
            2 +
              (ascend()
                ? Math.min(boosted() ? 12 : 8, Math.floor(banger(x) / 10))
                : 0),
          );
          note += " 红红火火";
        } else {
          punch(1);
          note += " 恍恍惚惚";
        }
      }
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
          : x === aha
            ? "愿力"
            : x === cast
              ? "新蕊"
              : x === cyrene
                ? "追忆"
                : "能量") +
        " " +
        start.toFixed(1) +
        " → " +
        x.en.toFixed(1);
      const n = banger(x);
      const value = x.super
        ? 340
        : x.done
          ? 168
          : x.id === "1501" && skill
            ? 120
            : x === aha
              ? x[k] *
                ((skill && x.eid >= 5) || (!skill && x.eid >= 3) ? 1.1 : 1)
              : x[k];
      if (value)
        attack(x, k, value, x.super ? "强化普攻" : label, {
          note,
          spent,
          independent: x.super
            ? 1 + 0.15 * Math.min(2, Math.floor(x.en / 60))
            : 1,
          bonus: x === archer && skill ? Math.min(i, 2) : 0,
          aoe: isArea(x, k),
          splash:
            skill && x === cast
              ? 30
              : skill && x.id === "1501"
                ? 60
                : x === yao && !skill
                  ? 30
                  : x === tribbie && !skill
                    ? 15
                    : 0,
          breakPower: SKILLS[x.id]?.[k]?.bar ?? (skill ? 20 : 10),
          joy: x === aha || !!(x.super && n),
          p: n,
          bounce: !!x.super,
        });
      else record(x, label, 0, note);
      if (x === aha && skill && emanator)
        attack(emanator, "additional", 20, "令使附伤", {
          secondary: true,
          aoe: true,
          joy: true,
          p: banger(emanator),
        });
      if (x.id === "1409" && x.heal) {
        attack(x, "memory", (28 * x.heal) / x.hp, "小伊卡", {
          aoe: true,
          memory: true,
        });
        x.heal = 0;
      }
      if (x.id === "1413" && skill)
        attack(x, "memory", 35, "长夜协同估算", { aoe: true, memory: true });
      if (spent && wolf?.super && wolf.boxReady && banger(wolf)) {
        wolf.boxReady = false;
        box(1, "消耗战技点 · 首次必触发");
      }
      if (x.super) {
        box(3, "强化普攻 · 固定触发");
        if (!--x.super) x.en = x.eid >= 1 ? Math.floor(x.en * 0.2) : 0;
      } else if (n && (x === wolf || (x.id === "1501" && skill)))
        attack(x, "joy", 40, "好活当赏", {
          secondary: true,
          splash: x === fire ? 20 : 0,
          joy: true,
          p: n,
          aoe: x === wolf && skill,
        });
      if (n && x === fire && skill)
        attack(x, "joy", 20, "互动附伤", { joy: true, p: n, secondary: true });
      if (skill && x.joySkill)
        attack(x, "joy", x.joySkill, "附加欢愉", { joy: true, p: n });
      if (skill && x.cone === "23046") x.stacks = Math.min(x.stacks + 1, 4);
      if (i + 1 < count && !clear()) {
        // Archer can insert an ultimate between consecutive shots, including
        // a teammate's skill-point recovery that extends the chain.
        const immediate = x.auto === 1 && ready(x);
        if (immediate || (interactive && (sp >= cost || x.free))) {
          if (immediate) offerBurst(x);
          if (sp >= cost || x.free) optionalBursts();
          if (prompt) return;
        }
      }
    }
    focus = null;
    const scheduled = command.endsWith("U") && x.auto === 2 && !clear();
    if (scheduled && !(x.cap && x.en >= x.cap && !x.super && !x.done)) {
      record(x, "未能开大", 0, "指定时点资源不足或当前状态不允许");
    } else if (ready(x) && (scheduled || x.auto === 1)) {
      offerBurst(x);
      if (prompt) return;
    }
    for (const [key, fx] of Object.entries(x.fx))
      if (--fx.duration <= 0) delete x.fx[key];
    x.batches = x.batches.filter((v) => --v.duration > 0);
    if (bank && sp < maxSp) {
      const refill = Math.min(bank, maxSp - sp);
      addSP(refill);
      bank -= refill;
      record(sparkle, "储备回点", 0, "恢复 " + refill + " 点，剩余 " + bank);
    }
    if (x === archer && skill && iSpent >= 3 && sparkle) sparkle.free = 1;
    if (x.duration && !--x.duration) x.fast = 0;
  }
  function bursts() {
    if (prompt || deferred || clear()) return;
    // Keep the original two ordered passes for automatic casts, including
    // a later slot recharging an earlier one. Recheck after each interruption.
    for (let i = 0; i < 2; i++) {
      for (const x of party) {
        if (x.auto === 1 && ready(x) && !offerBurst(x)) return;
      }
    }
    optionalBursts();
  }
  enter();
  punch(elators.length ? (f.opening ?? elators.length) : 0);
  if (sign) buff(yao, "sign", 1, sign[3]);
  if (archer) archer.charge = 1;
  if (sparkle) all("sparkAtk", 0.45, Infinity);
  if (tribbie) gain(tribbie, 30);
  if (aha) {
    aha.dist = 7000;
    if (aha.eid >= 1) wish(5);
    record(
      aha,
      "星神入场",
      0,
      "自身行动提前 30%，阿哈时刻速度 " + ahaSpeed.toFixed(2),
    );
  }
  if (f.tech) {
    if (yao) {
      buff(yao, "field", 3, Infinity);
      punch(3);
      record(yao, "秘技结界", 0, "免费展开结界");
    }
    wolfTechnique();
    if (aha) instant(20);
    if (sparkle) {
      addSP(3);
      gain(sparkle, 20);
      record(sparkle, "秘技入场", 0, "战技点 +3，基础能量 +20");
    }
    if (tribbie) buff(tribbie, "pen", 0.24, 3);
    if (archer) {
      archer.charge++;
      attack(archer, "tech", 200, "秘技攻击", { aoe: true });
    }
  }
  bursts();
  while (!prompt && !finished && turns < 5000) {
    deferred = false;
    if (clear()) {
      advancePhase();
      if (!finished) optionalBursts();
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
      elators.length ? ahaDist / ahaSpeed : Infinity,
    );
    if (time + dt > f.limit + 1e-8) break;
    time += dt;
    for (const y of party) y.dist = Math.max(0, y.dist - spd(y) * dt);
    for (const y of alive()) y.dist = Math.max(0, y.dist - y.speed * dt);
    if (elators.length) ahaDist = Math.max(0, ahaDist - ahaSpeed * dt);
    if (stage && time >= deadline - 1e-8) {
      cycle++;
      deadline += 100;
      record(null, "第 " + cycle + " 轮", 0, "紊流 " + turb + " 段");
      for (let j = 0; j < turb && !clear(); j++) {
        const es = alive(),
          t = es[j % es.length],
          rate = modern && wave === 0 ? 0.02 : 0.012,
          v = t.hp * rate;
        harm(t, v, false);
        record(
          null,
          "记忆紊流",
          v,
          "按最大生命 " + rate * 100 + "% 轮流分配",
          t,
        );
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
    } else if (elators.length && ahaDist < 1e-7) {
      ahaDist = 10000;
      instant();
    } else {
      action(x);
    }
    bursts();
  }
  return {
    prompt,
    decisions,
    sp,
    time,
    enemies,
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
    moments,
    returned,
    debtLoss,
    ascension,
    points,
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
      (r.kill ?? Infinity) < (best.kill ?? Infinity) - 1e-7 ||
      (r.kill === null &&
        best.kill === null &&
        r.effective > best.effective + 1e-7) ||
      (r.kill !== null &&
        best.kill !== null &&
        Math.abs(r.kill - best.kill) < 1e-7 &&
        r.turns < best.turns)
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

// Explore alternative actions, keeping the best few prefixes at each depth.
// An override only fixes the decisions through that event. Later turns use
// the configured automatic policy on the newly simulated state.
function* exploreRotations(team, field, depth = 2, windowSize = 80) {
  const baseline = simulate(team, field, false, [], true);
  const score = (r) => ({
    kill: r.kill,
    turns: r.turns,
    effective: r.effective,
    total: r.total,
  });
  const compare = (a, b) => {
    if (a.kill == null && b.kill == null)
      return b.effective - a.effective || a.turns - b.turns;
    const gap = (a.kill ?? Infinity) - (b.kill ?? Infinity);
    return Math.abs(gap) > 1e-7 ? gap : a.turns - b.turns;
  };
  const first = {
    ...score(baseline),
    decisions: baseline.decisions,
    edits: [],
    start: 0,
  };
  let wave = [first],
    tested = 0;
  const best = [];
  for (let n = 0; n < depth; n++) {
    const frontier = [];
    for (const row of wave) {
      const keys = row.decisions.map((d) => d.key);
      for (let i = row.start; i < Math.min(windowSize, keys.length); i++) {
        const step = row.decisions[i];
        for (const opt of step.options) {
          if (opt.key === step.key) continue;
          const plan = [...keys.slice(0, i), opt.key];
          const v = simulate(team, field, false, plan, true);
          if (v.prompt) continue;
          const edits = [
            ...row.edits,
            {
              time: step.time,
              index: i,
              slot: step.slot,
              from: step.label,
              to: opt.label,
            },
          ];
          const item = { ...score(v), edits, plan, start: i + 1 };
          if (compare(item, first) < 0) {
            best.push(item);
            best.sort(compare);
            best.length = Math.min(5, best.length);
          }
          if (n + 1 < depth) {
            frontier.push({ ...item, decisions: v.decisions });
            frontier.sort(compare);
            frontier.length = Math.min(4, frontier.length);
          }
          yield ++tested;
        }
      }
    }
    wave = frontier;
  }
  return { baseline: score(baseline), best, tested, depth, windowSize };
}
