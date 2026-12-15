from concurrent.futures import ThreadPoolExecutor
import subprocess,json,pathlib
def fetch(key):
 p=pathlib.Path(key+'.tmp')
 subprocess.run(['curl.exe','-fsSL','--retry','2','--max-time','25','https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/cn/'+key+'.json','-o',str(p)])
 if p.exists():
  d=json.loads(p.read_bytes());print(key,len(d),str(next(iter(d.values())))[:350],flush=True)
with ThreadPoolExecutor(10) as pool:list(pool.map(fetch,'characters character_promotions character_skills character_ranks light_cones light_cone_promotions light_cone_ranks relic_sets'.split()))

