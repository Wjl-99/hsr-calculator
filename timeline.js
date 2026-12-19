let manualKeys = [],
  redoKeys = [],
  trackEvents = [],
  selectedEvent = 0;
const stageNames = [
  "训练靶",
  "Ⅰ 盗火行者",
  "Ⅱ 无量塔绘世",
  "Ⅲ 火花大会",
  "Ⅰ 深魇蝗灾",
  "Ⅱ 天谴之矛",
  "Ⅲ 帕姆王",
];
const av = (t) => Number(t).toFixed(2);
function startAt(index) {
  const keys = currentResult.decisions.map((d) => d.key);
  manualKeys = keys.slice(0, index);
  redoKeys = keys.slice(index).reverse();
  tab = 3;
  render();
  $("tabs").scrollIntoView({ block: "start" });
}
function pick(i) {
  const option = currentResult.prompt?.options[i];
  if (!option) return;
  manualKeys.push(option.key);
  redoKeys = [];
  render();
}
function stepBy(n) {
  if (n < 0 && manualKeys.length) redoKeys.push(manualKeys.pop());
  if (n > 0 && redoKeys.length) manualKeys.push(redoKeys.pop());
  render();
}
function restartAxis() {
  redoKeys = [...redoKeys, ...manualKeys.slice().reverse()];
  manualKeys = [];
  render();
}
function continueAuto() {
  const r = simulate(team, f, true, manualKeys, true);
  manualKeys = r.decisions.map((d) => d.key);
  redoKeys = [];
  render();
}
function compareAxis() {
  baseline = structuredClone({ team, f, plan: null });
  compareManual = true;
  switchTab(1);
}
function manualPanel(r) {
  const p = r.prompt;
  return `<div class="manual">
 <div class="row"><h2>${p ? av(p.time) + " AV · " + (p.type === "burst" ? "终结技窗口" : esc(r.party[p.slot].name) + " 的回合") : r.kill !== null ? "战斗完成" : "已到行动值上限"}</h2>
 <small class="right">第 ${r.wave} 波 · ${r.cycle} T　已选 ${r.decisions.length} 步</small></div>
 <div class="enemies">${r.enemies.map((e) => `<div><small>${esc(e.name)}</small><strong>${e.left ? fmt(e.left) + " HP" : "已击败"}</strong><div class="meter"><span style="width:${clamp((e.left / e.hp) * 100, 0, 100)}%"></span></div><small>${e.toughness ? "韧性 " + e.bar + " / " + e.toughness : "无韧性条"}</small></div>`).join("")}</div>
 <div class="resource"><span>战技点 <b>${r.sp} / ${r.maxSp}</b></span>${r.moments || r.points ? `<span>笑点 <b>${r.points}</b></span>` : ""}${r.party.map((x, i) => `<span style="--ink:${colors[i]}">${esc(x.name)} <b>${Number(x.en.toFixed(1))}/${x.cap}</b></span>`).join("")}</div>
 ${
   p
     ? `<div class="row options">${p.options.map((o, i) => `<button class="${o.key === p.suggested ? "primary" : ""}" onclick="pick(${i})">${esc(o.label)}</button>`).join("")}</div>
 <p>${esc(p.reason || "金色按钮为当前自动策略。")} 自动推进敌方行动与附加效果，在下一次可操作时停下。</p>`
     : ""
 }
 <div class="row"><button onclick="stepBy(-1)" ${manualKeys.length ? "" : "disabled"}>撤销上一步</button><button onclick="stepBy(1)" ${redoKeys.length ? "" : "disabled"}>重做</button><button onclick="restartAxis()" ${manualKeys.length ? "" : "disabled"}>从头排轴</button>${p ? '<button onclick="continueAuto()">自动续排至结束</button>' : ""}
 <button onclick="compareAxis()">和自动轴对比</button><button class="right" onclick="Archive.show()">保存进度</button></div>
 </div>`;
}
function eventTrack(r, manual = false) {
  const ticks = r.decisions.map((d, i) => ({
    ...d,
    index: i,
    who: r.party[d.slot]?.name || "暂缓",
    color: colors[d.slot] || "#96a9c5",
  }));
  const special = [];
  r.log.forEach((o, i) => {
    if (
      ["敌方行动", "阿哈时刻"].includes(o.action) ||
      /^第 \d+ 波$/.test(o.action) ||
      /^首领阶段/.test(o.action)
    )
      special.push({
        time: o.time,
        wave: o.wave,
        cycle: o.cycle,
        who:
          o.action === "敌方行动"
            ? o.name
            : o.action === "阿哈时刻"
              ? "阿哈时刻"
              : "关卡",
        label: o.action === "阿哈时刻" ? o.note : o.action,
        logIndex: i,
        index: null,
        color:
          o.action === "阿哈时刻"
            ? "#dcafff"
            : o.action === "敌方行动"
              ? "#efa897"
              : "#9fb0cf",
      });
  });
  trackEvents = [...ticks, ...special].sort((a, b) => a.logIndex - b.logIndex);
  if (!trackEvents.length) return "";
  selectedEvent = manual
    ? trackEvents.length - 1
    : Math.max(
        0,
        trackEvents.findIndex((v) => v.index !== null),
      );
  return `<div class="row axisHeading"><h2>行动轨迹</h2><small>按出手顺序 · AV</small><div class="right row"><button aria-label="上一事件" onclick="viewEvent(selectedEvent-1)">‹</button><button aria-label="下一事件" onclick="viewEvent(selectedEvent+1)">›</button></div></div>
 <div class="axisStrip" id="strip">${trackEvents
   .map(
     (
       d,
       i,
     ) => `<button type="button" class="tick" style="--ink:${d.color}" title="${esc(d.who + " · " + d.label)}" onclick="viewEvent(${i})">
 <small>${av(d.time)} AV</small><span>${esc(d.who)}</span><em>${esc(d.label)}</em></button>`,
   )
   .join("")}</div><div id="traceInfo"></div>`;
}
function viewEvent(i) {
  const tick = trackEvents[i];
  if (!tick || !$("strip")) return;
  const strip = $("strip");
  strip.querySelector("[aria-current]")?.removeAttribute("aria-current");
  const btn = strip.children[i];
  btn.setAttribute("aria-current", "true");
  selectedEvent = i;
  if (
    btn.offsetLeft < strip.scrollLeft ||
    btn.offsetLeft + btn.offsetWidth > strip.scrollLeft + strip.clientWidth
  )
    strip.scrollLeft =
      btn.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2;
  const log = currentResult.log,
    stop = trackEvents[i + 1]?.logIndex ?? log.length;
  const lines = log
    .slice(tick.logIndex, stop)
    .filter((o) => o.time === tick.time);
  const dmg = lines.reduce((s, l) => s + l.dmg, 0);
  $("traceInfo").innerHTML =
    `<div class="row"><span>第 ${tick.wave} 波 · ${tick.cycle}T　<b>${esc(tick.who)} · ${esc(tick.label)}</b></span>
 ${tick.index !== null ? `<button class="right" onclick="startAt(${tick.index})">从这里手动排轴</button>` : ""}</div>
 <div class="row"><small>${lines.length ? `本段 ${lines.length} 条结算　伤害 ${fmt(dmg)}　战技点 ${lines.at(-1).sp}　笑点 ${lines.at(-1).points}` : "此选择没有独立伤害结算"}</small>${lines.length ? `<button class="linkBtn" onclick="jumpLog(${tick.logIndex},${lines.length})">查看本段记录 ↘</button>` : ""}</div>`;
}
function damageBars(result) {
  const high = Math.max(...result.party.map((x) => x.sum), 1);
  const rows = result.party.map(
    (x, i) =>
      `<div class="barLine" style="--ink:${colors[i]}"><span>${esc(x.name)}</span><div class="meter"><span style="width:${(100 * x.sum) / high}%"></span></div><strong>${fmt(x.sum)}</strong><small>${((x.sum / (result.total || 1)) * 100).toFixed(1)}%</small></div>`,
  );
  return `<div class="row axisHeading"><h2>输出分布</h2><small>角色占总伤比例，关卡伤害单独结算</small></div>${rows.join("")}
 <details><summary>回合、终结技与剩余资源</summary>${table(
   "角色 速度 伤害贡献 行动 终结技 资源",
   result.party.map((x) => [
     x.name,
     x.spd.toFixed(2),
     fmt(x.sum),
     x.n,
     x.ultCount,
     Number(x.en.toFixed(1)) + " / " + x.cap,
   ]),
 )}</details>`;
}
let pageIndex = 0,
  bounds = null;
