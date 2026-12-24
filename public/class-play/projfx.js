/* 共同討伐・投影專用的魔王出招演出（2026-12-05 老師選 A＋B）
   A 三段分鏡：蓄力（妖雲壓境＋大字倒數）→ 出招（魔王衝進畫面＋速度線＋朱印招式）→ 命中（白光、畫面裂痕、傷害砸下、全班被打飛）。
   B 音效：瀏覽器即時合成（鼓聲漸快、出招呼嘯、鑼、重低音），只在老師端播放，可開關。
   學生手機照舊用 main.js 的 playHit（短版、無聲）。 */
const ART='../art/';
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
import {bossRows,pixelPlay} from './pixelfx.js?v=20261224pixel';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const img=(src,cls)=>{const e=el('img',cls);e.src=src;e.alt='';return e};

/* ---------- B 音效 ---------- */
const KEY='xiyou81-raid-sfx';
let ctx=null,master=null,unlockAt=-1e9;
let memo=null;/* 瀏覽器不讓存設定時（無痕、內嵌預覽）就只記在這一頁 */
export const sfxOn=()=>{try{return localStorage.getItem(KEY)!=='0'}catch{return memo!==false}};
export const setSfx=on=>{memo=!!on;try{localStorage.setItem(KEY,on?'1':'0')}catch{}if(on)unlock()};
/* 瀏覽器要使用者點過畫面才准出聲：老師按任何按鈕時順便解鎖 */
export function unlock(){
  try{
    if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=new AC();master=ctx.createGain();master.gain.value=.9;
      const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=6;master.connect(comp).connect(ctx.destination)}
    if(ctx.state==='suspended'){ctx.resume();unlockAt=performance.now()}
  }catch{}
}
addEventListener('pointerdown',()=>{if(sfxOn())unlock()},{capture:true});
addEventListener('keydown',()=>{if(sfxOn())unlock()},{capture:true});
/* 剛點過畫面時聲音還在「喚醒中」，先排進去，喚醒後就會響（iPad 第一次點擊才不會沒聲音） */
const ready=()=>sfxOn()&&ctx&&(ctx.state==='running'||performance.now()-unlockAt<1500);
const noiseBuf=()=>{const n=ctx.sampleRate*1.5,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return b};
let nb=null;const noise=()=>{nb??=noiseBuf();const s=ctx.createBufferSource();s.buffer=nb;return s};
/* 大鼓一聲 */
function drum(t,vol=.9){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(48,t+.22);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g).connect(master);o.start(t);o.stop(t+.4);
  const n=noise(),f=ctx.createBiquadFilter(),ng=ctx.createGain();f.type='lowpass';f.frequency.value=900;ng.gain.setValueAtTime(vol*.35,t);ng.gain.exponentialRampToValueAtTime(.001,t+.08);
  n.connect(f).connect(ng).connect(master);n.start(t);n.stop(t+.1);
}
/* 蓄力：鼓聲越來越快 */
export function sfxCharge(sec){
  if(!ready())return;const t0=ctx.currentTime;let t=t0,gap=.42;
  while(t<t0+sec-.05){drum(t,.55+.4*(t-t0)/sec);t+=gap;gap=Math.max(.07,gap*.8)}
}
/* 出招：呼嘯而來 */
export function sfxWhoosh(){
  if(!ready())return;const t=ctx.currentTime,n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  f.type='bandpass';f.Q.value=2.5;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(3200,t+.45);
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.8,t+.3);g.gain.exponentialRampToValueAtTime(.001,t+.55);
  n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+.6);
}
/* 鑼：幾個不成倍數的泛音，餘音長 */
export function sfxGong(big=false){
  if(!ready())return;const t=ctx.currentTime,base=big?92:118;
  [[1,.5],[1.47,.32],[2.09,.24],[2.56,.16],[3.38,.1],[4.2,.06]].forEach(([r,v],i)=>{
    const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(base*r*1.02,t);o.frequency.exponentialRampToValueAtTime(base*r,t+.6);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(v,t+.01+i*.004);g.gain.exponentialRampToValueAtTime(.001,t+(big?4.2:3)-i*.3);
    o.connect(g).connect(master);o.start(t);o.stop(t+4.5)});
  drum(t,.8);
}
/* 命中：重低音轟一聲 */
export function sfxBoom(big=false){if(ready())boomAt(ctx.currentTime,big)}
function boomAt(t,big){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(big?75:90,t);o.frequency.exponentialRampToValueAtTime(28,t+.9);
  g.gain.setValueAtTime(1,t);g.gain.exponentialRampToValueAtTime(.001,t+(big?1.4:1));o.connect(g).connect(master);o.start(t);o.stop(t+1.5);
  const n=noise(),f=ctx.createBiquadFilter(),ng=ctx.createGain();f.type='lowpass';f.frequency.setValueAtTime(2400,t);f.frequency.exponentialRampToValueAtTime(200,t+.7);
  ng.gain.setValueAtTime(.9,t);ng.gain.exponentialRampToValueAtTime(.001,t+.8);n.connect(f).connect(ng).connect(master);n.start(t);n.stop(t+.9);
}

