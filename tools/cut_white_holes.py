# 挖掉出招圖弧線內側沒去背的白底（2026-12-17）。
# 用法：python tools/cut_white_holes.py <輸出資料夾> [--mark] [px- wind- …]   （--mark：把要挖掉的區域塗成洋紅色，先用眼睛確認）
# 一律從 git 提交 2945cc7 讀未處理的原圖（處理過的圖白塊序號會變），所以可以重跑。
# SEL：圖名 → 要挖掉的白塊（依面積由大到小的序號）。角色身上的白色（牙齒、毛髮、衣服）不要選。
import io, subprocess, sys, pathlib, numpy as np
from PIL import Image
from scipy import ndimage as N
SEL = {'wukong':[0], 'bajie':[0,1], 'shaseng':[0,1,2], 'bailongma':[], 'liuer':[0], 'niumo':[0], 'baigu':[0,1,2,3], 'huangfeng':[0,1,2,3],
 'bai':[0,1,3], 'bailu':[0,1,2], 'baimian':[0,2], 'baixiang':[0], 'baiyan':[0,1,2], 'banlan':[0,1], 'baobing':[0], 'baozi':[0],
 'benbo':[0,1], 'bichen':[0,1,2,3,4], 'bishu':[0], 'boyue':[0], 'dapeng':[0,5], 'dujiao':[0,2,3,5], 'fox':[0,1], 'gui':[0,1],
 'guipo':[0,1], 'hu':[0,1], 'huangmei':[0,1,2], 'huangpao':[0,1], 'huangshi':[0], 'hukui':[0,1,2], 'huli':[0], 'huoyun':[0],
 'jialuohan':[0,1,2], 'jiaobing':[0,1,2], 'jiasha':[0], 'jinjiao':[0,1,2], 'jiruhuo':[0], 'jiuling':[0,2], 'jiutou':[0,2],
 'kulou':[0], 'laoshu':[0,1,3], 'linggan':[0], 'lingxu':[0,2], 'luli':[0,2], 'mao':[0,1], 'niutou':[0,1], 'qingshi':[0],
 's-bai':[0,1,2,4], 's-baigu':[0], 's-bailu':[0,1,2], 's-baixiang':[0], 's-baiyan':[0,1,2], 's-baozi':[0], 's-dapeng':[0,1,2],
 's-dujiao':[0,2,3,4], 's-heixiong':[0,1], 's-hu':[0,1], 's-huangfeng':[0,1,2,3], 's-huangmei':[0,1,2], 's-huangpao':[0,1],
 's-huli':[0,1], 's-jiuling':[0,1], 's-jiutou':[0,1,2], 's-laoshu':[0,1,2], 's-linggan':[0], 's-liuer':[0,1], 's-liuzei':[0,1],
 's-niumo':[0], 's-qingshi':[0,1], 's-saitaisui':[0], 's-te':[0,1,2], 's-tuolong':[0,1,2], 's-xiezi':[0,1,2,3], 's-xiniu':[0,3],
 's-xiong':[0], 's-yin':[0,1], 's-yinjiao':[0,1], 's-yutu':[2,4], 'saitaisui':[0], 'shimo':[0,1,2], 'shiwei':[0,1,2],
 'shujiang':[0,1], 'te':[0,1,2], 'tieshan':[0,3,4], 'tuolong':[0,1], 'tuying':[0], 'wolf':[0], 'xidun':[0], 'xieji':[0,1],
 'xiezi':[0,1,2,3], 'xiniu':[0,2,3], 'xiong':[0], 'xunjiang':[0,1], 'yin':[0], 'yinjiao':[0,1], 'youlai':[0], 'yutu':[2,3],
 'zhizhu':[0,1,3,7], 'zhuyi':[0,1]}
