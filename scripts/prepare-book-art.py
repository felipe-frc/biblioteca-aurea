"""Deterministic surface rectification of owner-supplied artwork; originals stay untouched.
No generative repainting. Baked broad lighting is flattened separately from relief.
Usage: python scripts/prepare-book-art.py --source <approved-art-directory>
"""
from pathlib import Path
import argparse, hashlib, json, shutil
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageOps

parser=argparse.ArgumentParser();parser.add_argument('--source',type=Path,required=True);parser.add_argument('--only',nargs='*');args=parser.parse_args()
out=Path('Biblioteca.Web/wwwroot/assets/home/institutional/ophelia');out.mkdir(parents=True,exist_ok=True)
W,H=1024,1479
roles={
 'Apresentação da Biblioteca Áurea em Detalhes-2.png':'binding construction, hinges, joints and headbands',
 'Biblioteca Áurea_ Jardim de Lírios-1.png':'front surface and localized water/plant/letter masks',
 'Capa Bordada de Lagoa de Lótus-3.png':'back surface and continuous foil edge',
 'Capa Botânica da Biblioteca Áurea.png':'supplemental construction and botanical relief reference',
 'Close-up do livro de páginas onduladas.png':'laminated fore-edge geometry, fine nonuniform paper layers',
 'Livro Aberto com Moldura Ornamental Vintage-2.png':'printed-page ornamental frame',
 'Livro Aberto com Ornamentos Clássicos-1.png':'inside board and endpaper ornament',
 'Livro Antigo Aberto com Páginas em Branco-1.png':'gutter, opened-page belly and clean paper structure',
 'lombada.png':'rounded spine surface, foil curve and medallion',
 'background-hero.png':'unaltered shared Hero and Sobre background'}
