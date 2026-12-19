// Local-only saves, imports and quick navigation. All read paths use the same validator.
const Archive = (() => {
  const shelfKey = "starrail.v4.teams",
    draftKey = "starrail.v4.last";
  let rows = [],
    warning = false,
    removed = null;
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
    } catch {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      if (!warning || key === shelfKey)
        message("本地保存失败，请导出 JSON 备份。", 6000);
      warning = true;
      return false;
    }
  }
  const clean = (raw) => {
    if (
      !raw?.f ||
      !Array.isArray(raw.team) ||
      !raw.team.length ||
      raw.team.length > 4
    )
      throw Error("编队格式有误");
    const pick = (obj, keys) =>
      Object.fromEntries(
        keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]),
      );
    const field = {
      ...fieldDefaults,
      ...pick(raw.f, [
        ...Object.keys(fieldDefaults),
        ...enemyFields.map((a) => a[0]),
        "quantum",
        "broken",
      ]),
    };
    const check = (obj, list) =>
      list.every(([k, , min, max]) => valid(k, obj[k], min, max));
    const flags = {
      stage: [0, 1, 2, 3, 4, 5, 6],
      target: [0, 1],
      phases: [1, 2, 3],
      gift: [0, 1],
      tech: [0, 1],
      box: [0, 1, 2, 3],
      ownership: [0, 1, 2],
      emanator: [0, 1, 2, 3],
      quantum: [0, 1],
      broken: [0, 1],
    };
    if (
      !check(field, enemyFields) ||
      Object.entries(flags).some(([k, a]) => !a.includes(field[k])) ||
      ![field.opening, field.afterMoment].every(
        (n) => n === null || (Number.isInteger(n) && n >= 0 && n <= 999),
      )
    )
      throw Error("战场参数超出可用范围");
    const members = raw.team.map((obj) => {
      if (!obj || typeof obj.id !== "string" || !Object.hasOwn(DB.c, obj.id))
        throw Error("角色不存在");
      const def = member(obj.id),
        m = { ...def, ...pick(obj, [...Object.keys(def), "relics"]) };
      if (
        !check(m, fields) ||
        !valid("eid", m.eid, 0, 6) ||
        !valid("rank", m.rank, 1, 5) ||
        ![0, 1, 2].includes(m.auto) ||
        [m.cone, m.set].some(
          (v, i) =>
            typeof v !== "string" ||
            (v !== "" && !Object.hasOwn(i ? DB.r : DB.l, v)),
        ) ||
        (Object.hasOwn(m, "relics") && !Relics.validate(m))
      )
        throw Error("角色属性、行动循环或遗器不合法");
      return m;
    });
    if (new Set(members.map((m) => m.id)).size !== members.length)
      throw Error("同一编队不能重复选择角色");
    const plan = raw.plan ?? null;
    if (
      plan !== null &&
      (!Array.isArray(plan) ||
        plan.length > 20000 ||
        !plan.every(
          (k) =>
            typeof k === "string" &&
            k.length <= 32 &&
            /^[a-zA-Z0-9_:@+-]+$/.test(k),
        ))
    )
      throw Error("手动轴格式不匹配");
    const cfg = { team: members, f: field, plan };
    if (
      plan &&
      simulate(members, field, true, plan).decisions.length !== plan.length
    )
      throw Error("手动轴中有无法执行的操作");
    return structuredClone(cfg);
  };
  const title = (cfg) => cfg.team.map((x) => DB.c[x.id].name).join(" · ");
  function show() {
    const d = $("archive");
    d.innerHTML = `<div class="row"><h2>我的编队</h2><button class="right" onclick="$('archive').close()">关闭</button></div>
   <p>保存在本机当前浏览器，包含面板、组队、关卡和正在查看的手动轴。换设备前可导出 JSON 或带配置的分享图。</p>
   <form class="row" id="saveForm"><input maxlength="60" aria-label="编队名称" required placeholder="输入编队名称"><button class="primary">另存编队</button></form>
   <div id="collection"></div>`;
    const form = $("saveForm");
    form.querySelector("input").value = title({ team }).slice(0, 60);
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = form.querySelector("input").value.trim();
      if (!name) return;
      const next = [{ name, cfg: snapshot(), at: Date.now() }, ...rows];
      if (write(shelfKey, next)) {
        rows = next;
        paint();
        form.querySelector("input").select();
      }
    };
    paint();
    d.showModal();
  }
  function paint() {
    $("collection").innerHTML =
      (removed
        ? '<button onclick="Archive.undo()">撤销刚才的删除</button>'
        : "") +
      (rows.length
        ? rows
            .map(
              (
                { name, cfg, at },
                i,
              ) => `<article class="saved"><b>${esc(name)}</b><small>${cfg.f.stage ? stageNames[cfg.f.stage] : esc(cfg.f.name)} · ${cfg.plan ? cfg.plan.length + " 步手动轴" : "自动轴"} · ${new Date(at).toLocaleDateString("zh-CN")}</small>
     <p>${cfg.team.map((m) => esc(DB.c[m.id].name) + " E" + m.eid + " · " + stats(m).spd.toFixed(1) + "速").join("　")}</p>
     <div class="row"><button class="primary" onclick="Archive.use(${i})">载入存档</button>${tab === 1 ? `<button onclick="Archive.compare(${i})">设为 A</button>` : ""}<button onclick="Archive.use(${i},true)">仅带队到当前关卡</button><button class="right" onclick="Archive.drop(${i})">删除</button></div></article>`,
            )
            .join("")
        : "<p>还没有存档。输入名称即可保存当前方案。</p>");
  }
  function drop(i) {
    const next = rows.slice(),
      row = next.splice(i, 1)[0];
    if (write(shelfKey, next)) {
      removed = { i, row };
      rows = next;
      paint();
    }
  }
  function undo() {
    if (!removed) return;
    const next = rows.slice();
    next.splice(removed.i, 0, removed.row);
    if (write(shelfKey, next)) {
      removed = null;
      rows = next;
      paint();
    }
  }
  function use(i, only = false) {
    const cfg = structuredClone(rows[i].cfg);
    if (only) {
      cfg.f = { ...f, ...personalOptions(cfg.f) };
      cfg.plan = null;
    }
    $("archive").close();
    install(cfg);
  }
  function compare(i) {
    baseline = structuredClone(rows[i].cfg);
    $("archive").close();
    render();
  }
  function init() {
    const list = read(shelfKey, []);
    if (Array.isArray(list))
      for (const row of list) {
        try {
          if (typeof row.name === "string")
            rows.push({
              cfg: clean(row.cfg),
              name: row.name,
              at: Number(row.at),
            });
        } catch {}
      }
    const last = read(draftKey, null);
    if (last)
      try {
        return clean(last);
      } catch {}
    return null;
  }
  function remember() {
    write(draftKey, snapshot());
  }
  return { show, drop, undo, use, compare, clean, init, remember };
})();
const snapshot = () =>
  structuredClone({
    team,
    f,
    plan:
      tab === 3
        ? manualKeys
        : tab === 1 && compareManual && manualKeys.length
          ? currentResult.decisions.map((d) => d.key)
          : null,
  });
