from pathlib import Path
import subprocess,json,re,zipfile,io,tarfile
W=Path(__file__).parent; R=W/'history-validation.git'
def git(*args):return subprocess.check_output(['git','--git-dir='+str(R),*args])
objects=git('rev-list','--objects','--all').decode().splitlines()
entries={line.split(' ',1)[0]:line.split(' ',1)[1] if ' ' in line else '' for line in objects}
proc=subprocess.Popen(['git','--git-dir='+str(R),'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
old=set(); paths={}; archives=[]; scanned=0
for oid,path in entries.items():
    proc.stdin.write((oid+'\n').encode());proc.stdin.flush()
    header=proc.stdout.readline().decode().split()
    if len(header)!=3:raise RuntimeError(header)
    data=proc.stdout.read(int(header[2]));proc.stdout.read(1)
    if header[1]!='blob':continue
    scanned+=1
    asset=bool(re.search(r'(?:assets/home/acervo|artwork-sources/acervo)/[^/]+/97\d{11}/',path))
    metadata=path.startswith(('artwork-sources/acervo/','Biblioteca.Web/wwwroot/assets/home/acervo/','Biblioteca.Web/wwwroot/js/home/','docs/acervo-galeria','docs/resource-sanitation-inventory')) and bool(re.search(rb'(?:/acervo/[^/]+/97\d{11}/|"isbn"\s*:\s*"97\d{11}")',data))
    if asset or metadata:old.add(oid);paths[oid]=path
    if path.lower().endswith(('.zip','.tar','.tgz','.tar.gz')):
        names=[]
        try:
            if path.lower().endswith('.zip'):
                with zipfile.ZipFile(io.BytesIO(data)) as z:names=z.namelist()
            else:
                with tarfile.open(fileobj=io.BytesIO(data)) as t:names=t.getnames()
        except Exception as e:names=['UNREADABLE: '+str(e)]
        contaminated=any(re.search(r'(?:acervo/[^/]+/97\d{11}/)',n) for n in names)
        archives.append({'blob':oid,'path':path,'containsOldPaths':contaminated,'members':len(names)})
        if contaminated:old.add(oid);paths[oid]=path
proc.stdin.close();proc.wait()
(W/'old-blobs.txt').write_text('\n'.join(sorted(old))+'\n')
refs=git('for-each-ref','--format=%(refname) %(objectname)').decode().splitlines()
affected=[]
for line in refs:
    ref,oid=line.split()
    reachable={s.split(' ',1)[0] for s in git('rev-list','--objects',ref).decode().splitlines()}
    found=old&reachable
    affected.append({'ref':ref,'old':oid,'blobs':len(found)})
report={'objects':len(entries),'blobsScanned':scanned,'strippedBlobs':len(old),'paths':paths,'archives':archives,'refs':affected}
(W/'history-inventory.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k not in ('paths','refs')},indent=2));print(json.dumps(affected,indent=2))
