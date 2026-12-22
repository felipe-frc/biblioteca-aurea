from pathlib import Path
import subprocess,json,hashlib,io,os
W=Path(__file__).parent; R=Path(os.environ.get('HISTORY_REPO',str(W/'history-selective.git')))
def git(*a):return subprocess.check_output(['git','--git-dir='+str(R),*a])
old=set((W/'old-blobs.txt').read_text().split())
objects={s.split(' ',1)[0] for s in git('rev-list','--objects','--all').decode().splitlines()}
assert not old&objects,'Old blobs still reachable'
A=Path(r'C:\Users\mfeli\OneDrive\Documentos\Projetos\C#\Sistema Biblioteca\Biblioteca')
d=json.loads((A/'docs/consolidation-integrity.json').read_bytes())
new='refs/heads/validation-integrated'
requests=''.join(new+':'+f+'\n' for f in d['approved'])
out=subprocess.check_output(['git','--git-dir='+str(R),'cat-file','--batch'],input=requests.encode());stream=io.BytesIO(out)
for f,expected in d['approved'].items():
    header=stream.readline().split();assert len(header)==3,header
    data=stream.read(int(header[2]));stream.read(1)
    assert hashlib.sha256(data).hexdigest()==expected,f
rows=(R/'filter-repo/commit-map').read_text().splitlines()[1:]
changed=[line for line in rows if len(set(line.split()))>1]
refmap=(R/'filter-repo/ref-map').read_text()
(W/'history-ref-map.txt').write_text(refmap)
(W/'history-commit-map.txt').write_text((R/'filter-repo/commit-map').read_text())
report={'oldBlobsAbsent':len(old),'approvedFilesPreserved':len(d['approved']),'commitsTotal':len(rows),'commitsRewritten':len(changed),'integratedTip':git('rev-parse',new).decode().strip(),'refMap':refmap}
inventory=json.loads((W/'history-inventory.json').read_bytes())
for ref in inventory['refs']:
    if ref['blobs']==0:assert git('rev-parse',ref['ref']).decode().strip()==ref['old'],ref['ref']
report['unaffectedRefsPreserved']=sum(1 for r in inventory['refs'] if not r['blobs'])
(W/'history-validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='refMap'},indent=2))