/* C 專屬大招音效：風聲、火燒聲、三座山落地 */
function sfxUlt(kind){
  if(!ready())return;const t=ctx.currentTime;
  if(kind==='wind'){
    const n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.Q.value=1.2;
    f.frequency.setValueAtTime(250,t);f.frequency.exponentialRampToValueAtTime(1400,t+.8);f.frequency.exponentialRampToValueAtTime(500,t+1.6);f.frequency.exponentialRampToValueAtTime(1100,t+2.4);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.9,t+.5);g.gain.setValueAtTime(.7,t+1.4);g.gain.exponentialRampToValueAtTime(.001,t+2.8);
    n.loop=true;n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+2.9);
  }else if(kind==='fire'){
    const n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='lowpass';f.frequency.value=700;n.loop=true;
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.9,t+.4);g.gain.setValueAtTime(.8,t+2.2);g.gain.exponentialRampToValueAtTime(.001,t+3.2);
    n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+3.3);
    for(let i=0;i<26;i++){const c=t+.2+Math.random()*2.6,b=noise(),h=ctx.createBiquadFilter(),cg=ctx.createGain();h.type='highpass';h.frequency.value=2500+Math.random()*2500;
      cg.gain.setValueAtTime(.35+Math.random()*.3,c);cg.gain.exponentialRampToValueAtTime(.001,c+.03+Math.random()*.04);b.connect(h).connect(cg).connect(master);b.start(c,Math.random());b.stop(c+.1)}
  }else if(kind==='quake'){
    boomAt(t,true);boomAt(t+.18,false);
    const n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='lowpass';f.frequency.value=130;n.loop=true;
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(1,t+.3);g.gain.exponentialRampToValueAtTime(.001,t+3);n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+3.1);
  }else if(kind==='bull'){
    for(let k=0;k<18;k++)drum(t+k*.09+(k%3?0:.03),.35+.3*(k%3===0));
    const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();o.type='sawtooth';f.type='lowpass';f.frequency.value=600;
    o.frequency.setValueAtTime(140,t+.2);o.frequency.exponentialRampToValueAtTime(70,t+1);g.gain.setValueAtTime(.001,t+.2);g.gain.exponentialRampToValueAtTime(.5,t+.35);g.gain.exponentialRampToValueAtTime(.001,t+1.1);
    o.connect(f).connect(g).connect(master);o.start(t+.2);o.stop(t+1.2);
  }else if(kind==='ghost'){
    [0,.4].forEach((d,i)=>{const o=ctx.createOscillator(),l=ctx.createOscillator(),lg=ctx.createGain(),g=ctx.createGain();o.type='sine';
      o.frequency.setValueAtTime(760-i*90,t+d);o.frequency.exponentialRampToValueAtTime(260,t+d+2.4);l.frequency.value=6;lg.gain.value=18;l.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(.001,t+d);g.gain.exponentialRampToValueAtTime(.22,t+d+.4);g.gain.exponentialRampToValueAtTime(.001,t+d+2.6);o.connect(g).connect(master);o.start(t+d);l.start(t+d);o.stop(t+d+2.7);l.stop(t+d+2.7)});
    const n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='highpass';f.frequency.value=3000;n.loop=true;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.12,t+.6);g.gain.exponentialRampToValueAtTime(.001,t+2.8);
    n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+2.9);
  }else if(kind==='mirror'){
    [523,659,784,659,523,784].forEach((fq,k)=>[fq,fq*1.01].forEach(x=>{const o=ctx.createOscillator(),g=ctx.createGain(),c=t+k*.18;o.type='square';o.frequency.value=x;
      g.gain.setValueAtTime(.08,c);g.gain.exponentialRampToValueAtTime(.001,c+.16);o.connect(g).connect(master);o.start(c);o.stop(c+.17)}));
  }else if(kind==='sack'){
    const n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.Q.value=3;n.loop=true;
    f.frequency.setValueAtTime(200,t+.3);f.frequency.exponentialRampToValueAtTime(3000,t+1.6);g.gain.setValueAtTime(.001,t+.3);g.gain.exponentialRampToValueAtTime(.8,t+1.4);g.gain.exponentialRampToValueAtTime(.001,t+1.8);
    n.connect(f).connect(g).connect(master);n.start(t+.3);n.stop(t+1.9);drum(t+1.8,.9);drum(t+3.1,.7);
  }else if(kind==='vase'){
    const o=ctx.createOscillator(),l=ctx.createOscillator(),lg=ctx.createGain(),g=ctx.createGain();o.type='sine';o.frequency.value=62;l.frequency.value=5;lg.gain.value=.35;
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.7,t+.5);g.gain.exponentialRampToValueAtTime(.001,t+3.2);
    const tg=ctx.createGain();tg.gain.value=.65;l.connect(lg).connect(tg.gain);o.connect(tg).connect(g).connect(master);o.start(t);l.start(t);o.stop(t+3.3);l.stop(t+3.3);
    setTimeout(()=>sfxGong(true),500);
  }else if(kind==='lion'){
    const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();o.type='sawtooth';f.type='lowpass';f.frequency.value=500;
    o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(65,t+1.2);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.6,t+.15);g.gain.exponentialRampToValueAtTime(.001,t+1.3);
    o.connect(f).connect(g).connect(master);o.start(t);o.stop(t+1.4);
    for(let k=0;k<9;k++)drum(t+.5+k*.12,.45);
  }else if(kind==='mountain'){
    [.25,.5,.75].forEach(d=>boomAt(t+d,true));
    const n=noise(),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='lowpass';f.frequency.value=160;n.loop=true;
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.8,t+.8);g.gain.exponentialRampToValueAtTime(.001,t+3.2);n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+3.3);
  }
}

