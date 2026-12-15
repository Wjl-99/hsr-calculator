// Team and eidolon/cone ranks follow the public video description.
// Speeds, panels, techniques and rotations are trial inputs, not measured values.
const references = [
  {
    time: 0,
    label: "00:00",
    limit: "死龙按固定吐息序列估算。未还原忆灵独立行动、分身吸收与耗血循环。",
    units: [
      [1407, 2, 23040, 1, 101, "E", 9500],
      [1413, 1, 23049, 1, 135, "E", 7600],
      [1409, 2, 23042, 1, 185, "EAA", 6000],
      [1415, 0, 23052, 1, 170, "EA", 7200],
    ],
  },
  {
    time: 200,
    label: "03:20",
    limit: "未还原怨火灼身、召唤物和龙灵。花火按强化版的部分技能与星魂计算。",
    units: [
      [1015, 0, 23046, 1, 105, "E"],
      [1306, 6, 23034, 1, 162, "E"],
      [1403, 1, 21018, 5, 145, "EAA", 8500],
      [1414, 0, 23002, 1, 150, "AAE"],
    ],
  },
  {
    time: 416,
    label: "06:56",
    limit:
      "弹射伤害均分，火花按一次互动估算。未还原盲盒随机效果和火花大会副战场。",
    units: [
      [1506, 1, 23057, 1, 135, "E"],
      [1501, 0, 23053, 1, 140, "E"],
      [1502, 0, 23054, 1, 160, "EAA"],
      [1217, 1, 21021, 5, 155, "EAA"],
    ],
  },
  {
    limit: "弹射均分，火花每动按一次互动。盲盒仅计必触发。未计虫群召唤和自爆。",
    units: [
      [1506, 1, 23057, 1, 143, "E"],
      [1501, 0, 23053, 1, 145, "E"],
      [1502, 0, 23054, 1, 160, "EAA"],
      [1511, 0, 23065, 1, 143, "E"],
    ],
  },
  {
    limit: "未计召唤与首领特殊机制。首领无韧性条，按未击破估算。",
    units: null,
  },
  {
    limit: "未计帕姆王召唤、污染和转阶段特殊机制。忆灵按固定序列估算。",
    units: null,
  },
];
references[4].units = references[1].units;
references[5].units = references[0].units;
function reference(i) {
  const team = references[i].units.map(
    ([id, eid, cone, rank, speed, seq, hp]) => {
      let m = {
        ...member(String(id)),
        eid,
        cone: String(cone),
        rank,
        speed,
        seq,
        hp: hp || 4500,
        atk: 125,
        cr: 75,
        cd: 180,
      };
      if (id === 1407) Object.assign(m, { cap: 34000, energy: 0, gainU: 0 });
      if ([1415, 1506].includes(id)) Object.assign(m, { energy: 0, gainU: 0 });

      return m;
    },
  );
  return {
    team,
    f: {
      ...fieldDefaults,
      stage: i + 1,
      name: "训练靶",
      level: 95,
      hp: 180000,
      speed: 140,
      res: 0,
      shred: 0,
      vul: 0,
      quantum: 1,
      broken: 0,
      sp: 3,
      phases: i === 3 ? 1 : 2,
      tech: 1,
      limit: 1250,
      target: i === 2 ? 1 : 0,
    },
  };
}
const fieldDefaults = {
  stage: 0,
  tech: 0,
  ownership: 0,
  emanator: 0,
  box: 0,
  gift: 0,
  opening: null,
  afterMoment: null,
  dr1: 0,
  dr2: 0,
  hitEnergy: 0,
  target: 0,
  phases: 2,
};