# 站立（px）、蓄力（wind）、異色站立（shiny）：光環、法寶圈、手臂與身體之間的白塊
EXTRA = {
 'px-bai':[0,1,4], 'px-bailu':[0,1], 'px-baiyan':[0], 'px-bichen':[0], 'px-bishu':[0], 'px-dapeng':[0], 'px-dujiao':[0,1],
 'px-hu':[0], 'px-huangmei':[0,1], 'px-jialuohan':[0,1], 'px-jiuling':[0], 'px-kulou':[0], 'px-laoshu':[0], 'px-saitaisui':[0],
 'px-shaseng':[0,1], 'px-shimo':[0,1,2,3], 'px-xiaozuan':[0], 'px-xiniu':[0], 'px-zhizhu':[0,1], 'px-zhuyi':[0],
 'wind-bai':[0,1,2], 'wind-baimian':[0], 'wind-baiyan':[0], 'wind-banlan':[0], 'wind-baozi':[0], 'wind-bichen':[0,1],
 'wind-bishu':[0], 'wind-dapeng':[0], 'wind-dujiao':[0,1], 'wind-honghai':[0], 'wind-hu':[0,1], 'wind-huangmei':[0,1],
 'wind-jialuohan':[0,1], 'wind-jinjiao':[0], 'wind-jiutou':[0], 'wind-laoshu':[0], 'wind-liuzei':[0], 'wind-luli':[0,1,2],
 'wind-s-bai':[0,1,2], 'wind-s-baigu':[0], 'wind-s-baiyan':[0], 'wind-s-baozi':[0], 'wind-s-dapeng':[0,1], 'wind-s-dujiao':[0,1],
 'wind-s-heixiong':[0], 'wind-s-honghai':[0], 'wind-s-hu':[0,1], 'wind-s-huangmei':[0,1], 'wind-s-jiutou':[0],
 'wind-s-laoshu':[0], 'wind-s-liuzei':[0], 'wind-s-xiniu':[1], 'wind-s-yinjiao':[0], 'wind-s-yutu':[1], 'wind-saitaisui':[0,1],
 'wind-shujiang':[0], 'wind-tieshan':[0], 'wind-xiniu':[0], 'wind-yangli':[0], 'wind-yinjiao':[0], 'wind-yutu':[0],
 'shiny-bai':[0,1,2], 'shiny-bailu':[1,2], 'shiny-baiyan':[0,1], 'shiny-dapeng':[0], 'shiny-dujiao':[0,2], 'shiny-hu':[0],
 'shiny-huangmei':[0,1], 'shiny-huangpao':[2], 'shiny-jiuling':[0], 'shiny-laoshu':[0], 'shiny-xiniu':[3],
}
SEL = {**{'atk-'+n:p for n,p in SEL.items()}, **EXTRA}
ART = pathlib.Path(__file__).resolve().parent.parent/'public'/'art'
def orig(n):
    return np.array(Image.open(io.BytesIO(subprocess.check_output(['git','show',f'2945cc7:public/art/{n}.webp'],cwd=ART))).convert('RGBA'))
def blobs(a, least=150):
    m=(a[...,:3].min(2)>=246)&(a[...,3]>200); l,n=N.label(m)
    s=N.sum(m,l,range(1,n+1)) if n else []
    return [(int(s[i]),l==i+1) for i in np.argsort(s)[::-1] if s[i]>=least]
def cut(a, pick):
    b=blobs(a); hole=np.zeros(a.shape[:2],bool)
    for i in pick:
        if i<len(b): hole|=b[i][1]
    ring=N.binary_dilation(hole,iterations=3)&~hole
    o=a.astype(float); rgb=o[...,:3]
    # 邊緣是顏色混白底：把白色換算成透明度，避免留下白邊
    al=np.clip(1-rgb.min(2)/255,.02,1); un=np.clip((rgb-255*(1-al[...,None]))/al[...,None],0,255)
    o[ring,:3]=un[ring]; o[ring,3]=o[ring,3]*al[ring]; o[hole]=0
    return o.round().astype('uint8'),hole
if __name__=='__main__':
    out=pathlib.Path(sys.argv[1]); out.mkdir(parents=True,exist_ok=True)
    only=[x for x in sys.argv[2:] if x!='--mark']   # 可再加開頭文字只跑一部分，例如 px- wind-
    for n,p in SEL.items():
        if only and not n.startswith(tuple(only)): continue
        a=orig(n)
        if '--mark' in sys.argv:
            for i,(s,m) in enumerate(blobs(a)):
                y,x=map(int,N.center_of_mass(m)); print(n,i,s,(x,y),'挖' if i in p else '')
            r,h=cut(a,p); a[h]=[255,0,255,255]; Image.fromarray(a).save(out/f'{n}.png')
        elif p: Image.fromarray(cut(a,p)[0]).save(out/f'{n}.webp',quality=95,alpha_quality=100,method=6)
