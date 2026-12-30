# 洋紅底去背：python cut.py 名稱…（px-名稱.png、atk-名稱.png → webp，高 460）
import sys,os,numpy as np
from PIL import Image,ImageFilter
os.chdir(os.path.dirname(os.path.abspath(__file__)))
for k in sys.argv[1:]:
    for n in ('px','atk'):
        a=np.array(Image.open(f'{n}-{k}.png').convert('RGB')).astype(int);r,g,b=a[...,0],a[...,1],a[...,2];m=np.minimum(r,b)-g
        al=np.clip((200-m)/110,0,1);al[m<60]=1;sp=(m>25)&(abs(r-b)<70);lim=g+25
        o=Image.fromarray(np.dstack([np.where(sp,np.minimum(r,lim),r),g,np.where(sp,np.minimum(b,lim),b),al*255]).astype('uint8'),'RGBA')
        o=o.crop(Image.fromarray(((al>.5)*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).getbbox())
        o.resize((round(o.width*460/o.height),460),Image.LANCZOS).save(f'{n}-{k}.webp',quality=90);print(n,k,o.size)
