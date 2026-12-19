/* Five-star level 15 relics. Sources: Mar-7th/StarRailRes index_new/cn/
 * relic_main_affixes.json (groups 51–56), relic_sub_affixes.json (group 5),
 * character_promotions.json and light_cone_promotions.json at level 80.
 * https://www.prydwen.gg/star-rail/guides/relic-stats
 */
const Relics = (() => {
  const elements = {
    Physical: "物理",
    Fire: "火",
    Ice: "冰",
    Thunder: "雷",
    Wind: "风",
    Quantum: "量子",
    Imaginary: "虚数",
  };
  const names = {
    hpFlat: "固定生命",
    flat: "固定攻击",
    defFlat: "固定防御",
    hp: "生命",
    atk: "攻击",
    def: "防御",
    cr: "暴击率",
    cd: "暴击伤害",
    speed: "速度",
    heal: "治疗量",
    hit: "效果命中",
    res: "效果抵抗",
    break: "击破特攻",
    err: "能量恢复效率",
    joy: "欢愉度",
    ...Object.fromEntries(
      Object.entries(elements).map(([key, name]) => [key, name + "属性伤害"]),
    ),
  };
  const unit = (key) =>
    ["flat", "defFlat", "hpFlat", "speed"].includes(key) ? "" : "%";
  const slots = ["头部", "手部", "躯干", "脚部", "位面球", "连结绳"];
  const shared = ["hp", "atk", "def"];
  const allowed = [
    ["hpFlat"],
    ["flat"],
    [...shared, "cr", "cd", "heal", "hit"],
    [...shared, "speed"],
    [...shared, ...Object.keys(elements)],
    [...shared, "break", "err"],
  ];
  const mains = {
    hpFlat: 705.6,
    flat: 352.8,
    hp: 43.2,
    atk: 43.2,
    def: 54,
    cr: 32.4,
    cd: 64.8,
    heal: 34.5606,
    hit: 43.2,
    speed: 25.032,
    break: 64.8,
    err: 19.4394,
    ...Object.fromEntries(Object.keys(elements).map((k) => [k, 38.8803])),
  };
  // Lowest roll and step, in percentage points or raw flat values.
  const tiers = {
    hpFlat: [33.87, 4.23376],
    flat: [16.935, 2.11688],
    defFlat: [16.935, 2.11688],
    hp: [3.456, 0.432],
    atk: [3.456, 0.432],
    def: [4.32, 0.54],
    speed: [2, 0.3],
    cr: [2.592, 0.324],
    cd: [5.184, 0.648],
    hit: [3.456, 0.432],
    res: [3.456, 0.432],
    break: [5.184, 0.648],
  };
  const rolls = Object.fromEntries(
    Object.entries(tiers).map(([k, [low, step]]) => {
      const values = [];
      for (let count = 1; count <= 6; count++)
        for (let q = 0; q <= 2 * count; q++)
          values.push({
            count,
            v: Number((low * count + step * q).toFixed(5)),
          });
      return [k, values];
    }),
  );
  // Precompute the minimum plausible roll count once. Speed searches may
  // evaluate this same gear tens of thousands of times. Accept game display
  // truncation and more precise exported values, without inferring hidden stats.
  const validRolls = Object.fromEntries(
    Object.entries(rolls).map(([stat, values]) => {
      const precision = unit(stat) ? 10 : 1,
        counts = new Map();
      for (const { v, count } of values) {
        const candidates = [
          v,
          Math.floor(v * precision + 1e-7) / precision,
          ...[1, 2, 3, 4].map((d) => Number(v.toFixed(d))),
        ];
        for (const n of candidates) if (!counts.has(n)) counts.set(n, count);
      }
      return [stat, counts];
    }),
  );
  const rollCount = (stat, value) => validRolls[stat].get(value) ?? Infinity;
  const propertyKeys = {
    HPAddedRatio: "hp",
    AttackAddedRatio: "atk",
    DefenceAddedRatio: "def",
    CriticalChanceBase: "cr",
    CriticalDamageBase: "cd",
    SpeedAddedRatio: "speedRatio",
    SPRatioBase: "err",
    StatusProbabilityBase: "hit",
    StatusResistanceBase: "res",
    BreakDamageAddedRatioBase: "break",
    HealRatioBase: "heal",
    ElationDamageAddedRatioBase: "joy",
    ...Object.fromEntries(
      Object.keys(elements).map((k) => [k + "AddedRatio", k]),
    ),
  };
  // Character and cone IDs occupy disjoint ranges. Only base HP is needed here.
  const health = {};
  for (const [value, ids] of [
    [635.04, "20022"],
    [740.88, "20006 20007 20013 20014 20020 20023 21023"],
    [811.44, "1223"],
    [814.968, "1310"],
    [
      846.72,
      "1202 20000 20002 20003 20004 20005 20009 20011 20012 20016 20018 20019 20021 20024 21013 21020 21024 21027 21029 21030 21031 21034 21045 21047 21050 21064 22006 22008 22009 23056 23060 23061",
    ],
    [853.776, "1504"],
    [882, "1002 1210"],
    [892.584, "1209"],
    [917.28, "1103 1111 1206 1207 1215"],
    [931.392, "1102 1112 1406"],
    [
      952.56,
      "1013 20001 20008 20010 20015 20017 21001 21002 21003 21004 21006 21007 21008 21009 21010 21014 21015 21017 21018 21019 21021 21022 21025 21026 21032 21033 21036 21037 21039 21040 21042 21043 21044 21046 21048 21051 21060 21062 21065 21066 22000 22001 22002 22004 22005 22007 23020 23026 23028 23029 23031 23033 23035 23037 23041 23043 23044 23045 23046 23047 23048 23058 23062 23064 23065 24001 24006",
    ],
    [970.2, "1405"],
    [987.84, "1106"],
    [1023.12, "1009 1108 1201"],
    [
      1047.816,
      "1003 1006 1220 1302 1305 1403 1414 1501 1505 1506 1508 1511 8007 8008",
    ],
    [
      1058.4,
      "1001 1110 1214 1224 21000 21005 21011 21012 21016 21028 21035 21038 21041 21052 21053 21054 21055 21056 21057 21058 21061 22003 23001 23004 23005 23006 23007 23010 23012 23015 23016 23018 23019 23022 23023 23024 23027 23030 23032 23036 23051 23053 23054 23055 24000 24002 24003 24004 24005",
    ],
    [1086.624, "1005 1303 1307 1314 1317 1321 1409 8005 8006 8009 8010"],
    [1125.432, "1004 1225 1308 1509 1510"],
    [
      1164.24,
      "1015 1105 1204 1401 1513 23000 23002 23003 23008 23014 23017 23021 23025 23034 23042 23049 23050 23057 23063",
    ],
    [1199.52, "1008"],
    [1203.048, "1304 1315 1410 1503 1512 8001 8002"],
    [1241.856, "1014 1101 1107 1213 1313 1402 1502 8003 8004"],
    [1270.08, "1312 23009 23011 23013 23038 23040 23052"],
    [1280.664, "1203 1309"],
    [1305.36, "1301"],
    [1319.472, "1211 1413"],
    [1340.64, "1109"],
    [1358.28, "1205 1217 1218 1221 1222 1412 1507"],
    [1375.92, "23039 23059"],
    [1397.088, "1104 1306 1415"],
    [1435.896, "1212 1408"],
    [1474.704, "1208"],
    [1552.32, "1404"],
    [1629.936, "1407"],
  ]) {
    for (const id of ids.split(" ")) health[id] = value;
  }
  const isObject = (o) =>
    o !== null && typeof o === "object" && !Array.isArray(o);
  const validSet = (i, id) =>
    typeof id === "string" &&
    (id === "" ||
      (Object.hasOwn(DB.r, id) && id.startsWith(i < 4 ? "1" : "3")));
  function issue(p, i) {
    if (p === null) return "";
    if (!isObject(p) || !validSet(i, p.set)) return "套装与部位不匹配";
    if (!allowed[i].includes(p.main)) return "该部位不能使用此主词条";
    if (!Array.isArray(p.subs) || p.subs.length > 4)
      return "每件最多四条副词条";
    const used = new Set([p.main]);
    let count = 4 - p.subs.length;
    for (const a of p.subs) {
      if (
        !isObject(a) ||
        typeof a.stat !== "string" ||
        !Object.hasOwn(tiers, a.stat)
      )
        return "副词条类型不合法";
      if (used.has(a.stat)) return "主副词条和各副词条不能重复";
      used.add(a.stat);
      const n = rollCount(a.stat, a.value);
      if (!Number.isFinite(n))
        return names[a.stat] + "数值不符合五星档位，请从候选中选择";
      count += n;
    }
    if (count > 9) return "副词条合计超过 9 档，未填项各预留 1 档";
    return "";
  }
  const piecesOf = (x) => x.relics?.pieces;
  function validate(x) {
    if (!isObject(x)) return false;
    const r = x.relics;
    if (r == null) return true;
    return (
      isObject(r) &&
      typeof r.enabled === "boolean" &&
      Array.isArray(r.pieces) &&
      r.pieces.length === 6 &&
      slots.every((_, i) => !issue(r.pieces[i], i)) &&
      (!r.enabled || r.pieces.some(Boolean))
    );
  }
  const active = (x) => x.relics?.enabled === true && validate(x);
  function summary(x) {
    if (!x.relics) return "按部位录入";
    if (!validate(x)) return "遗器待校验";
    return (
      (active(x) ? "已启用 " : "已停用 ") +
      piecesOf(x).filter(Boolean).length +
      "/6"
    );
  }
  function describe(x) {
    if (!active(x)) return "";
    const { sets } = aggregate(x, piecesOf(x));
    return (
      sets
        .map(
          ({ id, n }) =>
            DB.r[id].name +
            " ×" +
            n +
            "　" +
            DB.r[id].desc.slice(0, n / 2).join(" "),
        )
        .join("　") || "未形成套装"
    );
  }
  function healthBase(x) {
    const char = DB.c[x.id]?.baseHp ?? DB.c[x.id]?.hp ?? health[x.id];
    const cone = x.cone
      ? (DB.l[x.cone]?.baseHp ?? DB.l[x.cone]?.hp ?? health[x.cone])
      : 0;
    return Number.isFinite(char) && Number.isFinite(cone) ? char + cone : null;
  }
  function aggregate(x, pieces, delegate = false) {
    const count = new Map(),
      totals = {},
      sets = [];
    const add = (stat, v) => {
      totals[stat] = (totals[stat] || 0) + v;
    };
    for (const p of pieces) {
      if (!p) continue;
      add(p.main, mains[p.main]);
      for (const { stat, value } of p.subs) add(stat, value);
      if (p.set) count.set(p.set, (count.get(p.set) || 0) + 1);
    }
    let set = "";
    for (const [id, n] of count) {
      if (n < 2) continue;
      sets.push({ id, n: n >= 4 ? 4 : 2 });
      // The original engine handles the conditional Genius and Musketeer
      // four-piece passives by ID, along with their static stats.
      if (delegate && n === 4 && ["102", "108"].includes(id)) {
        set = id;
        continue;
      }
      for (const group of DB.r[id].properties.slice(0, Math.floor(n / 2))) {
        for (const { type, value } of group) {
          const stat = propertyKeys[type];
          if (stat) add(stat, 100 * value);
        }
      }
    }
    const c = DB.c[x.id],
      l = DB.l[x.cone];
    const speedBonus =
      l?.path === c.path
        ? l.properties[x.rank - 1]?.find((v) => v.type === "BaseSpeed")
            ?.value || 0
        : 0;
    const baseHP = healthBase(x);
    const delta = {
      hp: (totals.hpFlat || 0) + ((baseHP ?? 0) * (totals.hp || 0)) / 100,
      speed:
        (totals.speed || 0) +
        ((c.spd + speedBonus) * (totals.speedRatio || 0)) / 100,
      bonus: totals[c.element] || 0,
    };
    for (const k of ["flat", "atk", "cr", "cd", "err", "joy"])
      delta[k] = totals[k] || 0;
    return { delta, set, sets, totals, baseHP };
  }
  function apply(x) {
    if (!active(x)) return { ...x };
    const { delta, set } = aggregate(x, piecesOf(x), true);
    const out = { ...x, set };
    // Calculation copies never become a second set of inputs.
    delete out.relics;
    for (const [k, v] of Object.entries(delta)) out[k] = (x[k] || 0) + v;
    return out;
  }
  const fmt = (n) => Number(n.toFixed(3)).toString();
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const option = (value, label, selected, disabled = false) =>
    `<option value="${esc(value)}" ${selected === value ? "selected" : ""} ${disabled ? "disabled" : ""}>${esc(label)}</option>`;
  function open(x, onSave) {
    const dialog = document.createElement("dialog");
    dialog.className = "hsrRelics";
    dialog.setAttribute("aria-labelledby", "hsrRelicTitle");
    const hasSaved = validate(x) && !!x.relics;
    const draft = hasSaved ? structuredClone(piecesOf(x)) : Array(6).fill(null);
    const firstPiece = (i) => ({
      set: validSet(i, x.set) ? x.set : "",
      main: ["hpFlat", "flat", "cr", "speed", DB.c[x.id].element, "atk"][i],
      subs: [],
    });
    const tabs = slots.map((_, i) => i);
    const query = (s) => dialog.querySelector(s);
    const rowOptions = (p, sub) => {
      const keys = Object.keys(tiers);
      return (
        option("", "未填写", sub?.stat || "") +
        keys
          .map((k) =>
            option(
              k,
              names[k] + unit(k),
              sub?.stat,
              k !== sub?.stat &&
                (k === p.main || p.subs.some((a) => a.stat === k)),
            ),
          )
          .join("")
      );
    };
    const row = (i, p, j) => {
      const a = p.subs[j],
        prefix = slots[i] + "副词条 " + (j + 1);
      return `<div class="rPair">
        <select aria-label="${prefix}" data-field="stat" data-j="${j}">${rowOptions(p, a)}</select>
        <input type="number" inputmode="decimal" min="0" step="any" data-field="value" data-j="${j}" aria-label="${prefix}数值"
           list="hsrValues-${a?.stat || ""}" value="${a?.value ?? ""}" ${a ? "" : "disabled"} placeholder="—">
        </div>`;
    };
    function drawPiece(i) {
      const p = draft[i],
        title = slots[i],
        card = query('[data-slot="' + i + '"]');
      card.innerHTML = `<div class="rRow"><b>${title}</b><button data-act="toggle" class="${p ? "" : "rAdd"}">${p ? "卸下" : "＋ 装备"}</button></div>`;
      if (!p) return;
      const opts = Object.entries(DB.r)
        .filter(([id]) => validSet(i, id))
        .map(([id, r]) => option(id, r.name, p.set))
        .join("");
      card.innerHTML += `<div class="rSet"><select data-field="set" aria-label="${title}套装">${option("", "散件 · 不计套装", p.set)}${opts}</select>
        <button data-act="extend" ${p.set ? "" : "disabled"} title="保持主副词条，更换同组套装，补齐空位">配齐${i < 4 ? 4 : 2}件</button></div>
        <select class="rMain" data-field="main" aria-label="${title}主词条" ${allowed[i].length === 1 ? "disabled" : ""}>
         ${allowed[i].map((k) => option(k, names[k] + " +" + fmt(mains[k]) + unit(k), p.main)).join("")}</select>
        <div class="rAffix">${[0, 1, 2, 3].map((j) => row(i, p, j)).join("")}</div>
        <div class="rError" role="status"></div>`;
    }
    function update() {
      const n = draft.filter(Boolean).length;
      let error = "";
      tabs.forEach((i) => {
        if (!draft[i]) return;
        const warning = issue(draft[i], i);
        query('[data-slot="' + i + '"] .rError').textContent = warning;
        if (warning && !error) error = slots[i] + " · " + warning;
      });
      query('[data-act="save"]').disabled = !!error || n === 0;
      query('[data-act="empty"]').disabled = !n;
      query('[data-act="fill"]').disabled = n === 6;
      query('[data-act="disable"]').disabled = !!error || n === 0;
      query(".rCount").textContent = n + " / 6";
      const preview = query(".rPreview");
      if (error) {
        preview.textContent = error;
        return;
      }
      if (!n) {
        preview.textContent =
          "选择部位录入，或一键补入常用主词条。空位不提供属性。";
        return;
      }
      const { delta, sets, totals, baseHP } = aggregate(x, draft);
      const display = {
        hp: "生命",
        speed: "速度",
        atk: "攻击",
        flat: "固定攻击",
        cr: "暴击率",
        cd: "暴伤",
        bonus: "属性增伤",
        err: "回能",
        joy: "欢愉度",
      };
      const chips = Object.entries(display)
        .filter(([k]) => delta[k])
        .map(
          ([k, title]) =>
            `<span>${title} <b>${delta[k] > 0 ? "+" : ""}${fmt(delta[k])}${k === "hp" ? "" : unit(k)}</b></span>`,
        );
      const activeSets = sets.map(({ id, n }) => DB.r[id].name + " ×" + n);
      const unused = Object.keys(totals).filter(
        (k) =>
          ["heal", "hit", "break", "def", "defFlat", "res"].includes(k) ||
          (Object.hasOwn(elements, k) && k !== DB.c[x.id].element),
      );
      if (baseHP == null && totals.hp) unused.push("hp");
      preview.innerHTML = `<div class="rChips">${chips.join("")}</div><div class="rEffects">${esc(activeSets.join("　") || "未形成套装")}
        ${unused.length ? " · 仅记录 " + unused.map((k) => names[k] + " " + fmt(totals[k]) + unit(k)).join("、") : ""}</div>`;
    }
    function refresh() {
      tabs.forEach(drawPiece);
      update();
    }
    function save(enabled) {
      const next = { ...x };
      if (enabled === null) delete next.relics;
      else next.relics = { pieces: structuredClone(draft), enabled };
      if (!validate(next)) return;
      dialog.close();
      onSave(next);
    }
    dialog.innerHTML = `<style>
      dialog.hsrRelics{width:min(910px,96vw);max-width:none;margin:auto;padding:0;overflow:hidden;max-height:94vh;color:#e3ecfd;background:#111c30;border:1px solid #3a4a68;border-radius:16px;color-scheme:dark;box-shadow:0 20px 80px #05091db8;font:14px/1.5 "Microsoft YaHei",sans-serif}
      .hsrRelics::backdrop{background:#050a19bc;backdrop-filter:blur(4px)}
      .hsrRelics *{box-sizing:border-box}
      .hsrRelics .rContent{display:flex;flex-direction:column;max-height:92vh;max-height:92dvh}
      .hsrRelics .rHead,.hsrRelics .rFoot{padding:14px 18px;background:#111c30}
      .hsrRelics .rHead{border-bottom:1px solid #33435e}
      .hsrRelics .rFoot{border-top:1px solid #33435e}
      .hsrRelics .rHead h2{font-size:17px;margin:0}
      .hsrRelics b,.hsrRelics .rCount{color:#f4d59c}
      .hsrRelics button,.hsrRelics select,.hsrRelics input{display:block;min-width:0;min-height:32px;height:auto;padding:5px 7px;border:1px solid #364969;border-radius:6px;background:#0d172a;font-family:inherit;line-height:1.45;color:inherit;margin:0}
      .hsrRelics button{cursor:pointer;white-space:nowrap;width:auto;font-size:13px}
      .hsrRelics select,.hsrRelics input{width:100%;font-size:13px}
      .hsrRelics .rMain{background:#232d41;color:#f5d9a4}
      .hsrRelics button:disabled,.hsrRelics input:disabled{opacity:.45;cursor:default}
      .hsrRelics button:not(:disabled):hover,.hsrRelics :focus-visible{outline:1px solid #77dace;outline-offset:1px}
      .hsrRelics .rRow{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
      .hsrRelics .rRow>:last-child{margin-left:auto}
      .hsrRelics .rScroll{overflow:auto;overscroll-behavior:contain;padding:14px 18px}
      .hsrRelics .rNote,.hsrRelics .rEffects{font-size:12px;color:#b5c8e4}
      .hsrRelics .rNote{margin:8px 0 12px}
      .hsrRelics .rPreview{margin-top:8px;font-size:13px;color:#c4d5ec}
      .hsrRelics .rChips{display:flex;flex-wrap:wrap;gap:4px 14px}
      .hsrRelics .rEffects{margin-top:4px;color:#8fe1d4}
      .hsrRelics .rError:not(:empty){font-size:12px;color:#ffab99}
      .hsrRelics .rGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
      .hsrRelics .rCard{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;border:1px solid #30415c;padding:10px;background:#17253d;border-radius:10px}
      .hsrRelics .rSet,.hsrRelics .rAffix,.hsrRelics .rPair{display:grid;gap:6px}
      .hsrRelics .rSet{grid-template-columns:minmax(0,1fr) auto}
      .hsrRelics .rAffix{grid-template-columns:repeat(2,minmax(0,1fr))}
      .hsrRelics .rPair{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:3px}
      .hsrRelics .rPair select,.hsrRelics .rPair input{font-size:12px;padding:4px}
      .hsrRelics .rAdd{color:#96e9d9}
      .hsrRelics .rSave{background:#f4d59c;color:#172031;font-weight:bold;padding-inline:18px}
      .hsrRelics .rActions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
      .hsrRelics .rFoot .rActions{margin-left:auto}
      @media(max-width:825px){.hsrRelics .rAffix{grid-template-columns:1fr}}
      @media(max-width:620px){.hsrRelics .rGrid{grid-template-columns:1fr}.hsrRelics .rHead,.hsrRelics .rScroll,.hsrRelics .rFoot{padding:10px}.hsrRelics .rHead h2{font-size:15px}.hsrRelics .rFoot button{padding:5px;font-size:12px}.hsrRelics .rFoot .rActions{margin-left:0}.hsrRelics .rPreview{max-height:85px;overflow:auto}}
     </style>
     <div class="rContent">
      <div class="rHead"><div class="rRow"><h2 id="hsrRelicTitle">${esc(DB.c[x.id].name)} · 五星遗器 +15</h2><b class="rCount"></b><button data-act="cancel" aria-label="关闭遗器编辑器">关闭</button></div>
      <div class="rPreview" aria-live="polite"></div></div>
      <div class="rScroll">
       <div class="rActions"><button data-act="fill">补齐常用主词条</button><button data-act="empty">全部卸下</button></div>
       <p class="rNote">启用后替代整套选择，以上属性叠加到手填面板。请在主界面填写未穿遗器的数值。生命百分比按角色与光锥的 80 级白值计算。只统计静态属性、快枪手四件普攻增伤和天才四件无视防御。</p>
       <p class="rNote">副词条选类型后填游戏显示值，或从候选中选精确值。每件可只填部分副词条，百分比填 5.8 代表 5.8%。同组配齐会替换套装并补齐空位，保留已填词条。</p>
       <div class="rGrid">${tabs.map((i) => `<div data-slot="${i}" class="rCard"></div>`).join("")}</div>
      </div>
      <div class="rFoot rRow">
       <div class="rActions">${hasSaved ? '<button data-act="clear">清除配装</button>' : ""}<button data-act="disable">保存并停用</button></div>
       <div class="rActions"><button data-act="cancel">取消</button><button data-act="save" class="rSave">启用并保存</button></div>
      </div>
      ${Object.entries(rolls)
        .map(
          ([k, values]) =>
            `<datalist id="hsrValues-${k}">${values.map(({ count, v }) => `<option value="${v}">${count} 档</option>`).join("")}</datalist>`,
        )
        .join("")}
     </div>`;
    dialog.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn || btn.disabled) return;
      const i = Number(btn.closest("[data-slot]")?.dataset.slot);
      switch (btn.dataset.act) {
        case "cancel":
          return dialog.close();
        case "clear":
          return save(null);
        case "save":
          return save(true);
        case "disable":
          return save(false);
        case "toggle":
          draft[i] = draft[i] ? null : firstPiece(i);
          break;
        case "fill":
          tabs.forEach((k) => (draft[k] ??= firstPiece(k)));
          break;
        case "empty":
          draft.fill(null);
          break;
        case "extend":
          tabs
            .filter((k) => k < 4 === i < 4)
            .forEach((k) => {
              draft[k] ??= firstPiece(k);
              draft[k].set = draft[i].set;
            });
          break;
      }
      refresh();
    });
    function edit(e) {
      const field = e.target.dataset.field;
      if (!field || (e.type === "input") !== (field === "value")) return;
      const i = Number(e.target.closest("[data-slot]").dataset.slot),
        p = draft[i];
      const j = Number(e.target.dataset.j),
        v = e.target.value;
      if (field === "stat") {
        if (!v) p.subs.splice(j, 1);
        else
          p.subs[Math.min(j, p.subs.length)] = {
            stat: v,
            value: rolls[v][0].v,
          };
      } else if (field === "value") p.subs[j].value = e.target.valueAsNumber;
      else p[field] = v;
      if (field !== "value") drawPiece(i);
      update();
    }
    dialog.addEventListener("change", edit);
    dialog.addEventListener("input", edit);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.appendChild(dialog);
    refresh();
    dialog.showModal();
  }
  return { validate, apply, open, summary, active, describe };
})();
