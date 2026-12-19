// Lower bound from the distance bar, with a strict turn boundary in Memory of Chaos.
function speedGuide(i) {
  const m = team[i],
    x = stats(m),
    delta = x.spd - m.speed;
  const d = $("speedGuide");
  const advance = m.id === "1511" ? 30 : 0;
  d.innerHTML = `<div class="row"><h2>配速门槛 · ${esc(x.name)}</h2><button class="right" onclick="$('speedGuide').close()">关闭</button></div>
 <p>当前配速 ${m.speed}，装备额外提供 ${Number(delta.toFixed(3))} 速度，实际初速 <b>${x.spd.toFixed(2)}</b>。</p>
 <div class="grid"><label>目标行动数<input id="speedTurns" type="number" min="1" max="50" value="2"></label>
 <label>开局提前 %<input id="speedPull" type="number" min="0" max="100" value="${advance}"></label>
 <label>自定 AV<input id="speedLimit" type="number" min="1" max="2000" value="${f.limit}"></label></div><div id="speedRows"></div>
 <p>每动需要跑满 10000 距离，开局提前只扣一次。混沌按轮次切换前出手，恰好压线会落到下一轮。自定窗口计入边界。未考虑换波、战中变速、额外回合与其他拉条，应用时只调整输入配速。</p>`;
  function refresh() {
    const n = +$("speedTurns").value,
      a = +$("speedPull").value,
      limit = +$("speedLimit").value;
    const el = $("speedRows");
    if (
      !Number.isInteger(n) ||
      n < 1 ||
      n > 50 ||
      a < 0 ||
      a > 100 ||
      limit < 1 ||
      limit > 2000
    ) {
      el.textContent = "请检查目标行动数和行动值范围";
      return;
    }
    el.innerHTML =
      '<div class="scroll"><table><thead><tr><th>窗口</th><th>当前可动</th><th>所需初速</th><th>应用配速</th></tr></thead><tbody>' +
      [150, 250, 350, 450, 550, limit]
        .map((value, j) => {
          const first = j !== 5,
            base = (10000 * (n - a / 100)) / value;
          const round = (v) =>
            Math.max(
              1,
              (first
                ? Math.floor(v * 10 + 1e-8) + 1
                : Math.ceil(v * 10 - 1e-8)) / 10,
            );
          const input = round(base - delta),
            now = Math.max(
              0,
              Math.floor(
                (x.spd * value) / 10000 + a / 100 + (first ? -1 : 1) * 1e-9,
              ),
            );
          return `<tr><td>${first ? j + "T" : "自定"} · ${value} AV</td><td>${now} 动</td><td>${round(base).toFixed(1)}</td><td>${input > 500 ? "超出范围" : `<button onclick="applySpeed(${i},${input})">${input.toFixed(1)} ↗</button>`}</td></tr>`;
        })
        .join("") +
      "</tbody></table></div>";
  }
  for (const el of d.querySelectorAll("input")) el.oninput = refresh;
  refresh();
  d.showModal();
}
function applySpeed(n, v) {
  $("speedGuide").close();
  idx = n;
  update("speed", String(v));
}
function compareBreakdown(a, b) {
  const ids = [...new Set([...a.party, ...b.party].map((x) => x.id))];
  const signed = (n) => (n > 0 ? "+" : "") + fmt(n);
  const rows = ids.map((id) => {
    const x = a.party.find((o) => o.id === id),
      y = b.party.find((o) => o.id === id);
    const diff = (y?.sum || 0) - (x?.sum || 0);
    return [
      DB.c[id].name,
      fmt(x?.sum || 0),
      fmt(y?.sum || 0),
      signed(diff),
      (x?.ultCount ?? 0) + " → " + (y?.ultCount ?? 0),
    ];
  });
  const cuts = [
    ...new Set([150, 250, 350, 450, f.limit].filter((t) => t <= f.limit)),
  ].sort((x, y) => x - y);
  const at = (r, t) => r.log.findLast((o) => o.time <= t + 1e-8)?.total ?? 0;
  return `<h3>逐人伤害</h3>${table("角色 A方案 B方案 变化 终结技", rows)}
 <h3>相同行动值下的累计伤害</h3>${table(
   "截止AV A方案 B方案 变化",
   cuts.map((t) => [
     t,
     fmt(at(a, t)),
     fmt(at(b, t)),
     signed(at(b, t) - at(a, t)),
   ]),
 )}
 <p>按全程 AV 截取，包含关卡伤害和溢出。关卡换波会重置当轮行动条。</p>`;
}

let axisBest = null,
  depth = 2;
function rotationTools() {
  let html = `<div class="axisHeading row"><h2>固定配速 · 搜索出招时机</h2></div>
 <p>尝试调整自动轴前 80 个决策中的普攻、战技、目标和开大时机。每层取前 4 个分支继续试算，其余步骤按自动策略续排。优先更早击杀，其次看行动数。未击杀时比较有效伤害。</p>
 <div class="row"><select style="width:auto;margin:0" aria-label="操作搜索深度" onchange="depth=+this.value;axisBest=null;render()">${[1, 2, 3].map((n) => `<option value="${n}" ${n === depth ? "selected" : ""}>最多改 ${n} 步</option>`).join("")}</select>
 <button class="primary" id="searchChoices" onclick="optimizeActions()">搜索出招</button></div>`;
  if (!axisBest) return html;
  const { best: options, tested, baseline: a } = axisBest;
  html += `<p>试算 ${tested} 个分支 · 原轴 ${a.kill === null ? "有效伤害 " + fmt(a.effective) : av(a.kill) + " AV 击杀"}。${options.length ? "显示表现靠前的改法。" : "没有找到优于原轴的分支。"}</p>`;
  return (
    html +
    options
      .map(
        (
          o,
          i,
        ) => `<article class="saved"><div class="row"><b>${o.kill === null ? "有效伤害 " + fmt(o.effective) : av(o.kill) + " AV 击杀"}${a.kill !== null ? " · 提前 " + av(a.kill - o.kill) + " AV" : ""}</b><button class="right" onclick="applyRotation(${i})">查看分支 ${i + 1}</button></div>
 ${o.edits.map((e) => `<p>第 ${e.index + 1} 步 · ${av(e.time)} AV　${e.slot >= 0 ? esc(DB.c[team[e.slot].id].name) : ""}　${esc(e.from)} → <b>${esc(e.to)}</b></p>`).join("")}</article>`,
      )
      .join("")
  );
}
function optimizeActions() {
  const task = ++job,
    it = exploreRotations(team, f, depth),
    btn = $("searchChoices");
  $("panel").querySelector(".primary").disabled = true;
  btn.onclick = () => render();
  function more() {
    if (task !== job) return;
    const end = performance.now() + 20;
    let state;
    do {
      state = it.next();
      if (state.done) {
        axisBest = state.value;
        render();
        return;
      }
    } while (performance.now() < end);
    btn.textContent = "停止搜索 · 已试算 " + state.value + " 组";
    setTimeout(more, 0);
  }
  more();
}
function applyRotation(i) {
  const opt = axisBest.best[i];
  const r = simulate(team, f, true, opt.plan, true);
  manualKeys = r.decisions.map((d) => d.key);
  redoKeys = [];
  switchTab(3);
  const index = trackEvents.findIndex((x) => x.index === opt.edits[0].index);
  if (index !== -1) viewEvent(index);
}