manifest={'design':'ophelia','sources':[], 'surfaces':{},'limitations':['Single rendered views cannot uniquely recover intrinsic albedo or measured relief; low-frequency shading is flattened and relief is inferred locally.']}
if (out/'artwork.json').exists():manifest['surfaces']=json.loads((out/'artwork.json').read_text(encoding='utf-8'))['surfaces']
for name,role in roles.items():
 src=args.source/name
 manifest['sources'].append({'name':name,'role':role,'sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'size':list(Image.open(src).size)})
shutil.copyfile(args.source/'background-hero.png',out/'background-hero.png')

def blur(a,r):return np.asarray(Image.fromarray(np.uint8(np.clip(a,0,255))).filter(ImageFilter.GaussianBlur(r)),dtype=float)
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def save(a,name):Image.fromarray(np.uint8(np.clip(a,0,255))).save(out/name,optimize=True)
def fit_surface(image,box,size):
 # Preserve the isolated surface aspect. Clamp border texels to fill the physical UV rectangle.
 crop=image.crop(box).convert('RGB');tw,th=size;scale=min(tw/crop.width,th/crop.height)
 cw,ch=round(crop.width*scale),round(crop.height*scale);res=np.asarray(crop.resize((cw,ch),Image.Resampling.LANCZOS))
 left=(tw-cw)//2;top=(th-ch)//2
 padded=np.pad(res,((top,th-ch-top),(left,tw-cw-left),(0,0)),mode='edge')
 # Plain binding margins preserve the art's aspect without stretching the last embossed row.
 if top:padded[:top,:,:]=np.median(res[:min(12,ch),:,:],axis=(0,1)).astype(np.uint8)
 if th-ch-top:padded[top+ch:,:,:]=np.median(res[-min(12,ch):,:,:],axis=(0,1)).astype(np.uint8)
 return padded,[left,top,cw,ch]

def prepare(name,filename,box,size,kind):
 rgb,placement=fit_surface(Image.open(args.source/filename),box,size);rgb=rgb.astype(float);hh,ww=rgb.shape[:2]
 y,x=np.mgrid[0:hh,0:ww];u=x/(ww-1);v=y/(hh-1);r,g,b=rgb[:,:,0],rgb[:,:,1],rgb[:,:,2]
 blue=(b>r*1.32)&(g>r*1.12)&(b>g*1.04)&(b<145)
 if kind in ['front','back','spine']:
  values=[]
  for col in range(ww):
   rows=np.where(blue[:,col]&(v[:,col]>.15)&(v[:,col]<.9))[0]
   values.append(rows[-1]/hh if len(rows) else np.nan)
  q=np.array(values);valid=np.isfinite(q)&(u[0]>.015)&(u[0]<.985)
  for _ in range(4):
   poly=np.polynomial.Polynomial.fit(u[0,valid],q[valid],5).convert();valid&=abs(q-poly(u[0]))<.045
  boundary=np.clip(poly(u[0]),.08,.91)
 else:
  boundary=.10+.24*smooth(0,1,u[0])
 ivory=v>boundary[None,:]+.008
 wine=(r>g*1.65)&(r>b*1.28)&(r>48)&(v>.25)
 gold=np.zeros((hh,ww),dtype=np.uint8)
 line=Image.new('L',(ww,hh));d=ImageDraw.Draw(line)
 d.line([(int(i),int(boundary[i]*hh)) for i in range(ww)],fill=255,width=max(3,round(ww*.005)))
 gold=np.asarray(line,dtype=float)/255
 if kind=='spine':
  # The medallion is original artwork, not a newly drawn symbol. The ellipse only selects its material.
  medal=Image.new('L',(ww,hh));ImageDraw.Draw(medal).ellipse((ww*.13,hh*.695,ww*.87,hh*.846),fill=255)
  gold=np.maximum(gold,np.asarray(medal)/255)
  rule=(v>.586)&(v<.604)&(u>.23)&(u<.80);gold=np.maximum(gold,rule.astype(float))
 else:
  # Select the existing short gold rule / back emblem by the actual gold chroma.
  metal_color=(r>g*1.03)&(g>b*1.12)&(r>b*1.25)&(r>112)
  local=((v>.79)&(v<.85)&(u>.28)&(u<.64)) if kind=='front' else ((v>.24)&(v<.31)&(u>.30)&(u<.71))
  gold=np.maximum(gold,(metal_color&local).astype(float))
 lum=rgb.mean(axis=2);low=blur(lum,18);detail=lum-low
 raised=np.clip(detail/20,0,1)*ivory*(1-wine)*(1-gold)
 raised=np.maximum(raised,wine*.85);raised=np.maximum(raised,gold*(.50+np.clip(detail/28,-.30,.46)) if kind=='spine' else gold*.55)
 # Normalize the paper/cloth substrate, retaining original printed content and surface detail.
 albedo=rgb.copy();plain=ivory&(~wine)&(gold<.15)
 neutral=np.array([235.,236.,231.])[None,None,:]+detail[:,:,None]*.20
 albedo[plain]=neutral[plain]
 navy=blue&(lum<62)&(~ivory)
 if navy.any():
  pigment=np.median(rgb[navy],axis=0);albedo[navy]=rgb[navy]*.42+pigment*.58
 # Remove the rendered gold hotspot; height and roughness reproduce it under live lights.
 pure=gold>.7
 albedo[pure]=np.array([190,151,72])+np.clip(detail[pure,None],-45 if kind=='spine' else -12,45 if kind=='spine' else 12)*(.70 if kind=='spine' else .30)
 # Relief is confined to white botanical forms, wine lettering and original foil.
 height=blur(raised*255,.65)/255
 fiber=(np.sin(x*2.03)*np.cos(y*1.79)+np.sin(x*1.31+y*.14))*.018
 dy,dx=np.gradient(height*1.9+fiber);length=np.sqrt(dx*dx+dy*dy+1)
 normal=np.stack((.5-dx/length*.5,.5+dy/length*.5,.5+.5/length),axis=2)*255
 normal[:,:,1]=255-np.floor(normal[:,:,1])
 rough=np.clip(.76+.025*np.sin(x*1.7+y*.4)-gold*.46-wine*.05,.18,.88)
 water=np.zeros_like(lum);plants=np.zeros_like(lum);petals=np.zeros_like(lum)
 if kind!='spine':
  water=(smooth(.23,.34,v)*(1-smooth(.78,.88,v))*smooth(.10,.25,u)*(~ivory))
  # Protect all pigment and keep the surface warp below one texel.
  water*=np.clip((b-r*1.03)/30,0,1)
  plants=(1-smooth(.27,.40,v))*np.clip((g-r*.85)/55,0,1)*(~blue)*(~ivory)
  if kind=='front':
   for cx,cy,rx,ry in [(.57,.462,.15,.075),(.88,.368,.13,.063)]:
    region=((u-cx)/rx)**2+((v-cy)/ry)**2
    plants=np.maximum(plants,(1-smooth(.55,1,region))*np.clip((lum-90)/100,0,1))
   for cx,cy in [(.29,.337),(.23,.388),(.88,.608)]:
    region=((u-cx)/.055)**2+((v-cy)/.035)**2
    petals=np.maximum(petals,(1-smooth(.55,1,region))*np.clip((lum-100)/100,0,1))
  rough-=water*.30
 masks=np.stack((water,plants,petals,np.ones_like(water)),axis=2)*255
 packed=np.stack((np.clip(1-np.abs(detail)/650, .89,1),rough,gold),axis=2)*255
 save(albedo,name+'-albedo.png');save(normal,name+'-normal.png');save(height*255,name+'-height.png');save(packed,name+'-orm.png');
 if kind!='spine':save(masks,name+'-motion.png')
 manifest['surfaces'][name]={'source':filename,'sourceCrop':box,'size':size,'aspectPlacement':placement,'curve':[[round(i/(ww-1),6),round(float(boundary[i]),6)] for i in np.linspace(0,ww-1,65).astype(int)]}

if not args.only or 'front' in args.only:prepare('front','Biblioteca Áurea_ Jardim de Lírios-1.png',(128,21,1073,1421),(W,H),'front')
if not args.only or 'back' in args.only:prepare('back','Capa Bordada de Lagoa de Lótus-3.png',(16,22,1068,1424),(W,H),'back')
if not args.only or 'spine' in args.only:prepare('spine','lombada.png',(319,32,573,1737),(256,H),'spine')

def ornament(name,source,box):
 image=Image.open(args.source/source).convert('RGB').crop(box).resize((W,H),Image.Resampling.LANCZOS)
 rgb=np.asarray(image,dtype=float);lum=rgb.mean(axis=2);low=blur(lum,28);ink=np.clip((low-lum-5)/36,0,.75)
 y,x=np.mgrid[0:H,0:W];edge=(x<W*.10)|(x>W*.90)|(y<H*.09)|(y>H*.91)
 alpha=ink*edge*255
 rgba=np.zeros((H,W,4));rgba[:,:,:3]=[78,88,88];rgba[:,:,3]=alpha
 save(rgba,name+'.png')
if not args.only or 'ornaments' in args.only:
 ornament('endpaper-ornament','Livro Aberto com Ornamentos Clássicos-1.png',(35,30,748,994))
 ornament('page-ornament-left','Livro Aberto com Moldura Ornamental Vintage-2.png',(34,35,749,994))
 ornament('page-ornament-right','Livro Aberto com Moldura Ornamental Vintage-2.png',(786,35,1499,994))
(out/'artwork.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print('Prepared approved surfaces, material maps and unchanged background:',len(list(out.glob('*'))),'files')
