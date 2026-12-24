// 由《水滸傳》專案內的 PixelFX（MIT）產生特效圖。
// 正式遊戲：node tools/bake_pixelfx.mjs game（12 格、有損壓縮，輸出 public/art/pixelfx/）；試玩頁：不加參數（16 格、無損）
import {mkdirSync,writeFileSync,copyFileSync,statSync} from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
const WH=process.env.WATERHERO||'D:/waterhero',SRC=WH+'/work/pixelfx/',GAME=process.argv[2]==='game',root=join(dirname(fileURLToPath(import.meta.url)),'..'),here=join(root,GAME?'public/art/pixelfx':'pixelfx-preview'),fxDir=GAME?here:join(here,'fx')
mkdirSync(fxDir,{recursive:true})
const {loadEffect,renderFrames}=await import(pathToFileURL(SRC+'tools/lib/fxlib.mjs').href)
const sharp=createRequire(WH+'/package.json')('sharp')
const pal={gold:'3e160c 9e400c e78b13 ffd646 fff6a8 ffffff',jade:'0a3835 068860 17d297 6effc5 d9fff1 ffffff',violet:'361557 7623bd b663ff ef9fff ffe5ff ffffff',red:'461127 98233d ec3722 ff8224 ffdb7b ffffff'}
// 特效[@配色]:只取前幾秒（截掉過長的煙霧尾段）
const list=('impacts/ground-slam:1.1 impacts/crit-hit melee/claw-swipe@jade explosions/dirt-explosion:1.2 nature/earth-spike:2.2 water/wave-crash:2 fire/flame-pillar:2 shadow/grasping-hands:2.2 explosions/big-explosion:1.5 nature/tornado@gold:1.5 holy/smite:1.4 holy/heal-aoe holy/divine-shield:1.5'+(GAME?' melee/double-slash@gold nature/leaf-storm:1.4 water/splash:1.3 explosions/small-explosion:1 holy/sunburst:1.2 shadow/hex-sigil:1.5':'')).split(' ')
const N=GAME?12:16,meta={}
for(const entry of list){
  const [e,sec]=entry.split(':'),[id,tone]=e.split('@'),fx=await loadEffect(id),options={}
  if(tone&&fx.meta.options.palette){const c=pal[tone].split(' ');options.palette=fx.meta.options.palette.map((_,i,a)=>'#'+c[Math.round(i*5/Math.max(1,a.length-1))])}
  const r=renderFrames(fx,{bg:'none',actor:false,seed:17,options})
  let l=r.w,t=r.h,R=0,B=0;const cnt=r.frames.map(({clear:a})=>{let n=0;for(let p=3;p<a.length;p+=4)if(a[p]>10){const x=(p>>2)%r.w,y=(p>>2)/r.w|0;l=Math.min(l,x);R=Math.max(R,x);t=Math.min(t,y);B=Math.max(B,y);n++}return n})
  const th=Math.max(...cnt)*.03,s=cnt.findIndex(n=>n>th),last=cnt.findLastIndex(n=>n>th),z=sec?Math.min(last,s+Math.round(sec*r.fps)):last,w=R-l+3,h=B-t+3,W=w*N,out=Buffer.alloc(W*h*4)
  for(let i=0;i<N;i++){const a=r.frames[Math.round(s+(z-s)*i/(N-1))].clear;for(let y=0;y<h-2;y++)for(let x=0;x<w-2;x++){const k=((y+t)*r.w+x+l)*4;const o=((y+1)*W+i*w+x+1)*4;out.set(a.subarray(k,k+4),o);out[o+3]*=Math.min(1,(Math.min(x,w-3-x,y)+1)/7)}}
  const name=e.replace(/[/@]/g,'_'),f=join(fxDir,name+'.webp')
  await sharp(out,{raw:{width:W,height:h,channels:4}}).webp(GAME?{quality:80,alphaQuality:80,effort:6}:{lossless:true,effort:5}).toFile(f)
  meta[name]={w,h,g:+((fx.meta.origin[1]-t+1)/h).toFixed(3), /* 地面線 */ ms:Math.round((z-s)/r.fps*1000)};console.log(name,w+'x'+h,meta[name].ms+'ms',(statSync(f).size/1024).toFixed(0)+'KB')
}
if(GAME)console.log(JSON.stringify(meta))
else writeFileSync(join(here,'fx-meta.js'),'window.PFX='+JSON.stringify(meta)+'\n')
for(const f of ['LICENSE','NOTICE.md'])copyFileSync(SRC+f,join(here,f))
