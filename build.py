import json,re,pathlib
def read(key):return json.loads(pathlib.Path(key+'.tmp').read_bytes())
def stat(key,i,k):
 v=read_cache[key][i]['values'][-1][k]
 return round(v['base']+79*v['step'],3)
read_cache={k:read(k+'_promotions') for k in ['character','light_cone']}
c=read('characters'); s=read('character_skills'); e=read('character_ranks'); l=read('light_cones'); r=read('light_cone_ranks')
def pick(x,keys):return {k:x[k] for k in keys.split()}
out={}
for i,x in c.items():
 y=out[i]=pick(x,'name element path rarity max_sp')
 y.update({k:stat('character',i,k) for k in ['atk','spd']})
 y['ranks']=[e[j]['desc'] for j in x['ranks'] if j in e]
 y['skills']=[pick(s[j],'name desc params') for j in x['skills'] if j in s]
cones={i:dict(pick(x,'name rarity path'),atk=stat('light_cone',i,'atk'),**pick(r[i],'desc params properties')) for i,x in l.items()}
pathlib.Path('data.js').write_text('const DB='+json.dumps(dict(c=out,l=cones,r=read('relic_sets')),ensure_ascii=False,separators=(',',':')),encoding='utf8')
