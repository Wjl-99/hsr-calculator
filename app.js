const $ = (id) => document.getElementById(id),
  fmt = (v) => Math.round(v).toLocaleString("en-US"),
  esc = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
let team,
  f,
  idx = 0,
  tab = 0,
  baseline,
  best,
  range = 4,
  step = 4,
  rotate = false;
function reset() {
  team = [
    { ...member("1102"), seq: "E" },
    { ...member("1101"), speed: 134, seq: "EA" },
    { ...member("1106"), speed: 145 },
  ];
  f = {
    ...fieldDefaults,
    name: "训练靶",
    hp: 180000,
    level: 95,
    speed: 140,
    res: 0,
    shred: 0,
    vul: 0,
    broken: 0,
    quantum: 1,
    limit: 350,
    sp: 3,
  };
  idx = tab = 0;
  baseline = best = null;
  draw();
}
const fields = [
  ["speed", "配速", 1, 500],
  ["atk", "攻击 %", 0, 999],
  ["flat", "固定攻击", 0, 9999],
  ["cr", "暴击率 %", 0, 500],
  ["cd", "暴伤 %", 0, 999],
  ["bonus", "增伤 %", 0, 999],
  ["energy", "初始能量 %", 0, 100],
  ["extra", "补充增伤 %", -100, 999],
  ["seq", "行动循环"],
  ["a", "普攻 %", 0, 9999],
  ["b", "战技 %", 0, 9999],
  ["u", "终结技 %", 0, 9999],
  ["hp", "生命上限", 1, 99999],
  ["pen", "抗穿 %", 0, 200],
  ["truth", "附加真伤 %", 0, 999],
  ["independent", "独立倍率 %", 0, 999],
  ["joy", "欢愉度 %", 0, 9999],
  ["laugh", "增笑 %", 0, 999],
  ["points", "预设好活当赏", 0, 9999],
  ["joySkill", "战技附加欢愉 %", 0, 9999],
  ["cap", "能量 / 资源上限", 0, 100000],
  ["err", "额外回能 %", 0, 500],
  ["gainA", "普攻回能", 0, 999],
  ["gainE", "战技回能", 0, 999],
  ["gainU", "开大后回能", 0, 999],
];
const enemyFields = [
  ["name", "敌方名称"],
  ["hp", "生命值", 1, 1e10],
  ["level", "等级", 1, 200],
  ["speed", "速度", 1, 500],
  ["res", "全属性抗性 %", -100, 100],
  ["shred", "减防 %", 0, 100],
  ["vul", "易伤 %", 0, 999],
  ["limit", "行动值上限", 1, 2000],
  ["sp", "初始战技点", 0, 10],
  ["dr1", "减伤一 %", 0, 100],
  ["dr2", "减伤二 %", 0, 100],
  ["hitEnergy", "首位受击回能", 0, 100],
];
function valid(k, v, min, max) {
  if (min == null)
    return (
      typeof v === "string" &&
      (k === "seq"
        ? /^(?:[AE]U?){1,50}$/.test(v)
        : v.length > 0 && v.length <= 40)
    );
  return (
    Number.isFinite(v) &&
    v >= min &&
    v <= max &&
    (!["sp", "level", "eid", "rank"].includes(k) || Number.isInteger(v))
  );
}
function update(k, v, foe = false) {
  const t = foe ? f : team[idx];
  if (k === "id") {
    if (team.some((x) => x.id === v)) {
      alert("角色已在队伍中");
      draw();
      return;
    }
    team[idx] = member(v);
  } else {
    if (typeof t[k] === "number") v = v.trim() === "" ? NaN : Number(v);
    if (k === "seq") v = v.toUpperCase();
    const rule = (foe ? enemyFields : fields).find((a) => a[0] === k);
    if (rule && !valid(k, v, ...rule.slice(2))) {
      alert("请检查输入范围或行动循环");
      draw();
      return;
    }
    t[k] = v;
  }
  best = null;
  draw();
}
function inputs(list, obj) {
  return list
    .map(
      ([k, title, min, max]) =>
        "<label>" +
        title +
        "<input " +
        (min == null ? "" : "type=number step=any min=" + min + " max=" + max) +
        ' value="' +
        esc(obj[k]) +
        '" onchange="update(\'' +
        k +
        "',this.value," +
        (obj === f) +
        ')"></label>',
    )
    .join("");
}
function select(k, title, data, obj = team[idx]) {
  return (
    "<label>" +
    title +
    "<select onchange=\"update('" +
    k +
    "',this.value," +
    (obj === f) +
    ')">' +
    Object.entries(data)
      .map(
        ([id, x]) =>
          '<option value="' +
          id +
          '" ' +
          (id == obj[k] ? "selected" : "") +
          ">" +
          esc(x.name ?? x) +
          (x.element ? " · " + id : "") +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function change(n) {
  if (n > 0) {
    idx = team.length;
    team.push(
      member(Object.keys(DB.c).find((id) => !team.some((x) => x.id === id))),
    );
  } else {
    team.splice(idx, 1);
    idx = 0;
  }
  best = null;
  draw();
}
function desc(s, p) {
  return esc(s).replace(/#(\d+)\[.*?\](%?)/g, (m, i, b) =>
    p?.[i - 1] != null ? Number((p[i - 1] * (b ? 100 : 1)).toFixed(3)) + b : m,
  );
}
function draw() {
  const x = team[idx],
    c = DB.c[x.id],
    l = DB.l[x.cone],
    r = DB.r[x.set],
    st = stats(x);
  $("editor").innerHTML =
    `<section><h2>01　队伍配置</h2><div class="row">${team.map((m, i) => `<button class="${i === idx ? "active" : ""}" onclick="idx=${i};draw()">${DB.c[m.id].name}</button>`).join("")}${team.length < 4 ? '<button onclick="change(1)">＋</button>' : ""}${team.length > 1 ? '<button onclick="change(-1)">−</button>' : ""}</div>
 <div class="grid" style="grid-template-columns:2fr 1fr">${select("id", "角色 · Lv.80", DB.c)}${select("eid", "星魂", [0, 1, 2, 3, 4, 5, 6])}${select("cone", "光锥 · Lv.80", { "": "无", ...DB.l })}${select("rank", "叠影", { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 })}</div>
 ${select("set", "遗器整套", { "": "无", ...DB.r })}
 <p class="notice">${l && l.path !== c.path ? "光锥命途不符，仅计白值。" : ""}${x.id === "1102" ? "部分星魂生效，技能等级变化请手调。" : x.id === "1306" || x.id === "1403" ? "星魂部分生效。" : "星魂仅计金数。"}${["1102", "1101", "1106", ...references.flatMap((r) => r.units.map((u) => String(u[0])))].includes(x.id) ? "已适配部分机制。" : "通用直伤模板，请核对倍率。"}</p>
 <details><summary>查看技能、星魂与装备原文</summary>${c.skills.map((s, i) => "<p><b>" + s.name + "</b> " + desc(s.desc, s.params[i ? 9 : 5] || s.params[0]) + "</p>").join("")}${c.ranks.map((s, i) => "<p>E" + (i + 1) + " " + s + "</p>").join("")}<p>${l ? desc(l.desc, l.params[x.rank - 1]) : ""}</p><p>${r ? r.desc.join(" ") : ""}</p></details>
 <p>输入不含装备自动加成的面板。A 普攻，E 战技，按顺序循环。选择「按循环 U」后，如 EAU 表示战技、普攻后尝试开大。缇宝、遐蝶、长夜月、昔涟、风堇和藿藿按生命倍率，其他按攻击倍率。技能为零时仍执行资源与已适配效果。</p>
 <div class="grid">${inputs(fields.slice(0, 12), x)}</div><div class="row">${["E", "EA", "EAA", "A"].map((v) => `<button onclick="update('seq','${v}')">${v}</button>`).join("")}</div>
 <details id="advanced" ${advanced ? "open" : ""} ontoggle="if(this.isConnected)advanced=this.open"><summary>回能、终结技与伤害乘区</summary><div class="grid">${select("auto", "开大策略", ["关闭", "满能自动", "按循环 U"])}${inputs(fields.slice(12), x)}</div><p>特殊资源角色按专用规则结算。附加欢愉按战技额外结算一次，优先计入当前好活当赏，未持有时取预设层数。独立倍率 100% 为原伤。</p></details><small>合计攻击 ${fmt(st.power)}　速度 ${st.spd.toFixed(1)}　暴击率 ${(st.rate * 100).toFixed(1)}%</small></section>
 <section><h2>02　敌人与战场</h2><div class="grid">${inputs(f.stage ? enemyFields.filter(([k]) => !["name", "level", "speed", "hp"].includes(k)) : enemyFields, f)}${f.stage ? select("target", "集火顺序", ["从左到右", "从右到左"], f) + select("phases", "首领血条数", { 1: 1, 2: 2, 3: 3 }, f) : select("broken", "韧性", ["未击破", "已击破"], f) + select("quantum", "量子弱点", ["无", "有"], f)}</div></section>`;
  render();
}
const colors = ["#efcd95", "#77ddd1", "#a69bf5", "#85bfff"];
function table(head, rows) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    head
      .split(" ")
      .map((h) => "<th>" + h + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          "<tr>" + r.map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
const cost = (r) => r.party.reduce((s, x) => s + x.cost, 0);
let job = 0;
function render() {
  job++;
  const result = simulate(team, f);
  currentResult = result;
  renderStage(result);
  $("tabs").innerHTML =
    ["战斗模拟", "方案对比", "辅助排轴"]
      .map(
        (n, i) =>
          `<button class="${i === tab ? "active" : ""}" onclick="tab=${i};render()">${n}</button>`,
      )
      .join("") +
    '<small class="right">实时计算 · ' +
    cost(result) +
    " 金</small>";
  $("summary").innerHTML =
    `<div class="metrics"><div>队伍总伤<strong>${fmt(result.total)}</strong></div><div>击杀 AV<strong>${result.kill?.toFixed(2) ?? "未击杀"}</strong></div><div>我方行动<strong>${result.turns}</strong></div></div>`;
  let html = "";
  if (!tab) {
    html =
      "<h2>行动轨迹　<small>0 — " +
      f.limit +
      " AV　 A 普攻 / E 战技 / ◆ 终结技</small></h2>";
    result.party.forEach((x, i) => {
      html +=
        '<div class="line"><span>' +
        x.name +
        '</span><div class="track">' +
        result.log
          .filter(
            (o) =>
              o.slot === i &&
              ["战技", "普攻", "终结技", "强化普攻"].includes(o.action),
          )
          .map(
            (o) =>
              `<i title="${o.time.toFixed(2)} AV · ${o.action} · ${fmt(o.dmg)}" style="left:${(100 * o.time) / f.limit}%;background:${colors[i]};${o.action === "终结技" ? "top:-7px;scale:.72" : ""}">${o.action.includes("普攻") ? "A" : o.action === "战技" ? "E" : "◆"}</i>`,
          )
          .join("") +
        "</div></div>";
    });
    html += table(
      "角色 速度 伤害贡献 占比 行动 终结技 资源",
      result.party.map((x) => [
        x.name,
        x.spd.toFixed(1),
        fmt(x.sum),
        ((100 * x.sum) / (result.total || 1)).toFixed(1) + "%",
        x.n,
        x.ultCount,
        x.en.toFixed(1) + " / " + x.cap,
      ]),
    );
  } else if (tab === 1) {
    html =
      '<button class="primary" onclick="baseline=structuredClone(team);render()">保存当前队伍为 A</button><p>修改左侧配置生成 B。两队均按当前敌人与行动值重算。比较固定窗口输出时请调高敌方生命。</p>';
    if (baseline) {
      const a = simulate(baseline, f),
        delta = result.total - a.total;
      html +=
        "<h2>总伤变化　<b>" +
        (delta > 0 ? "+" : "") +
        fmt(delta) +
        "　" +
        (a.total ? ((delta / a.total) * 100).toFixed(2) + "%" : "基准为零") +
        "</b></h2>" +
        table(
          "方案 金数 总伤 击杀AV 队伍与循环",
          [a, result].map((r, i) => [
            i ? "B" : "A",
            cost(r),
            fmt(r.total),
            r.kill?.toFixed(2) ?? "—",
            r.party
              .map(
                (x) =>
                  x.name +
                  " E" +
                  x.eid +
                  " " +
                  (DB.l[x.cone]?.name || "无") +
                  " S" +
                  x.rank +
                  " " +
                  (DB.r[x.set]?.name || "无") +
                  " " +
                  x.spd.toFixed(1) +
                  "速 " +
                  x.seq,
              )
              .join(" / "),
          ]),
        );
    }
  } else {
    html = `<p>固定装备与金数，以每人输入配速为中心枚举。优先最早击杀，其次行动次数最少。无击杀则取最高有效伤害。未约束遗器词条成本。</p><div class="grid"><label>上下浮动<select onchange="range=+this.value;best=null;render()">${[0, 2, 4, 6, 8, 10].map((n) => "<option " + (range === n ? "selected" : "") + ">" + n + "</option>").join("")}</select></label><label>步长<select onchange="step=+this.value;best=null;render()">${[1, 2, 4].map((n) => "<option " + (step === n ? "selected" : "") + ">" + n + "</option>").join("")}</select></label><label>循环<select onchange="rotate=!!+this.value;best=null;render()"><option value="0">固定</option><option value="1" ${rotate ? "selected" : ""}>另试 A/E/EA</option></select></label></div><button class="primary" onclick="optimize()">搜索配速</button>`;
    if (best)
      html +=
        "<p>已搜索 " +
        best.count +
        " 组　<b>" +
        (best.kill == null ? "未击杀" : best.kill.toFixed(2) + " AV 击杀") +
        " · " +
        fmt(best.total) +
        " 伤害</b></p>" +
        table(
          "角色 输入配速 实际初速 循环",
          best.party.map((x) => [x.name, x.speed, x.spd.toFixed(1), x.seq]),
        ) +
        '<button onclick="team=best.team;best=null;tab=0;draw()">应用并查看记录</button>';
  }
  $("panel").innerHTML = html;
  $("history").innerHTML =
    '<div class="row"><h2>模拟记录</h2><button class="right" onclick="exportLog()">导出明细 JSON</button></div><p>点选有伤害的记录查看本次命中的完整乘区。群攻按目标分行。</p><div id="hitInfo"></div>' +
    table(
      "波·轮 AV 单位 行为 目标 战技点 能量/资源 笑点 本次伤害 剩余生命 韧性 累计伤害 结算说明",
      result.log.map((o) => [
        o.wave + "·" + o.cycle,
        o.time.toFixed(2),
        o.name,
        o.action,
        o.target,
        o.sp,
        o.en == null ? "—" : o.en.toFixed(1) + "/" + o.cap,
        o.points,
        fmt(o.dmg),
        fmt(o.hp),
        f.stage ? (o.tough ?? "—") : "—",
        fmt(o.total),
        o.note,
      ]),
    );
  $("history")
    .querySelectorAll("tbody tr")
    .forEach((row, i) => {
      const o = result.log[i];
      if (!o.factors) return;
      row.className = "hit";
      row.tabIndex = 0;
      row.onclick = () => {
        $("hitInfo").innerHTML =
          "<b>" +
          esc(o.name) +
          " · " +
          o.action +
          " → " +
          esc(o.target) +
          "　" +
          fmt(o.dmg) +
          "</b><p>" +
          Object.entries(o.factors)
            .map(([k, v]) => k + " " + Number(v.toFixed(5)))
            .join(" × ") +
          "</p><small>" +
          esc(o.note) +
          "</small>";
      };
      row.onkeydown = (e) => {
        if (e.key === "Enter") row.click();
      };
    });
  $("history").querySelector(".hit")?.click();
}
function exportLog() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ team, f, log: currentResult.log }, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "战斗明细.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function optimize() {
  const token = ++job;
  const it = candidates(team, f, range, step, rotate);
  const btn = $("panel").querySelector(".primary");
  btn.onclick = () => render();
  let evaluated = 0;
  function run() {
    if (job !== token) return;
    try {
      const until = performance.now() + 24;
      let state;
      do {
        state = it.next();
        if (state.done) {
          best = state.value;
          render();
          return;
        }
        evaluated++;
      } while (performance.now() < until);
      btn.textContent = "停止搜索 · " + evaluated + " / " + state.value;
      setTimeout(run, 0);
    } catch (e) {
      render();
      alert(e.message);
    }
  }
  run();
}
function save() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ team, f }, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "星轨配置.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function restore(input) {
  try {
    const data = JSON.parse(await input.files[0].text());
    data.f = { ...fieldDefaults, ...data.f };
    data.team = data.team.map((x) => {
      const defaults = member(x.id);
      return Object.fromEntries(
        Object.keys(defaults).map((key) => [
          key,
          Object.hasOwn(x, key) ? x[key] : defaults[key],
        ]),
      );
    });
    if (
      ![0, 1, 2, 3].includes(data.f.stage) ||
      ![1, 2, 3].includes(data.f.phases) ||
      ![0, 1].includes(data.f.target) ||
      data.team.some((x) => ![0, 1, 2].includes(x.auto))
    )
      throw Error();
    const check = (obj, list) =>
      list.every(([k, , min, max]) => valid(k, obj[k], min, max));
    if (
      !Array.isArray(data.team) ||
      new Set(data.team.map((x) => x.id)).size !== data.team.length ||
      !data.team.length ||
      data.team.length > 4 ||
      !check(data.f, enemyFields) ||
      ![data.f.quantum, data.f.broken].every((n) => [0, 1].includes(n))
    )
      throw Error();
    for (const x of data.team)
      if (
        !check(x, fields) ||
        !valid("eid", x.eid, 0, 6) ||
        !valid("rank", x.rank, 1, 5) ||
        !["id", "cone", "set"].every(
          (k, i) =>
            typeof x[k] === "string" &&
            ((i && x[k] === "") || Object.hasOwn([DB.c, DB.l, DB.r][i], x[k])),
        )
      )
        throw Error();
    team = data.team;
    f = data.f;
    idx = 0;
    best = null;
    draw();
  } catch {
    alert("配置格式错误，请使用本工具导出的 JSON 结构");
  } finally {
    input.value = "";
  }
}
let advanced = false,
  currentResult;
