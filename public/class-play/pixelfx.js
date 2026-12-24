/* 共同討伐的像素特效（2026-12-24，PixelFX，MIT 授權，圖與授權檔在 ../art/pixelfx/）。
   ART／HIT／ELEM 與 src/game.js 的 PIXEL_ART／PIXEL_HIT／PIXEL_ELEM 相同，tools/pixelfx_modes_test.cjs 會核對。 */
const ART={"impacts_ground-slam":[244/181,.768,1100],"impacts_crit-hit":[178/116,0,400],"melee_claw-swipe_jade":[62/56,0,450],"explosions_dirt-explosion":[238/216,.861,1100],"nature_earth-spike":[234/142,.887,1200],"water_wave-crash":[215/78,.808,1200],"fire_flame-pillar":[171/243,.905,1200],"shadow_grasping-hands":[114/86,.826,1200],"explosions_big-explosion":[327/257,.891,1200],"nature_tornado_gold":[157/160,.931,1200],"holy_smite":[182/177,.836,1200],"holy_heal-aoe":[226/104,.712,1200],"holy_divine-shield":[71/73,0,1200],"melee_double-slash_gold":[116/84,0,450],"nature_leaf-storm":[99/92,0.924,1000],"water_splash":[123/100,0.79,1000],"explosions_small-explosion":[188/207,0.787,1000],"holy_sunburst":[106/104,0,1100],"shadow_hex-sigil":[152/124,0,1200]};
const HIT={wk:[["impacts_ground-slam",1.8,"foot"],["impacts_crit-hit",1.4,"mid"]],bj:[["melee_claw-swipe_jade",1.2,"mid"],["explosions_dirt-explosion",1.9,"foot"]],ss:[["nature_earth-spike",1.9,"foot"]],bl:[["water_wave-crash",1.07,"foot"]],
  honghai:[["fire_flame-pillar",2.2,"foot"]],baigu:[["shadow_grasping-hands",1.4,"foot"]],niumo:[["explosions_big-explosion",2.3,"foot"]],huangfeng:[["nature_tornado_gold",1.9,"foot"]]};
const ELEM={金:{n:[["melee_double-slash_gold",1.2,"mid"]],s:[["melee_double-slash_gold",1.9,"mid"],["impacts_crit-hit",1.5,"mid"]]},
  木:{n:[["nature_leaf-storm",1.2,"foot"]],s:[["nature_leaf-storm",2,"foot"]]},
  水:{n:[["water_splash",1.2,"foot"]],s:[["water_splash",1.6,"foot"],["water_wave-crash",1.3,"foot"]]},
  火:{n:[["explosions_small-explosion",1.5,"foot"]],s:[["fire_flame-pillar",2.2,"foot"]]},
  土:{n:[["explosions_dirt-explosion",1.4,"foot"]],s:[["nature_earth-spike",1.9,"foot"],["explosions_dirt-explosion",1.7,"foot"]]}};
const BOSS_E={xiong:'土',huangfeng:'木',honghai:'火',niumo:'火',baigu:'金',yinjiao:'火',liuer:'金',huangmei:'金',dapeng:'金',jiuling:'火'};
export const SKILL={break:[['impacts_crit-hit',1.6,'mid']],interrupt:[['holy_smite',2,'foot']],shield:[['water_wave-crash',1.3,'foot']],protect:[['holy_divine-shield',1.24,'mid']],heal:[['holy_heal-aoe',.9,'mid']],boost:[['holy_sunburst',1.4,'mid']]};
export const roleRows=role=>HIT[role]||[];
export const bossRows=(boss,big)=>HIT[boss]||ELEM[BOSS_E[boss]]?.[big?'s':'n']||[];
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const imgs=new Map(),live=new Set();
export function pixelLoad(rows){
  if(calm())return;
  for(const [k] of rows)if(!imgs.has(k)||imgs.get(k).complete&&!imgs.get(k).naturalWidth){const i=new Image();i.src='../art/pixelfx/'+k+'.webp';imgs.set(k,i);}
}
/* 圖在畫面上真正的範圍（object-fit:contain、貼底） */
export function spriteBox(img,host){
  const r=img.getBoundingClientRect(),h=host.getBoundingClientRect(),n=img.naturalHeight/img.naturalWidth||1,height=Math.min(r.height,r.width*n);
  return {x:r.left-h.left-host.clientLeft+r.width/2,foot:r.bottom-h.top-host.clientTop,h:height};
}
/* 全班同時答對時，投影最多同時播 max 個，同一種不重疊，避免卡頓 */
export async function pixelPlay(rows,host,box,{scale=1,right=false,max=4,group='main',cap=Infinity}={}){
  if(calm())return;
  await Promise.all(rows.map(async([k,size,at])=>{
    const i=imgs.get(k),id=group+k;
    if(!i?.complete||!i.naturalWidth||live.has(id)||live.size>=max)return;
    const [ratio,ground,ms]=ART[k],h=Math.min(cap,box.h*size*scale),w=h*ratio,d=document.createElement('i');
    d.className='pixfx';d.dataset.k=k;d.setAttribute('aria-hidden','true');
    const top=at==='foot'?box.foot-box.h*.03-h*ground:box.foot-box.h/2-h/2,flip=!right&&/wave|claw/.test(k);
    d.style.cssText=`left:${box.x-w/2}px;top:${top}px;width:${w}px;height:${h}px;background-image:url(../art/pixelfx/${k}.webp)${flip?';transform:scaleX(-1)':''}`;
    live.add(id);host.append(d);
    try{for(let f=0;f<12;f++){d.style.backgroundPosition=f/11*100+'% 0';await new Promise(r=>setTimeout(r,ms/12));}}finally{d.remove();live.delete(id);}
  }));
}
