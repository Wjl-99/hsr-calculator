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
      console.log("Engine checks passed");
    }.toString() +
    ")()",
)(assert);