/* ---------- 配樂（2026-12-05 老師選 boss.mp3：從頭到尾都很緊張）----------
   只在老師端播：討伐中循環播 boss，暫停時停住，打贏接 win、失敗接 lose。出招時自動變小聲，讓鼓聲、鑼聲聽得清楚。 */
const BKEY='xiyou81-raid-bgm',MUSIC='../music/',VOL=.45;
let bgmEl=null,bgmName='',want='',bgmMemo=null,duckTimer=0,fadeTimer=0;
export const bgmOn=()=>{try{return localStorage.getItem(BKEY)!=='0'}catch{return bgmMemo!==false}};
function fadeTo(v,ms=600){
  if(!bgmEl)return;clearInterval(fadeTimer);const from=bgmEl.volume,t0=performance.now();
  fadeTimer=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);if(bgmEl)bgmEl.volume=from+(v-from)*k;if(k>=1)clearInterval(fadeTimer)},40);
}
function startBgm(name){
  if(bgmName!==name||!bgmEl){bgmEl?.pause();bgmEl=new Audio(MUSIC+name+'.mp3');bgmEl.loop=name==='boss';bgmEl.volume=0;bgmName=name}
  bgmEl.play().then(()=>fadeTo(VOL)).catch(()=>{});/* 還沒點過畫面時會被瀏覽器擋下，下次點擊再播 */
}
function stopBgm(){if(bgmEl){bgmEl.pause();bgmEl=null;bgmName=''}}
/* 每次房間狀態更新時呼叫 */
export function raidBgm(status){
  const prev=want;
  const next=status==='active'?'boss':status==='paused'?'pause':status==='won'&&prev&&prev!=='win'&&prev!=='lose'?'win':(status==='lost'||status==='timeout')&&prev&&prev!=='win'&&prev!=='lose'?'lose':['won','lost','timeout'].includes(status)?prev:'';
  if(next===prev)return;
  want=next;
  if(!bgmOn())return;
  if(next==='boss')startBgm('boss');
  else if(next==='pause')bgmEl?.pause();
  else if(next==='win'||next==='lose')startBgm(next);
  else stopBgm();
}
export function setBgm(on){
  bgmMemo=!!on;try{localStorage.setItem(BKEY,on?'1':'0')}catch{}
  if(!on)stopBgm();else if(want==='boss'||want==='win'||want==='lose')startBgm(want);
}
function duckBgm(ms,v=.12){
  if(!bgmEl)return;clearTimeout(duckTimer);fadeTo(v,250);duckTimer=setTimeout(()=>fadeTo(VOL,900),ms);
}
addEventListener('pointerdown',()=>{if(bgmOn()&&want==='boss'&&(!bgmEl||bgmEl.paused))startBgm('boss')},{capture:true});

