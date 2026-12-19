// Self-contained battle reports. The chart is a regular PNG, and its private
// ancillary chunk contains only the editable input needed to replay the run.
const BattleReport = (() => {
  const chunkType = "hsRc";
  const maxConfig = 256 * 1024;
  const maxImage = 16 * 1024 * 1024;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  const format = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });
  const number = (v) => format.format(v);
  const speed = (v) => Number(v.toFixed(2)).toString();
  const color = ["#83d8ff", "#f8b99c", "#b8adff", "#79e5c7"];
  const gold = "#f6d495",
    white = "#f1f6ff",
    dim = "#acbfdc";

  function save(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let i = 0; i < 8; i++)
      value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function crc(bytes, start, end) {
    let value = 0xffffffff;
    for (let i = start; i < end; i++)
      value = (value >>> 8) ^ crcTable[(value ^ bytes[i]) & 255];
    return (value ^ 0xffffffff) >>> 0;
  }

  function configChunk({ team, f, plan }) {
    const text = encoder.encode(JSON.stringify({ version: 1, team, f, plan }));
    if (text.length > maxConfig)
      throw Error("配置超过 256 KB，请改用 JSON 导出。");
    const bytes = new Uint8Array(12 + text.length);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, text.length);
    bytes.set(encoder.encode(chunkType), 4);
    bytes.set(text, 8);
    view.setUint32(bytes.length - 4, crc(bytes, 4, bytes.length - 4));
    return bytes;
  }

  // Parse the container only. Never decode image pixels or compressed metadata.
  async function read(file) {
    if (!file || !file.size || file.size > maxImage)
      throw Error("请选择不超过 16 MB 的 PNG 战报原图。");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!signature.every((v, i) => bytes[i] === v))
      throw Error("无法识别图片，请选择星轨演算室导出的 PNG 原图。");
    const view = new DataView(bytes.buffer);
    const fail = () => {
      throw Error("战报文件已损坏，请重新获取原图。");
    };
    let payload,
      pixels = false,
      ended = false;
    for (let pos = 8, count = 0; pos + 12 <= bytes.length;) {
      if (++count > 16384) fail();
      const length = view.getUint32(pos);
      const end = pos + 8 + length;
      if (
        end + 4 > bytes.length ||
        crc(bytes, pos + 4, end) !== view.getUint32(end)
      )
        fail();
      const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
      if (pos === 8 && (type !== "IHDR" || length !== 13)) fail();
      if (type === "IHDR" && pos !== 8) fail();
      if (type === "IDAT" && length) pixels = true;
      if (type === chunkType) {
        if (payload || !length || length > maxConfig) fail();
        payload = bytes.subarray(pos + 8, end);
      }
      pos = end + 4;
      if (type === "IEND") {
        if (pos !== bytes.length || length) fail();
        ended = true;
        break;
      }
    }
    if (!pixels || !ended) fail();
    if (!payload)
      throw Error(
        "没有找到配置。截图或压缩图片可能丢失配置，请使用导出的 PNG 原图。",
      );
    let data;
    try {
      data = JSON.parse(decoder.decode(payload));
    } catch {
      fail();
    }
    if (data?.version !== 1) throw Error("暂不支持这张图片的战报版本。");
    const { team, f, plan } = data;
    if (!Array.isArray(team) || !f || typeof f !== "object" || Array.isArray(f))
      fail();
    // The same import validation as ordinary JSON is required at the caller.
    return plan === undefined ? { team, f } : { team, f, plan };
  }

  const columns = {
    wave: "波次",
    cycle: "轮次",
    time: "行动值",
    slot: "队伍序号",
    name: "单位",
    action: "行为",
    target: "目标",
    sp: "战技点",
    en: "能量或资源",
    cap: "开大门槛",
    points: "笑点或爽点",
    dmg: "本次伤害",
    hp: "剩余生命",
    tough: "韧性",
    total: "累计伤害",
    banger: "好活或绝活",
    wish: "愿力",
    ascension: "升格剩余回合",
    debt: "欢愉负债",
    moment: "阿哈时刻累计次数",
    note: "结算说明",
  };
  function csvCell(value) {
    if (value == null) return "";
    if (typeof value === "number") return String(value);
    let text =
      typeof value === "object" ? JSON.stringify(value) : String(value);
    // Quoting alone does not stop spreadsheet applications interpreting formulae.
    if (/^[\s\u0000-\u001f\u200b-\u200f]*[=+@\-＝＋－＠]|^[\t\r\n]/u.test(text))
      text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  function csv({ log }) {
    const keys = new Set(Object.keys(columns)),
      factors = new Set();
    for (const item of log) {
      for (const key of Object.keys(item)) if (key !== "factors") keys.add(key);
      for (const key of Object.keys(item.factors || {})) factors.add(key);
    }
    const names = [...keys],
      zones = [...factors];
    const parts = ["\ufeff"];
    const row = (values) => parts.push(values.map(csvCell).join(",") + "\r\n");
    row([
      "序号",
      ...names.map((k) => columns[k] ?? k),
      ...zones.map((k) => "乘区·" + k),
    ]);
    log.forEach((o, i) =>
      row([
        i + 1,
        ...names.map((k) =>
          k === "slot" ? (o.slot >= 0 ? o.slot + 1 : "") : o[k],
        ),
        ...zones.map((k) => o.factors?.[k]),
      ]),
    );
    save(
      new Blob(parts, { type: "text/csv;charset=utf-8" }),
      "星轨演算室-模拟明细.csv",
    );
  }

  const primary = new Set([
    "秘技攻击",
    "秘技盲盒",
    "普攻",
    "战技",
    "强化普攻",
    "终结技",
    "阿哈时刻",
    "敌方行动",
  ]);
  function timeline(log) {
    // Snapshot cumulative damage at the end of an event. Coalesce multiple
    // targets of one AoE without merging repeated skills on the same target.
    const items = [];
    for (let i = 0; i < log.length && items.length < 12; i++) {
      const first = log[i];
      if (!primary.has(first.action)) continue;
      const targets = new Set([first.target]);
      while (i + 1 < log.length) {
        const next = log[i + 1];
        if (next.time !== first.time || next.wave !== first.wave) break;
        if (primary.has(next.action)) {
          if (
            next.slot !== first.slot ||
            next.action !== first.action ||
            targets.has(next.target) ||
            first.slot < 0
          )
            break;
          targets.add(next.target);
        }
        i++;
        if (next.action === "时刻结算") break;
      }
      items.push({ ...first, sp: log[i].sp, total: log[i].total });
    }
    return items;
  }

  function stageName(f) {
    if (!f.stage) return f.name || "训练靶";
    const season = f.stage >= 4 ? "4.7 漆黑残响" : "4.3 学院怪谈";
    const boss = STAGES[f.stage - 1].waves.at(-1)[0];
    return (
      season + "  /  " + ["Ⅰ", "Ⅱ", "Ⅲ"][(f.stage - 1) % 3] + "  " + boss.name
    );
  }

  function poster({ f, plan }, r) {
    const entries = timeline(r.log);
    const chart = 590,
      memberHeight = 132,
      rowHeight = 59;
    const rosterEnd = chart + memberHeight * r.party.length;
    const table = rosterEnd + 178;
    const foot = table + Math.max(entries.length, 1) * rowHeight + 26;
    const canvas = document.createElement("canvas");
    const W = (canvas.width = 1080),
      H = (canvas.height = foot + 168);
    const g = canvas.getContext("2d");
    if (!g) throw Error("当前浏览器不支持生成战报图片。");
    const font =
      '"Segoe UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
    function text(
      str,
      x,
      y,
      size,
      fill = white,
      weight = 500,
      max = W - 116,
      align = "left",
    ) {
      g.font = weight + " " + size + "px " + font;
      g.fillStyle = fill;
      g.textAlign = align;
      g.textBaseline = "middle";
      let value = String(str).replace(/[\r\n\t]+/g, " ");
      if (g.measureText(value).width > max * 1.25) {
        const chars = Array.from(value).slice(0, 90);
        while (chars.length && g.measureText(chars.join("") + "…").width > max)
          chars.pop();
        value = chars.join("") + "…";
      }
      g.fillText(value, x, y, max);
    }
    function line(x1, y1, x2, y2, stroke = "#283952", width = 1.5) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
    function dot(x, y, radius, fill) {
      g.beginPath();
      g.fillStyle = fill;
      g.arc(x, y, radius, 0, 2 * Math.PI);
      g.fill();
    }
    function star(x, y, size, fill) {
      g.beginPath();
      g.moveTo(x, y - size);
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ])
        g.quadraticCurveTo(x, y, x + dx * size, y + dy * size);
      g.fillStyle = fill;
      g.fill();
    }
    function band(y, height, fill) {
      g.fillStyle = fill;
      g.fillRect(42, y, W - 84, height);
    }
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#122445");
    bg.addColorStop(0.25, "#0d192e");
    bg.addColorStop(1, "#0b1426");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // A small inclined orbital diagram, created from primitives for offline use.
    g.save();
    g.beginPath();
    g.rect(0, 0, W, 361);
    g.clip();
    const glow = g.createRadialGradient(882, 196, 10, 882, 196, 333);
    glow.addColorStop(0, "#466492");
    glow.addColorStop(0.6, "#253f6a91");
    glow.addColorStop(1, "#13234400");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, 361);
    for (let i = 0; i < 87; i++)
      dot(
        (i * 281.3) % W,
        (i * i * 23.41) % 357,
        0.6 + (i % 4) * 0.36,
        i % 3 ? "#9cc5ef44" : "#c9e6ff99",
      );
    g.translate(890, 190);
    g.rotate(-0.51);
    for (const radius of [109, 185, 304]) {
      g.beginPath();
      g.ellipse(0, 0, radius, radius * 0.38, 0, 0, Math.PI * 2);
      g.strokeStyle = radius === 185 ? "#ffe3a88a" : "#abcef575";
      g.lineWidth = 1.8;
      g.stroke();
    }
    const planet = g.createLinearGradient(-28, -46, 30, 48);
    planet.addColorStop(0, "#ffe6aa");
    planet.addColorStop(0.35, "#b99c77");
    planet.addColorStop(0.8, "#413f51");
    planet.addColorStop(1, "#182844");
    dot(0, 0, 53, planet);
    g.beginPath();
    g.ellipse(0, 0, 109, 15, 0.1, 0, Math.PI);
    g.strokeStyle = "#ffdfa5";
    g.lineWidth = 3.5;
    g.stroke();
    dot(-185, 0, 7, gold);
    star(132, -49, 19, "#f7faff");
    star(-88, -84, 13, "#aff1ff");
    g.restore();

    star(77, 58, 26, gold);
    star(99, 40, 9, "#fff3d4");
    text("星轨演算室", 120, 58, 31, white, 700);
    line(301, 44, 301, 72, "#627089");
    text("模拟战报", 324, 58, 26, dim);
    text(
      f.stage ? "混沌回忆  ·  星启 12" : "训练模拟",
      1020,
      58,
      24,
      white,
      600,
      300,
      "right",
    );
    text(stageName(f), 60, 129, 32, white, 600, 672);
    text("总伤害", 62, 188, 25, dim);
    text(number(r.total), 55, 254, 88, gold, 700, 665);
    text("有效伤害  " + number(r.effective), 62, 325, 26, white, 500, 400);
    text("模拟上限  " + f.limit + " AV", 475, 325, 25, dim, 500, 270);
    band(365, 122, "#1b2d48");
    const stats = [
      [
        "击杀 AV",
        r.kill == null ? (r.prompt ? "待决策" : "未击杀") : r.kill.toFixed(2),
      ],
      ["我方行动", r.turns + " 次"],
      ["终结技", r.party.reduce((n, x) => n + x.ultCount, 0) + " 次"],
      ["阿哈时刻", r.moments + " 次"],
    ];
    stats.forEach(([k, v], i) => {
      const x = 76 + 249 * i;
      if (i) line(x - 34, 390, x - 34, 462, "#3d5270");
      text(k, x, 400, 23, dim);
      text(v, x, 450, 37, white, 700, 188);
    });
    const cost = r.party.reduce((n, x) => n + x.cost, 0);
    text("队伍输出", 60, 548, 36, white, 700);
    const other = Math.max(0, r.total - r.party.reduce((n, x) => n + x.sum, 0));
    const detail =
      (other > 0.5 ? "关卡伤害 " + number(other) + "   ·   " : "") +
      cost +
      " 金   ·   " +
      (plan == null ? "自动排轴" : "手动排轴");
    text(detail, 1020, 548, 24, dim, 500, 685, "right");
    r.party.forEach((member, i) => {
      const y = chart + i * memberHeight,
        accent = color[i];
      const share = r.total > 0 ? member.sum / r.total : 0;
      line(60, y, 1020, y);
      dot(88, y + 49, 27, accent + "22");
      text(i + 1, 88, y + 49, 26, accent, 700, 40, "center");
      text(member.name + "  E" + member.eid, 134, y + 34, 30, white, 650, 345);
      text(
        member.cone
          ? DB.l[member.cone].name + "  S" + member.rank
          : "未装备光锥",
        134,
        y + 78,
        23,
        dim,
        500,
        350,
      );
      text("速度  " + speed(member.spd), 500, y + 34, 26, white, 600, 205);
      text(
        member.n + " 动   " + member.ultCount + " 次终结技",
        500,
        y + 78,
        22,
        dim,
        500,
        234,
      );
      text(number(member.sum), 1020, y + 34, 34, white, 650, 274, "right");
      text(
        (share * 100).toFixed(1) + "%",
        1020,
        y + 78,
        25,
        accent,
        600,
        180,
        "right",
      );
      line(134, y + 109, 1020, y + 109, "#21324c", 7);
      if (share > 0)
        line(134, y + 109, 134 + 886 * Math.min(1, share), y + 109, accent, 7);
    });
    text("行动时间线", 60, rosterEnd + 60, 36, white, 700);
    const stamp = entries.length
      ? "前 " + entries.length + " 个关键事件"
      : "暂无关键事件";
    text(
      stamp + "   ·   共 " + r.log.length + " 条明细",
      1020,
      rosterEnd + 60,
      24,
      dim,
      500,
      600,
      "right",
    );
    band(table - 64, 56, "#192b45");
    text("行动值", 155, table - 36, 23, dim, 500, 110, "right");
    text("单位", 235, table - 36, 23, dim);
    text("动作", 505, table - 36, 23, dim);
    text("战技点", 734, table - 36, 23, dim, 500, 100, "center");
    text("累计伤害", 1012, table - 36, 23, dim, 500, 200, "right");
    if (entries.length > 1)
      line(
        195,
        table + 29,
        195,
        table + 29 + (entries.length - 1) * rowHeight,
        "#435776",
        2,
      );
    if (!entries.length)
      text("行动窗口内尚无出手记录", 60, table + 30, 24, dim);
    entries.forEach((o, i) => {
      const y = table + i * rowHeight + 29,
        moment = o.action === "阿哈时刻";
      const accent = moment ? gold : color[o.slot] || dim;
      if (moment) band(y - 28, 56, "#f6d4950d");
      if (moment || o.action === "终结技") star(195, y, 18, accent);
      else dot(195, y, 6, accent);
      text(o.time.toFixed(2), 155, y, 25, dim, 500, 110, "right");
      text(moment ? "阿哈" : o.name, 235, y, 25, accent, 600, 246);
      text(o.action, 505, y, 25, moment ? gold : white, 500, 170);
      text(o.sp, 734, y, 25, white, 500, 80, "center");
      text(number(o.total), 1012, y, 26, white, 600, 225, "right");
    });
    line(60, foot, 1020, foot, "#415271");
    text(
      "按期望伤害试算，总伤包含溢出。部分机制为估算，请以实际战斗为准。",
      60,
      foot + 40,
      22,
      dim,
    );
    text(
      "导入这张 PNG 原图可恢复配置，分享时请保留原图。",
      60,
      foot + 81,
      22,
      dim,
    );
    text("wjl-99.github.io/hsr-calculator/", 60, foot + 125, 24, gold, 600);
    star(993, foot + 111, 21, gold);
    star(1016, foot + 94, 8, white);
    return canvas;
  }

  async function image(config, result) {
    const extra = configChunk(config);
    const canvas = poster(config, result);
    const png = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!png || png.size + extra.length > maxImage)
      throw Error("生成 PNG 战报失败，请尝试导出 JSON。");
    // Canvas emits a standard PNG ending with a 12-byte IEND chunk.
    const blob = new Blob([png.slice(0, -12), extra, png.slice(-12)], {
      type: "image/png",
    });
    save(
      blob,
      "星轨演算室-战报" + (config.f.stage ? "-" + config.f.stage : "") + ".png",
    );
  }
  return Object.freeze({ image, read, csv });
})();