function historyPanel(r) {
  bounds = null;
  pageIndex = 0;
  $("history").innerHTML =
    `<div class="row"><h2>模拟记录</h2><button class="right" onclick="BattleReport.csv(currentResult)">导出 CSV</button><button onclick="exportLog()">导出明细 JSON</button></div>
 <div class="filters">
 <input type="search" id="kw" aria-label="筛选模拟记录" placeholder="搜索技能、目标或说明">
 <select id="actor" aria-label="记录单位"><option value="">全部单位</option>${r.party.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join("")}<option value="-1">关卡与敌人</option></select>
 <select id="logType" aria-label="记录类型"><option value="">全部事件</option><option value="dmg">有伤害</option><option value="ult">终结技</option><option value="joy">欢愉伤害</option><option value="enemy">敌人行动</option></select>
 <button onclick="clearLogs()">清空筛选</button></div>
 <div id="hitInfo"></div><div id="entries"></div>
 <div class="row logFoot"><small id="pageNote"></small><button class="right" id="prev" onclick="showLogs(-1)">上一页</button><button id="next" onclick="showLogs(1)">下一页</button></div>`;
  for (const id of ["kw", "actor", "logType"])
    $(id).oninput = () => {
      bounds = null;
      pageIndex = 0;
      showLogs();
    };
  showLogs();
}
function clearLogs() {
  for (const id of ["kw", "actor", "logType"]) $(id).value = "";
  bounds = null;
  pageIndex = 0;
  showLogs();
}
function jumpLog(index, count) {
  clearLogs();
  bounds = [index, index + count];
  showLogs();
  $("history").scrollIntoView();
}
function showLogs(step = 0) {
  const type = $("logType").value,
    actor = $("actor").value,
    kw = $("kw").value.toLowerCase().trim();
  const matching = currentResult.log.filter(
    (o, i) =>
      (!bounds || (i >= bounds[0] && i < bounds[1])) &&
      (!kw ||
        [o.name, o.action, o.target, o.note]
          .join(" ")
          .toLowerCase()
          .includes(kw)) &&
      (!actor || o.slot === +actor) &&
      (!type ||
        (type === "dmg" && o.dmg > 0) ||
        (type === "ult" && o.action.startsWith("终结技")) ||
        (type === "joy" && o.factors?.欢愉度 !== undefined) ||
        (type === "enemy" && o.action === "敌方行动")),
  );
  const count = 80,
    last = Math.max(0, Math.ceil(matching.length / count) - 1);
  pageIndex = clamp(pageIndex + step, 0, last);
  const rows = matching.slice(pageIndex * count, (pageIndex + 1) * count);
  $("pageNote").textContent =
    `${bounds ? "已定位行动片段 · " : ""}共 ${matching.length} 条 · 合计 ${fmt(matching.reduce((s, o) => s + o.dmg, 0))} 伤害 · 第 ${pageIndex + 1} / ${last + 1} 页`;
  $("prev").disabled = !pageIndex;
  $("next").disabled = pageIndex === last;
  $("entries").innerHTML = table(
    "波·轮 AV 单位 行为 目标 本次伤害 战技点 资源 笑点 剩余生命 韧性 累计伤害 好活/绝活 愿力 升格 负债 结算说明",
    rows.map((o) => [
      o.wave + "·" + o.cycle,
      av(o.time),
      o.name,
      o.action,
      o.target,
      fmt(o.dmg),
      o.sp,
      o.en == null ? "—" : Number(o.en.toFixed(1)) + "/" + o.cap,
      o.points,
      fmt(o.hp),
      f.stage ? (o.tough ?? "—") : "—",
      fmt(o.total),
      o.banger,
      o.wish ?? "—",
      o.ascension,
      fmt(o.debt || 0),
      o.note,
    ]),
  );
  $("hitInfo").textContent = rows.length
    ? "点选任一行查看结算说明和可用乘区。"
    : "没有匹配的记录。";
  $("entries")
    .querySelectorAll("tbody tr")
    .forEach((row, i) => {
      const o = rows[i];
      row.className = o.factors ? "hit" : "noteRow";
      row.tabIndex = 0;
      row.onclick = () => {
        $("entries")
          .querySelector("[aria-selected]")
          ?.removeAttribute("aria-selected");
        row.setAttribute("aria-selected", "true");
        $("hitInfo").innerHTML =
          `<b>${av(o.time)} AV　${esc(o.name)} · ${esc(o.action)} → ${esc(o.target)}　${fmt(o.dmg)}</b>
       <p>${Object.entries(o.factors || {})
         .map(([k, v]) => esc(k) + " " + Number(v.toFixed(5)))
         .join(" × ")}</p>
       <small>${esc(o.note)}　战技点 ${o.sp} · 笑点 ${o.points} · 剩余生命 ${fmt(o.hp)}</small>`;
      };
      row.onkeydown = (e) => {
        if (e.key === "Enter") row.click();
      };
    });
  $("entries").querySelector(".hit")?.click();
}