const scenarios = references.map((_, i) => reference(i));
function loadNode(n, revert = false) {
  if (n === 0) {
    reset();
    return;
  }
  ({ team, f } = structuredClone(revert ? reference(n - 1) : scenarios[n - 1]));
  idx = tab = 0;
  baseline = best = null;
  draw();
}
function renderStage(r) {
  const ref = references[f.stage - 1];
  if (ref) scenarios[f.stage - 1] = structuredClone({ team, f });
  const all = scenarios.map((a, i) =>
    i === f.stage - 1 ? r : simulate(a.team, a.f, false),
  );
  const names = scenarios.flatMap((a) => a.team.map((x) => x.id));
  const duplicate = names.length !== new Set(names).size;
  const passed = all.every((v) => v.kill != null);
  const totalCycles = all.reduce((sum, v) => sum + v.cycle, 0);
  const verdict = duplicate
    ? "跨路角色重复，请调整队伍"
    : passed
      ? "三路共 " + totalCycles + "T"
      : "三路已通过 " + all.filter((v) => v.kill != null).length + " / 3";
  const bench = all.map((v, i) => [
    i + 1,
    v.party.map((x) => x.name).join(" · "),
    "0T",
    v.kill === null ? "未通关 · 第 " + v.wave + " 波" : v.cycle + "T",
    fmt(v.zeroCycleDamage),
    fmt(v.effective),
  ]);

  $("scenarios").innerHTML =
    `<div class="row"><b>混沌回忆 · 星启 12</b><small>4.3　学院怪谈</small><div class="right row">${["训练靶", "Ⅰ 盗火行者", "Ⅱ 无量塔绘世", "Ⅲ 火花大会"].map((n, i) => `<button class="${f.stage === i ? "active" : ""}" onclick="loadNode(${i})">${n}</button>`).join("")}</div></div>` +
    (ref
      ? `<p class="notice">试算 · ${ref.limit} 面板、配速、秘技初始点和轴为假设。切换节点保留本页调整。</p>
 <div class="row"><b>${verdict}</b><button class="right" onclick="loadNode(f.stage,true)">重置本路</button></div><details><summary>三路对照与数据来源</summary><p>视频简介提供队伍与配置，作者标注三路 0T。未取得画面逐帧验证。表中按各路当前输入独立重算，点击时间跳转原片。</p>
 ${table("节点 队伍 作者标注 当前结果 0T内有效伤害 总有效伤害", bench)}
 <p>${references.map((item, i) => `<a href="https://www.youtube.com/watch?v=yv9rKY3tN5s&t=${item.time}s" target="_blank">${item.label} 节点 ${i + 1}</a>`).join("　")}　<a href="https://github.com/DimbreathBot/TurnBasedGameData">关卡表</a>　<a href="https://www.taptap.cn/moment/823104595780701413">攻略</a>　<a href="https://www.bilibili.com/video/BV1cbFWzQEJu/">欢愉机制</a></p></details>`
      : "");
  $("stageinfo").innerHTML = ref
    ? `<div class="row"><b>当前配置　${r.kill == null ? "时限内未通关" : r.cycle + "T"}</b><small>第 ${r.wave} 波 · 第 ${r.cycle} 轮 · 有效伤害 ${fmt(r.effective)} · 对照目标 0T</small></div><p>${STAGES[f.stage - 1].waves.map((w, i) => "第 " + (i + 1) + " 波　" + w.map((e) => e.name + " " + fmt(e.hp) + " HP · " + e.speed + " 速").join(" / ")).join("<br>")}<br>首领按 ${f.phases} 条血估算。敌人按属性取表内抗性，左侧抗性为额外修正。</p>`
    : "";
}
loadNode(2);