/* ---------- 全班角色的反應 ----------
   一般：往上彈飛再落回。C 專屬大招：被風吹到左邊、被火燒得跳腳、被大山壓住。只用位移、旋轉與濾色，不縮放原圖。 */
const ULT={huangfeng:'wind',honghai:'fire',yinjiao:'mountain',xiong:'quake',niumo:'bull',baigu:'ghost',liuer:'mirror',huangmei:'sack',dapeng:'vase',jiuling:'lion'};
const FIG_CLS=['knock',...new Set(Object.values(ULT))].map(k=>k==='knock'?k:'ult-'+k);
let fig={cls:null,at:-1e9,span:0};
function figAnim(cls,i,cols){
  const c=i%cols,side=(i%2?1:-1);
  if(cls==='ult-wind')return{d:(cols-1-c)*24,r:-(14+i%4*5),x:-(c*100+40)};
  if(cls==='ult-fire')return{d:((i*7)%cols)*19,r:side*6,x:0};
  if(cls==='ult-mountain')return{d:Math.floor(c*3/cols)*45,r:side*3,x:0};
  const row=Math.floor(i/cols);
  if(cls==='ult-quake')return{d:c*17,r:side*(6+i%3*3),x:0};
  if(cls==='ult-bull')return{d:c*24,r:side*(30+i%4*8),x:0};
  if(cls==='ult-ghost')return{d:((i*5)%cols)*17,r:0,x:0};
  if(cls==='ult-mirror')return{d:(i%3)*36,r:side*12,x:side*12};
  if(cls==='ult-sack')return{d:row*36,r:side*15,x:((cols-1)/2-c)*28};
  if(cls==='ult-vase')return{d:c*14,r:side*20,x:0};
  if(cls==='ult-lion')return{d:c*22,r:side*10,x:0};
  return{d:(i%8)*16,r:side*(8+i%5*3),x:0};
}
function applyFig(f,i,cols,since=0){
  const a=figAnim(fig.cls,i,cols);
  f.style.setProperty('--d',(a.d-since)+'ms');f.style.setProperty('--r',a.r+'deg');f.style.setProperty('--x',a.x+'%');
  f.classList.remove(...FIG_CLS);void f.offsetWidth;f.classList.add(fig.cls);
}
const colsOf=f=>parseInt(f.parentElement?.style.getPropertyValue('--cols'))||8;
/* 陣型重畫時接續角色反應動畫（不然新資料一到，動畫就斷掉） */
export function continueFig(card,i,cols){
  const since=performance.now()-fig.at;
  if(fig.cls&&since>=0&&since<fig.span&&!RM())applyFig(card,i,cols,since);
}

/* ---------- A 第一段：蓄力（攻擊前 3 秒）---------- */
let chargeLayer=null;
/* 每次 tick 呼叫：wait＝離攻擊還有幾毫秒；回傳是否顯示中 */
export function projCharge({boss,bossName,move,big,wait,host=document.body}){
  /* 倒數到 0 之後，等伺服器傳來命中前（約 1 秒）先停在「！」，不要讓畫面突然恢復平靜 */
  const hold=chargeLayer&&wait<0&&wait>-2500;/* 暫停時 wait 剛好是 0，不算 */
  if(!hold&&!(wait>0&&wait<=3200)){chargeLayer?.remove();chargeLayer=null;return false}
  if(!chargeLayer){
    chargeLayer=el('div','pjc'+(big?' big':''));chargeLayer.setAttribute('role','status');
    const foe=img(ART+'raid-front-'+boss+'-raise.webp','foe');/* 2026-12-07 正面高舉武器，正對全班 */
    chargeLayer.append(el('i','tint'),img(ART+'raid-cloud.webp','cloud'),foe,el('b','num'),el('p','say',bossName+(big?'運起「'+move+'」！':'舉起'+move+'！')));
    host.append(chargeLayer);sfxCharge(Math.min(3,wait/1000));duckBgm(4500,.22);
  }
  const n=hold?'！':String(Math.min(3,Math.max(1,Math.ceil(wait/1000)))),num=chargeLayer.querySelector('.num');
  if(num.textContent!==n){num.textContent=n;num.classList.remove('tick');void num.offsetWidth;num.classList.add('tick')}
  return true;
}
export const clearCharge=()=>{chargeLayer?.remove();chargeLayer=null};

