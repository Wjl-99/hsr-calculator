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
    const picture = async (name) => {
      if (process.argv.includes("--preview"))
        await page.screenshot({ path: name + ".tmp", type: "png" });
    };
    await picture("home");
    await click("辅助排轴");
    await click("搜索出招");
    await click("查看分支 1");
    const optimized = await value(() => currentResult.kill);
    assert.ok(optimized < 505);
    assert.equal(await value(() => currentResult.prompt), null);
    const [branch] = await Promise.all([
      page.waitForEvent("download"),
      click("分享战报 ↗"),
    ]);
    const [branchJSON] = await Promise.all([
      page.waitForEvent("download"),
      click("导出配置"),
    ]);
    const [branchCSV] = await Promise.all([
      page.waitForEvent("download"),
      click("导出 CSV"),
    ]);
    if (process.argv.includes("--preview")) {
      await branch.saveAs("branch-img.tmp");
      await branchJSON.saveAs("branch-config.tmp");
      await branchCSV.saveAs("branch-log.tmp");
    }
    await click("重置本路");
    await page
      .locator("#fileLoad")
      .setInputFiles({
        name: "branch.png",
        mimeType: "image/png",
        buffer: require("node:fs").readFileSync(await branch.path()),
      });
    await page.waitForFunction(() => tab === 3);
    assert.equal(await value(() => currentResult.kill), optimized);
    await click("重置本路");
    const original = await value(() => currentResult.total);
    await click("从这里手动排轴");
    assert.equal(await value(() => tab), 3);
    assert.equal(await value(() => currentResult.prompt.slot), 3);
    await click("战技");
    await picture("manual");
    assert.deepEqual(await value(() => manualKeys), ["E"]);
    await click("撤销上一步");
    assert.deepEqual(await value(() => manualKeys), []);
    await click("重做");
    assert.deepEqual(await value(() => manualKeys), ["E"]);
    await click("和自动轴对比");
    assert.match(await page.locator("#panel").innerText(), /B · 手动/);
    assert.equal(await value(() => currentResult.total), original);
    await click("手动排轴");
    await click("自动续排至结束");
    assert.equal(await value(() => currentResult.prompt), null);
    assert.equal(await value(() => currentResult.total), original);
    await click("从头排轴");
    await click("重做");
    await click("保存进度");
    await page.getByLabel("编队名称").fill("手动测试");
    await click("另存编队");
    await click("关闭");
    const [image] = await Promise.all([
      page.waitForEvent("download"),
      click("分享战报 ↗"),
    ]);
    await click("战斗模拟");
    assert.equal(await value(() => currentResult.total), original);
    await click("我的编队");
    await click("载入存档");
    assert.deepEqual(await value(() => manualKeys), ["E"]);
    await page.reload();
    assert.equal(await value(() => tab), 3);
    assert.deepEqual(await value(() => manualKeys), ["E"]);
    await click("从头排轴");
    await page
      .locator("#fileLoad")
      .setInputFiles({
        name: "report.png",
        mimeType: "image/png",
        buffer: require("node:fs").readFileSync(await image.path()),
      });
    await page.waitForFunction(() => manualKeys.length === 1);
    assert.deepEqual(await value(() => manualKeys), ["E"]);
    await click("战斗模拟");
    await page.getByLabel("筛选模拟记录").fill("压轴真伤");
    assert.match(await page.locator("#entries tbody").innerText(), /压轴真伤/);
    await click("清空筛选");
    await click("查看本段记录 ↘");
    assert.match(await page.locator("#pageNote").innerText(), /已定位/);
    await click("清空筛选");
    await page.keyboard.press("Control+k");
    await page.getByLabel("搜索内容").fill("速度门槛");
    assert.match(await page.locator("#matches").innerText(), /速度门槛/);
    await page.keyboard.press("Escape");
    await click("配速门槛");
    assert.match(await page.locator("#speedRows").innerText(), /133.4/);
    await click("关闭");
    await click("六件遗器");
    await click("补齐常用主词条");
    await click("启用并保存");
    assert.equal(await value(() => Relics.active(team[0])), true);
    assert.notEqual(await value(() => currentResult.total), original);
    await page.reload();
    assert.equal(await value(() => Relics.active(team[0])), true);
    await click("六件遗器");
    await click("清除配装");
    assert.equal(await value(() => currentResult.total), original);
    await page.setViewportSize({ width: 390, height: 844 });
    await picture("phone");
    await page.setViewportSize({ width: 1350, height: 900 });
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
