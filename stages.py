"""Regenerate the selected Starward season from a local TurnBasedGameData ExcelOutput directory."""
from pathlib import Path
import json,sys

def read(key):
    path=Path(sys.argv[1])/(key+'.json') if len(sys.argv)>1 else Path('d'+key+'.tmp')
    return json.loads(path.read_bytes())

def find(key,**matches):
    return next(x for x in read(key) if all(x[k]==v for k,v in matches.items()))

names={4033010:'黑潮蚀魔',4033030:'黑日狮鹫',4034010:'盗火行者',
       5023020:'吞神子嗣',5013060:'破晓战队·曙光',5014030:'无量塔绘世',
       5013040:'破晓战队·苍翼',5013010:'摇滚狂徒',5014010:'火花大会',
       3024030:'示死祸源：深魇蝗灾',4013010:'天谴先锋',4014020:'颁赐者，千军首，天谴之矛',
       5023010:'乐变化天人',3003050:'「醉于盛会的此刻」',5014020:'合金机铠·帕姆王'}

def enemy(mid,stage):
    m=find('MonsterConfig',MonsterID=mid)
    t=find('MonsterTemplateConfig',MonsterTemplateID=m['MonsterTemplateID'])
    level=find('HardLevelGroup',HardLevelGroup=stage['HardLevelGroup'],Level=stage['Level'])
    elite=find('EliteGroup',EliteGroup=stage['EliteGroup'])
    def stat(k):
        return t[k+'Base']['Value']*m[k+'ModifyRatio']['Value']*level[k+'Ratio']['Value']*elite[k+'Ratio']['Value']
    return dict(mid=mid,name=names[mid],level=stage['Level'],hp=round(stat('HP')),speed=round(stat('Speed'),3),
                toughness=stat('Stance')/3 if 'StanceBase' in t else 0,weak=m['StanceWeakList'],
                resist={r['DamageType']:r['Value']['Value'] for r in m['DamageTypeResistance']})

nodes=[]
for stage in [find('StageConfig',StageID=base+i) for base in (30123121,30127121) for i in range(3)]:
    waves=[[enemy(mid,stage) for mid in wave.values()] for wave in stage['MonsterList']]
    nodes.append(dict(id=stage['StageID'],waves=waves))
Path('stages.js').write_text('const STAGES = '+json.dumps(nodes,ensure_ascii=False,indent=2),encoding='utf8')
