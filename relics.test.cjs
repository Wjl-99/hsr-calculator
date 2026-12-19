const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const files = [
  "data.js",
  "skills.js",
  "stages.js",
  "reference.js",
  "relics.js",
  "engine.js",
];
const source = files
  .map((name) => fs.readFileSync(path.join(__dirname, name), "utf8"))
  .join("\n");
const { Relics, member, stats, simulate, reference, DB } = new Function(
  source + "\nreturn {Relics,member,stats,simulate,reference,DB}",
)();
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
const m = { ...member("1511"), cone: "23065", set: "108" };
const gear = {
  ...m,
  relics: {
    enabled: true,
    pieces: [
      {
        set: "114",
        main: "hpFlat",
        subs: [
          { stat: "cr", value: 2.5 },
          { stat: "atk", value: 8.64 },
        ],
      },
      {
        set: "114",
        main: "flat",
        subs: [
          { stat: "cd", value: 5.8 },
          { stat: "speed", value: 2.3 },
        ],
      },
      { set: "122", main: "cr", subs: [] },
      { set: "122", main: "speed", subs: [] },
      { set: "308", main: "Quantum", subs: [] },
      { set: "308", main: "err", subs: [] },
    ],
  },
};
assert.ok(Relics.validate(m) && !Relics.active(m));
assert.deepEqual(Relics.apply(m), m);
const before = structuredClone(gear);
assert.ok(Relics.validate(gear) && Relics.active(gear));
const out = Relics.apply(gear);
assert.deepEqual(gear, before);
assert.deepEqual(Relics.apply(out), out);
assert.equal(out.set, "");
near(out.atk, m.atk + 8.64);
near(out.flat, m.flat + 352.8);
near(out.speed, m.speed + 25.032 + 2.3 + 106 * 0.06);
near(out.hp, m.hp + 705.6);
near(out.bonus, m.bonus + 38.8803);
near(out.cr, m.cr + 32.4 + 8 + 2.5);
near(out.cd, m.cd + 5.8);
near(out.err, m.err + 19.4394 + 5);
const a = stats(gear);
near(a.spd, out.speed + 12);
near(a.boost, out.bonus / 100);
const r = simulate([gear], { ...reference(3).f, limit: 1, tech: 0 });
near(r.party[0].hpNow, out.hp);
near(r.ahaSpeed, 106 + a.spd / 5);
const clone = (fn) => {
  const x = structuredClone(gear);
  fn(x.relics.pieces, x);
  return x;
};
for (const change of [
  (p) => p.pop(),
  (p) => (p[0].set = "301"),
  (p) => (p[4].set = "101"),
  (p) => (p[0].main = "heal"),
  (p) => p[0].subs.push({ stat: "hpFlat", value: 33 }),
  (p) => p[3].subs.push({ stat: "speed", value: 2 }),
  (p) => p[0].subs.push({ stat: "cr", value: 3.2 }),
  (p) => p[2].subs.push({ stat: "__proto__", value: 8 }),
  (p) => (p[0].subs[0].value = 99),
  (p) => (p[0].subs[0].value = "2.5"),
  (p) => (p[0].subs[0].value = NaN),
  (p) => (p[0].subs[0].value = 2.7),
  (p) => p[0].subs.push({ stat: "cd", value: 38.88 }),
  (p) => (p[2] = false),
  (p) => p.fill(null),
  (p) => delete p[3],
  (p, x) => (x.relics.enabled = "yes"),
])
  assert.equal(Relics.validate(clone(change)), false, change.toString());
const disabled = clone((p, x) => (x.relics.enabled = false));
assert.ok(Relics.validate(disabled) && !Relics.active(disabled));
near(stats(disabled).boost, stats(m).boost);
near(stats(disabled).power, stats(m).power);
const health = clone((p) => {
  p[3].main = "hp";
  p[4].set = p[5].set = "302";
});
near(stats(health).hp, m.hp + 705.6 + (1047.816 + 952.56) * 0.552);
const missing = clone((p) => {
  p[4].set = p[5].set = "325";
  p[4].main = "Ice";
});
near(stats(missing).joy, 8);
near(stats(missing).boost, m.bonus / 100);
const quantum = clone((p) => {
  for (const a of p.slice(0, 4)) a.set = "108";
});
near(stats(quantum).boost, (m.bonus + 38.8803 + 10) / 100);
assert.equal(stats(quantum).set, "108");
const musk = clone((p) => {
  for (const a of p.slice(0, 4)) a.set = "102";
});
near(stats(musk).power, stats(gear).power + 0.12 * stats(gear).base);
near(stats(musk).spd, stats(gear).spd);
assert.equal(stats(musk).set, "102");
const partial = clone((p) => {
  p.fill(null);
  p[5] = { set: "301", main: "atk", subs: [] };
});
near(Relics.apply(partial).atk, m.atk + 43.2);
for (const id in DB.r) {
  const full = clone((p) => {
    for (const a of id.startsWith("1") ? p.slice(0, 4) : p.slice(4)) a.set = id;
  });
  assert.ok(Relics.validate(full), id);
  const z = stats(full);
  for (const k of ["power", "hp", "spd", "crit", "rate", "boost", "err", "joy"])
    assert.ok(Number.isFinite(z[k]), id + " " + k);
}
console.log("Relic checks passed");

async function checkUI() {
  const { chromium } = require("playwright");
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 860 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.setContent(
      "<!doctype html><html lang=zh-CN><meta charset=utf-8><body></body></html>",
    );
    await page.addScriptTag({ content: source });
    await page.evaluate((x) => {
      window.record = x;
      window.showEditor = () =>
        Relics.open(window.record, (m) => (window.record = m));
      window.showEditor();
    }, m);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const input = (name) => page.getByLabel(name, { exact: true });
    await click("补齐常用主词条");
    await input("头部套装").selectOption("114");
    await page.locator('[data-slot="0"] button[data-act="extend"]').click();
    assert.equal(await input("手部套装").inputValue(), "114");
    await input("头部副词条 1").selectOption("cr");
    await input("头部副词条 1数值").fill("999");
    assert.equal(
      await page.getByRole("button", { name: "启用并保存" }).isDisabled(),
      true,
    );
    await input("头部副词条 1数值").fill("2.5");
    assert.equal(
      await input("头部副词条 2").locator("option[value=cr]").isDisabled(),
      true,
    );
    for (const width of [1280, 820, 621, 390, 320]) {
      await page.setViewportSize({ width, height: 740 });
      assert.ok(
        await page.evaluate(() =>
          [
            ...document.querySelectorAll(".hsrRelics,.rScroll,.rCard,.rFoot"),
          ].every((e) => e.scrollWidth <= e.clientWidth + 1),
        ),
        String(width),
      );
    }
    await click("启用并保存");
    assert.ok(Relics.active(await page.evaluate(() => window.record)));
    await page.evaluate(() => window.showEditor());
    await click("保存并停用");
    assert.equal(
      (await page.evaluate(() => window.record)).relics.enabled,
      false,
    );
    await page.evaluate(() => window.showEditor());
    await click("清除配装");
    assert.deepEqual(await page.evaluate(() => window.record), m);
    assert.deepEqual(errors, []);
    console.log("Relic UI checks passed");
  } finally {
    await b.close();
  }
}
if (process.argv.includes("--ui"))
  checkUI().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
