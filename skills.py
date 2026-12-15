from pathlib import Path
import json,sys

def read(k):
    p=Path(sys.argv[1])/(k+'.json') if len(sys.argv)>1 else Path('d'+k+'.tmp')
    return json.loads(p.read_bytes())

skills={s['SkillID']:s for s in read('AvatarSkillConfig') if s['Level']==1}
data={}
for c in read('AvatarConfig'):
    for i,sid in enumerate(c['SkillList'][:4]):
        if sid not in skills:continue
        s=skills[sid]
        data.setdefault(c['AvatarID'],{})['abuf'[i]]={
            'energy':s.get('SPBase',{}).get('Value',0),
            'cost':max(0,s.get('BPNeed',{}).get('Value',0)),
            'recover':s.get('BPAdd',{}).get('Value',0),
            'bar':s.get('StanceDamageDisplay',0),
            'aoe':s.get('SkillEffect')=='AoEAttack'
        }
Path('skills.js').write_text('const SKILLS = '+json.dumps(data,separators=(',',':')),encoding='utf8')
