const fs = require("node:fs"),
  assert = require("node:assert/strict");
const source = [
  "data.js",
  "skills.js",
  "stages.js",
  "reference.js",
  "engine.js",
]
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n");
new Function(
  "assert",
  source +
    "\n(" +
    function () {
      const x = { ...member("1102"), speed: 100, seq: "E" };
      assert.equal(x.b, 220);
      assert.equal(member("1106").b, 210);
      const f = {
        level: 80,
        limit: 100,
        speed: 90,
        hp: 1e8,
        sp: 0,
        res: 0,
        vul: 0,
        shred: 0,
        broken: 1,
        quantum: 0,
      };
      assert.equal(simulate([x], { ...f, limit: 99 }).turns, 0);
      const a = simulate([x], f);
      assert.equal(a.log[0].action, "普攻");
      assert.equal(a.log[0].sp, 1);
      assert.equal(a.log[0].time, 100);
      assert.equal(simulate([x], { ...f, hp: 1 }).kill, 100);
      assert.equal(
        search([x], { ...f, hp: 1 }, 4, 2, false).team[0].speed,
        104,
      );
      const y = { ...member("1002"), speed: 100, a: 100, cr: 0, bonus: 0 };
      assert.equal(simulate([y], f).total, stats(y).power / 2);
      for (const id in DB.c)
        assert.ok(
          Number.isFinite(
            simulate([member(id)], { ...f, limit: 350, sp: 3 }).total,
          ),
          id,
        );
      for (const cone in DB.l)
        for (let rank = 1; rank <= 5; rank++)
          assert.ok(Number.isFinite(stats({ ...x, cone, rank }).power), cone);

      const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " != " + b);
      const d = {
        power: 3000,
        ratio: 2,
        bonus: 1.4,
        crit: 2.5,
        level: 95,
        shred: 0.4,
        res: 0.2,
        vulnerable: 0.3,
        broken: false,
        reductions: [0.2, 0.3],
        truth: 0.1,
        independent: 1.25,
      };
      const direct = multipliers(d);
      near(
        direct.amount,
        3000 *
          2 *
          1.4 *
          2.5 *
          0.8 *
          (100 / 169) *
          1.3 *
          0.9 *
          0.8 *
          0.7 *
          1.1 *
          1.25,
      );
      const joy = { ...d, elation: true, points: 60, joy: 1.5, laugh: 0.25 };
      near(
        multipliers(joy).amount,
        7535.107 *
          2.5 *
          1.25 *
          2 *
          2 *
          2.5 *
          0.8 *
          (100 / 169) *
          1.3 *
          0.9 *
          0.8 *
          0.7 *
          1.1 *
          1.25,
      );
      near(
        multipliers(joy).amount,
        multipliers({ ...joy, power: 0, bonus: 0 }).amount,
      );
      near(multipliers({ ...d, shred: 1.1 }).factors.防御, 1);
      const up = (level, shred) =>
        multipliers({ ...d, level, shred: shred + 0.1 }).amount /
        multipliers({ ...d, level, shred }).amount;
      assert.ok(up(95, 0.8) > up(95, 0.2) && up(95, 0.2) > up(80, 0.2));
      const e = { ...y, seq: "E", energy: 70 };
      const manual = simulate([{ ...e, auto: 2, seq: "EAU" }], {
        ...f,
        sp: 1,
        limit: 200,
      });
      assert.equal(manual.log.find((e) => e.action === "终结技").time, 200);
      const ready = simulate([e], { ...f, sp: 1 });
      assert.deepEqual(
        ready.log.map((o) => o.action),
        ["战技", "终结技"],
      );
      assert.equal(ready.party[0].en, 5);
      assert.equal(
        simulate([{ ...e, auto: 0 }], { ...f, sp: 1 }).party[0].en,
        100,
      );
      assert.equal(member("1502").gainA, 30);
      assert.equal(
        simulate([{ ...member("1407"), speed: 100 }], f).log[0].action,
        "战技",
      );
      let hp = 0;
      for (let i = 0; i < 3; i++) {
        const { team, f: field } = reference(i);
        const r = simulate(team, field);
        assert.ok(
          r.log.some((o) => o.action === "战技") &&
            r.log.some((o) => o.action === "终结技"),
        );
        assert.ok(
          r.log.every(
            (o, j) =>
              Number.isFinite(o.dmg) &&
              o.sp >= 0 &&
              o.sp <= r.maxSp &&
              (!j || o.time >= r.log[j - 1].time),
          ),
        );
        near(r.total, simulate(team, field, false).total);
        if (i === 1) assert.ok(r.log.some((o) => o.action === "心眼追击"));
        if (i === 2) assert.ok(r.log.some((o) => o.factors?.笑点 > 1));
        hp +=
          STAGES[i].waves[0].reduce((s, e) => s + e.hp, 0) +
          STAGES[i].waves[1][0].hp * 2;
      }
      assert.equal(hp, 62513216);
      assert.equal(hp - 62513213, 3);
      const clear = simulate(
        [
          {
            ...y,
            seq: "A",
            a: 9999,
            flat: 9999,
            independent: 999,
            truth: 999,
            speed: 400,
            auto: 0,
          },
        ],
        { ...reference(0).f, sp: 0 },
      );
      assert.equal(clear.phase, 2);
      assert.equal(clear.cycle, 0);
      assert.equal(clear.kill, 100);
      assert.equal(clear.log.find((o) => o.action === "第 2 波").sp, 2);
      assert.ok(clear.effective < clear.total);
      // Slots 2–4 must obey their burst policy even at full energy.
      const disabled = [x, y, e, member("1003")].map((m) => ({
        ...m,
        energy: 100,
        auto: 0,
      }));
      assert.equal(
        simulate(disabled, f).party.reduce((s, m) => s + m.ultCount, 0),
        0,
      );
      assert.deepEqual(
        STAGES.slice(3).map((o) => o.id),
        [30127121, 30127122, 30127123],
      );
      assert.deepEqual(
        STAGES.slice(3).flatMap((o) => o.waves.flat().map((e) => e.hp)),
        [
          4462237, 3718531, 19832163, 4650782, 4134028, 15502607, 2618684,
          5237367, 16366772,
        ],
      );
      const modern = reference(3),
        played = simulate(modern.team, modern.f);
      for (let i = 3; i < 6; i++) {
        const cfg = reference(i),
          res = simulate(cfg.team, cfg.f);
        near(res.total, simulate(cfg.team, cfg.f, false).total);
        near(
          res.total,
          res.log.reduce((s, o) => s + o.dmg, 0),
        );
        assert.ok(
          res.log.every(
            (o, j) =>
              o.sp >= 0 &&
              o.sp <= res.maxSp &&
              Number.isFinite(o.hp) &&
              (!j || o.time >= res.log[j - 1].time),
          ),
        );
      }
      const basic = simulate([{ ...y, seq: "A", auto: 0 }], {
        ...modern.f,
        limit: 150,
      });
      const skill = simulate([{ ...x, auto: 0 }], { ...modern.f, limit: 150 });
      near(basic.log.find((o) => o.action === "普攻").factors.增伤, 1.5);
      near(basic.log.find((o) => o.action === "记忆紊流").dmg, 4462237 * 0.02);
      assert.ok(!skill.log.some((o) => o.action === "记忆紊流"));
      const onlyWolf = { ...member("1506"), speed: 150 };
      for (const [ownership, base] of [80, 94, 106].entries()) {
        near(simulate([onlyWolf], { ...f, ownership }).ahaSpeed, base + 30);
        near(
          simulate([onlyWolf], { ...reference(2).f, limit: 1, ownership })
            .ahaSpeed,
          110,
        );
      }
      const god = { ...member("1511"), speed: 140, cone: "23065" };
      const solo = simulate([god], { ...f, tech: 1, opening: 12, limit: 1 });
      near(solo.ahaSpeed, 106 + 152 / 5);
      assert.equal(solo.points, 12);
      assert.equal(solo.party[0].en, 1);
      assert.equal(
        solo.log.find((o) => o.action === "阿哈压轴").factors.欢愉度,
        2.5,
      );
      const first = played.log.filter((o) => o.moment === 1 && o.time === 0);
      const main = first.filter((o) => o.factors);
      assert.equal(main.at(-1).action, "阿哈压轴");
      assert.equal(main[0].action, "赠君一卦");
      near(main[0].factors.倍率, 1);
      assert.ok(
        first.findIndex((o) => o.action === "普通欢愉技") >
          first.findIndex((o) => o.action === "火花弹射"),
      );
      const truth = first.filter((o) => o.action === "压轴真伤");
      assert.equal(truth.length, 2);
      near(truth[0].dmg, truth[1].dmg);
      near(
        truth[0].dmg * 2,
        main.reduce((s, o) => s + o.dmg / o.factors.真伤, 0) * 0.2,
      );
      assert.ok(played.log.some((o) => o.action === "令使回愿"));
      assert.ok(played.log.some((o) => o.action === "头号补给盲盒"));
      assert.ok(played.party[3].ultCount > 0 && played.returned > 0);
      near(
        played.log.find((o) => o.slot === 3 && o.action === "战技").time,
        7000 / 155,
      );
      const start = simulate([{ ...god, eid: 1, energy: 100, truth: 100 }], {
        ...f,
        tech: 1,
        limit: 1,
      });
      assert.equal(start.party[0].en, 2);
      assert.equal(start.ascension, 3);
      near(
        start.log.find((o) => o.action === "压轴真伤").dmg,
        start.log.find((o) => o.action === "阿哈压轴").dmg * 0.1,
      );
      const quick = simulate([{ ...god, energy: 100 }], {
        ...f,
        limit: 60,
        opening: 20,
        afterMoment: 0,
      });
      near(
        quick.log.find((o) => o.action === "阿哈时刻").time,
        8000 / quick.ahaSpeed,
      );
      assert.equal(quick.returned, 2);
      const e6 = simulate([{ ...god, eid: 6, energy: 100 }], {
        ...f,
        limit: 1,
      });
      near(e6.debtLoss, f.hp * 0.2);
      assert.equal(e6.moments, 1);
      assert.equal(e6.log.find((o) => o.action === "阿哈时刻").time, 0);
      const off = simulate([{ ...god, energy: 100, auto: 0 }], {
        ...f,
        limit: 1,
      });
      assert.equal(off.ascension, 0);
      assert.equal(off.moments, 0);
      console.log("Engine checks passed");
    }.toString() +
    ")()",
)(assert);

require("./manual.test.cjs");
require("./relics.test.cjs");