/* ---------- A 第二、三段：出招與命中 ---------- */
export function projHit({boss,bossName,move,big,damage,note,face,line,host=document.body,figures=[]}){
  clearCharge();
  const L=el('div','pjh'+(big?' big':''));L.setAttribute('role','alert');L.setAttribute('aria-label',bossName+'使出'+move+'，唐僧護持 −'+damage);
  const seal=el('div','seal'+([...move].length>4?' long':''));seal.append(el('span',null,move));/* 五個字以上排成三字一行 */
  const dmg=el('div','dmg');dmg.append(el('small',null,'唐僧護持'),el('b',null,'−'+damage));if(note)dmg.append(el('em',null,note));
  const ts=el('div','ts');ts.append(img(face),el('q',null,line));
  const ult=big&&ULT[boss];
  /* C 專屬大招的畫面層：放在裂痕底下、傷害數字上面以外 */
  const U=[];
  if(ult==='wind')U.push(img(ART+'raid-ult-wind.webp','uw'),img(ART+'raid-ult-wind.webp','uw b'));
  if(ult==='fire')U.push(img(ART+'raid-ult-fire.webp','uf'));
  if(ult==='mountain')[[16,0,-1],[40,250,1],[64,500,-1]].forEach(([l,d,f])=>{const m=img(ART+'raid-ult-mountain.webp','um');m.style.left=l+'vw';m.style.setProperty('--md',(1150+d)+'ms');m.style.setProperty('--f',f);U.push(m)});
  const put=(src,cls,css,vars)=>{const m=img(ART+src,cls);Object.assign(m.style,css||{});for(const k in vars||{})m.style.setProperty(k,vars[k]);U.push(m);return m};
  if(ult==='quake')put('raid-ult-quake.webp','uq');
  if(ult==='bull')[[2,1150],[22,1400],[42,1650]].forEach(([b,d])=>put('raid-ult-bull.webp','ub',{bottom:b+'vh'},{'--md':d+'ms'}));
  if(ult==='ghost')put('raid-ult-ghost.webp','ug'),put('raid-ult-ghost.webp','ug b');
  if(ult==='mirror')[[2,30],[18,4],[34,36],[50,6],[60,30],[26,18]].forEach(([l,b],k)=>put('px-liuer.webp','ul',{left:'min('+l+'vw,calc(100vw - 76vh))',bottom:b+'vh'},{'--md':(1150+k*170)+'ms','--f':k%2?1:-1,'--dx':(k%2?4:-4)+'vw'}));
  if(ult==='sack')put('raid-ult-sack.webp','us');
  if(ult==='vase')put('raid-ult-vase.webp','uv');
  if(ult==='lion')[10,19,28,37,46,55,64,73,82].forEach((l,k)=>put('raid-ult-lion.webp','un',{left:l+'vw',bottom:(k%2?38:20)+'vh'},{'--md':(1250+k*110)+'ms','--f':k%2?-1:1}));
  if(ult)L.classList.add('ult','ult-'+ult);
  L.append(el('i','tint'),img(ART+'raid-fx-'+boss+'.webp','fx'),img(ART+'raid-speed.webp','speed'),img(ART+'raid-front-'+boss+'-raise.webp','raise'),img(ART+'raid-front-'+boss+'-strike.webp','strike'),...U,seal,el('i','flash'),img(ART+'raid-crack.webp','crack'),el('i','raid-contact'),dmg,ts);
  host.append(L);
  const life=ult?6400:big?5600:4800;
  const contact=RM()?0:Math.round((big?5600:4800)*.24);
  L.style.setProperty('--raid-contact',contact+'ms');
  fig={cls:ult?'ult-'+ult:'knock',at:performance.now()+contact,span:life-contact-600};
  sfxWhoosh();duckBgm(life-400);
  setTimeout(()=>sfxGong(big),RM()?0:550);
  setTimeout(()=>{if(!L.isConnected)return;sfxBoom(big);if(ult)sfxUlt(ult);
    if(!ult)pixelPlay(bossRows(boss,big),L,{x:innerWidth/2,foot:innerHeight*.76,h:innerHeight*.3},{right:true,max:9,group:'boss',cap:innerHeight*.66});/* 專屬大招已有整個畫面的演出，不再疊加 */
    if(!RM()){const m=document.querySelector('main');m?.classList.remove('pjquake');void m?.offsetWidth;m?.classList.add('pjquake');
      const current=document.querySelectorAll('.formation .team .figure');
      (current.length?current:figures).forEach((f,i)=>applyFig(f,i,colsOf(f),Math.max(0,performance.now()-fig.at)))}
  },contact);
  setTimeout(()=>{L.remove();document.querySelectorAll('.figure').forEach(f=>f.classList.remove(...FIG_CLS));document.querySelector('main')?.classList.remove('pjquake')},life);
  return L;
}
