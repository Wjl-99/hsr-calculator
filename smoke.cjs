const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const page = await b.newPage({ viewport: { width: 1350, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(
      pathToFileURL(
        process.cwd() +
          (process.argv.includes("--dist")
            ? "/dist/index.html"
            : "/index.html"),
      ).href,
    );
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const value = (fn) => page.evaluate(fn);
    assert.equal(await value(() => f.stage), 4);
    await page.locator(".moment summary").click();
    assert.match(await page.locator(".moment").innerText(), /压轴真伤/);
    await page.getByLabel("阿哈战技令使").selectOption("1");
    assert.equal(await value(() => f.emanator), 1);
    await page.getByLabel("开局基础笑点").fill("30");
    await page.getByLabel("开局基础笑点").press("Tab");
    await click("方案对比");
    await click("保存当前队伍为 A");
    await page.getByLabel("已适配开场秘技").selectOption("0");
    assert.equal(await value(() => baseline.f.tech), 1);
    assert.equal(await value(() => f.tech), 0);
    assert.equal(await value(() => f.opening), 30);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await value(() => document.documentElement.scrollWidth <= innerWidth),
    );
    await page.setViewportSize({ width: 1350, height: 900 });
    await click("Ⅱ 天谴之矛");
    await click("Ⅲ 帕姆王");
    await click("Ⅰ 深魇蝗灾");
    assert.equal(await value(() => f.emanator), 1);
    await click("4.3　学院怪谈");
    for (const button of ["Ⅰ 盗火行者", "Ⅲ 火花大会", "Ⅱ 无量塔绘世"]) {
      await click(button);
      assert.ok(await page.locator("#history .hit").count());
      await page.locator("#history .hit").nth(2).click();
      assert.match(await page.locator("#hitInfo").innerText(), /防御/);
    }
    await page.locator("summary").filter({ hasText: "回能、终结技" }).click();
    await page.locator("#advanced select").selectOption("2");
    await page.getByLabel("行动循环").fill("EAU");
    await page.getByLabel("行动循环").press("Tab");
    assert.equal(await value(() => team[0].seq), "EAU");
    assert.equal(await value(() => team[0].auto), 2);
    await click("方案对比");
    await click("保存当前队伍为 A");
    await page.locator("#editor select").nth(1).selectOption("2");
    assert.match(await page.locator("#panel").innerText(), /总伤变化/);
    await click("辅助排轴");
    await click("搜索配速");
    await click("应用并查看记录");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      click("导出配置"),
    ]);
    await click("训练靶");
    assert.equal(await value(() => f.stage), 0);
    await page.locator("input[type=file]").setInputFiles(await download.path());
    await page
      .locator("#stageinfo")
      .getByText(/第一波|第 1 波/)
      .first()
      .waitFor();
    assert.equal(await value(() => f.stage), 2);
    assert.equal(await value(() => team[0].auto), 2);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await value(() => document.documentElement.scrollWidth <= innerWidth),
    );
    assert.deepEqual(errors, []);
    console.log("UI checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