const personalOptions = (source) =>
  Object.fromEntries(
    [
      "tech",
      "ownership",
      "emanator",
      "box",
      "gift",
      "opening",
      "afterMoment",
    ].map((k) => [k, source[k]]),
  );
function install(cfg) {
  ({ team, f } = cfg);
  compareManual = false;
  idx = 0;
  tab = cfg.plan ? 3 : 0;
  manualKeys = cfg.plan ?? [];
  redoKeys = [];
  best = axisBest = baseline = null;
  draw();
}
let toastTimer;
function message(text, ms = 3400) {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, ms);
}
async function restore(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    if (file.size > 24 * 1024 * 1024) throw Error("文件过大");
    const png = file.type === "image/png" || /\.png$/i.test(file.name);
    const data = png
      ? await BattleReport.read(file)
      : JSON.parse(await file.text());
    const cfg = Archive.clean(data);
    install(cfg);
    message("已载入 " + team.length + " 人编队" + (cfg.plan ? "与手动轴" : ""));
  } catch (e) {
    message(
      "导入失败，" +
        (e instanceof SyntaxError
          ? "请选择本工具的配置 JSON 或分享图原件"
          : e.message),
      6000,
    );
  } finally {
    input.value = "";
  }
}
function downloadJSON(name, data) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  link.download = name + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
function save() {
  downloadJSON("星轨配置", snapshot());
}
function exportLog() {
  downloadJSON("战斗明细", { ...snapshot(), log: currentResult.log });
}
async function shareReport() {
  try {
    await BattleReport.image(snapshot(), currentResult);
    message(
      "分享图含当前配置，请发送 PNG 原图，压缩后可能无法重新导入。",
      6000,
    );
  } catch (e) {
    message("分享图生成失败，" + e.message);
  }
}
function switchTab(n) {
  tab = n;
  render();
  if (n === 3) $("tabs").scrollIntoView({ block: "start" });
}
function findTool(onlyCharacters = false) {
  const d = $("finder");
  d.innerHTML = `<div class="row"><h2>${onlyCharacters ? "替换当前角色" : "快捷搜索"}</h2><button class="right" onclick="$('finder').close()">关闭</button></div><input type="search" aria-label="搜索内容" placeholder="${onlyCharacters ? "输入角色名、属性或命途" : "搜索功能、关卡、角色或光锥"}" autofocus><div id="matches"></div>`;
  const el = d.querySelector("input"),
    list = $("matches");
  const types = {
    Knight: "存护",
    Rogue: "巡猎",
    Mage: "智识",
    Warlock: "虚无",
    Warrior: "毁灭",
    Shaman: "同谐",
    Priest: "丰饶",
    Memory: "记忆",
    Elation: "欢愉",
  };
  const element = {
    Ice: "冰",
    Fire: "火",
    Wind: "风",
    Physical: "物理",
    Imaginary: "虚数",
    Quantum: "量子",
    Thunder: "雷",
  };
  const actions = [
    ...(!onlyCharacters
      ? [
          ...["战斗模拟", "方案对比", "辅助排轴", "手动排轴"].map((v, i) => [
            v,
            "功能",
            () => {
              switchTab(i);
              $("out").scrollIntoView();
            },
          ]),
          ["我的编队", "存档", Archive.show],
          ["编辑六件遗器", "配装", editRelics],
          ["速度门槛", "配速门槛", () => speedGuide(idx)],
          ["分享战报", "图片", shareReport],
          ["模拟记录", "明细", () => $("history").scrollIntoView()],
          ...stageNames.map((n, i) => [n, "战场", () => loadNode(i)]),
        ]
      : []),
    ...Object.entries(DB.c).map(([id, c]) => [
      c.name,
      "角色 " + element[c.element] + " · " + types[c.path] + " " + id,
      () => {
        const n = team.findIndex((m) => m.id === id);
        if (n >= 0) {
          idx = n;
          draw();
        } else update("id", id);
        $("editor").scrollIntoView();
      },
    ]),
    ...(!onlyCharacters
      ? Object.entries(DB.l).map(([id, l]) => [
          l.name,
          "光锥 · " + types[l.path],
          () => {
            update("cone", id);
            $("editor").scrollIntoView();
          },
        ])
      : []),
  ];
  function refresh() {
    const term = el.value.trim().toLowerCase();
    list.replaceChildren();
    for (const [name, kind, run] of actions
      .filter(([name, k]) => (name + " " + k).toLowerCase().includes(term))
      .slice(0, 80)) {
      const button = document.createElement("button");
      button.innerHTML = `<span>${esc(name)}</span><small>${esc(kind)}</small>`;
      button.onclick = () => {
        d.close();
        run();
      };
      list.append(button);
    }
    if (!list.childElementCount) list.textContent = "没有匹配项";
  }
  el.oninput = refresh;
  el.onkeydown = (e) => {
    if (!e.isComposing && e.key === "Escape") {
      e.preventDefault();
      d.close();
      return;
    }
    if (!e.isComposing && e.key === "Enter") list.firstElementChild?.click();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      list.firstElementChild?.focus();
    }
  };
  list.onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      (e.key === "ArrowDown"
        ? e.target.nextElementSibling
        : e.target.previousElementSibling || el
      )?.focus();
    }
  };
  refresh();
  d.showModal();
}
document.addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k" &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    findTool();
  }
});
