import {projCharge,projHit,continueFig,sfxOn,setSfx,raidBgm,bgmOn,setBgm} from './projfx.js?v=20261224pixel';
import {SKILL,roleRows,bossRows,pixelLoad,pixelPlay,spriteBox} from './pixelfx.js?v=20261224pixel';
const element=id=>document.getElementById(id);
const root=element('content');
const roles={
  wk:['悟空','wukong','下次答對追加 40 傷害'],
  bj:['八戒','bajie','抵擋下一次反擊的一半傷害'],
  ss:['沙悟淨','shaseng','回復最多 8 點護持'],
  bl:['白龍馬','bailongma','額外削減 2 層妖氣盾']
};
const bosses={xiong:'熊山君',huangfeng:'黃風怪',honghai:'紅孩兒',niumo:'牛魔王',baigu:'白骨精',yinjiao:'銀角大王',liuer:'六耳獼猴',huangmei:'黃眉大王',dapeng:'大鵬金翅鵰',jiuling:'九靈元聖'};
const animals={yin:'寅將軍',xiong:'熊山君',te:'特處士',liuzei:'六賊',bai:'白衣秀士',heixiong:'黑熊精',hu:'虎先鋒',huangfeng:'黃風怪',baigu:'白骨精',huangpao:'黃袍怪',yinjiao:'銀角大王',qingshi:'青毛獅子怪',honghai:'紅孩兒',tuolong:'鼉龍',huli:'虎力大仙',linggan:'靈感大王',dujiao:'獨角兕大王',xiezi:'蠍子精',liuer:'六耳獼猴',niumo:'牛魔王',jiutou:'九頭蟲',huangmei:'黃眉大王',saitaisui:'賽太歲',baiyan:'百眼魔君',baixiang:'黃牙白象',dapeng:'大鵬金翅鵰',bailu:'白鹿國丈',laoshu:'地湧夫人',baozi:'南山大王',jiuling:'九靈元聖',xiniu:'辟寒大王',yutu:'玉兔精'};
const tabs={weekCorrect:'本週勤學',weekAccuracy:'本週精準',totalCorrect:'累計勤學',totalAccuracy:'累計精準'};
const pages={hero:'英雄榜',capture:'收服榜',raid:'共同討伐'};
const status={waiting:'等待集結',active:'討伐中',paused:'老師暫停中',won:'討伐成功',lost:'護持耗盡',timeout:'時間到',cancelled:'老師已結束'};
const requested=new URLSearchParams(location.search).get('view');
let view=Object.hasOwn(pages,requested)?requested:'hero',tab='weekCorrect';
let user,cls,room,boards,busy=false,version=0,signature='',socket,connected=false,refreshTimer,refreshing=false,refreshPending=false;
let offset=0,lastEvent=0,nextRequested=false,dismissed=null,pendingRequest=null;
/* 2026-12-04 魔王出招演出：A 妖法臨身（出招畫面）、B 師父被拖走（唐僧護持改成往妖洞的路）、C 答錯被貼定身符。
   一般攻擊用魔王原著兵器，每第 3 次大招用招式（與伺服器 raidBosses 的 skill 相同）。 */
const moves={xiong:['熊掌拍擊','熊掌震地'],huangfeng:['三股鋼叉','三昧神風'],honghai:['火尖槍','三昧真火'],niumo:['混鐵棍','火牛衝陣'],baigu:['白骨陰風','屍魔三變'],
  yinjiao:['七星寶劍','移山壓頂'],liuer:['如意鐵棒','真假難辨'],huangmei:['狼牙棒','人種袋'],dapeng:['方天戟','陰陽二氣瓶'],jiuling:['九頭猛撲','九頭銜人']};
const tangLines=[['悟空救我！','徒弟們，快救為師！','阿彌陀佛……好險！','這妖怪好生厲害！'],['悟空！悟空救我！','為師要被拖進洞了！','徒弟們，快想辦法！']];
const ult={huangfeng:'wind',honghai:'fire',yinjiao:'mountain',xiong:'quake',niumo:'bull',baigu:'ghost',liuer:'mirror',huangmei:'sack',dapeng:'vase',jiuling:'lion'};/* 有專屬大招動畫的魔王（projfx.js 的 ULT） */
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let seenHit=null,lastGuard=null,slapped=0,burning=0,preloaded=null;
const tangFace=g=>'../art/ts-'+(g>70?'happy':g>40?'frown':g>15?'sweat':'cry')+'.webp';
const teacher=()=>user?.role==='teacher';
const studentGuides={
  hero:['勤學榜看有效答對題數，精準榜看答對率。可切換本週與累計。','上週有效作答滿 30 題、答對至少 10 題，可按「領取上週參與獎」領 3 顆妖丹。'],
  capture:['按收服的妖怪種類排名。一般和異色是同一種，同數量並列。','展開「查看我的收服圖鑑」，看還缺哪些妖怪。'],
  raid:['輸入老師公布的房間碼，再選出戰角色。等老師開戰，就能開始答題。','答對可攻擊魔王並累積能量，滿 4 格可用角色技能。魔王蓄力時，全班可以一起累積合擊。','答錯會暫停作答 5 秒，也可能加重魔王下次反擊。注意唐僧的護持與剩餘時間。']
};
const teacherGuides={
  hero:['先選班級，再切換本週或累計。勤學榜看有效答對題數，精準榜看答對率。'],
  capture:['先選班級。收服榜以妖怪種類計算，一般和異色算同一種，同數量並列。'],
  raid:['選班級、魔王與時間，按「開啟討伐房」。把房間碼給學生，等學生加入、選角後開始。','戰鬥中可暫停、繼續或結束（暫停超過 60 分鐘會自動結束），也能切換全螢幕投影。結算會列出全班常錯題。']
};
const guidesSeen=new Set();
function drawClassGuide(){
  const guide=element('class-guide');
  const key='xiyou-class-guide:'+user.id+':'+user.role+':'+view;
  element('class-guide-title').textContent=pages[view]+'操作教學';
  element('class-guide-steps').replaceChildren(...(teacher()?teacherGuides:studentGuides)[view].map(step=>node('li',step)));
  let seen=guidesSeen.has(key);
  try{seen=seen||localStorage.getItem(key)==='1';}catch{}
  guide.open=!seen&&!(view==='raid'&&['active','paused'].includes(room?.status));
  guide.hidden=false;
  if(guide.open){
    guidesSeen.add(key);
    try{localStorage.setItem(key,'1');}catch{}
  }
}
const report=msg=>{element('status').textContent=msg;};
function node(tag,text,css){
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(css)el.className=css;
  return el;
}
function button(text,fn,disabled=false,pressed){
  const b=node('button',text);b.type='button';b.disabled=disabled;b.onclick=fn;
  if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
  return b;
}
function input(name,type,value){
  const i=node('input');i.name=name;i.type=type;i.value=value;
  if(type==='text')i.autocomplete='off';
  return i;
}
function select(name,choices,value){
  const s=node('select');s.name=name;
  for(const [key,label] of Object.entries(choices))s.add(new Option(label,key,false,key===value));
  return s;
}
function form(fields,label,action){
  const f=node('form',undefined,'form');
  for(const [name,field] of fields){const l=node('label',name);l.append(field);f.append(l);}
  const submit=node('button',label,'primary');submit.disabled=busy;f.append(submit);
  f.onsubmit=e=>{e.preventDefault();action(Object.fromEntries(new FormData(f)));};
  return f;
}
async function api(path,body){
  const url=new URL('../api/'+path,location.href);
  if(teacher()&&cls)url.searchParams.set('class',cls);
  const res=await fetch(url,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok)throw new Error(data.error||'暫時無法連線。');
  return data;
}
function table(head,rows){
  const t=node('table'),header=t.createTHead().insertRow();
  for(const value of head)header.append(node('th',value));
  const body=t.createTBody();
  for(const values of rows){
    const row=body.insertRow();
    for(const value of values)row.append(node('td',String(value)));
    if(values.some(v=>String(v).endsWith('（你）')))row.className='me';
  }
  return t;
}
const subtitle=()=>node('h2',cls+' '+pages[view]);
function renderBoard(){
  root.replaceChildren(subtitle());
  if(view==='capture'){
    const label=x=>x.count+'／'+boards.total;
    root.append(node('p','依收服的不同妖怪種類排名，同數並列。'));
    if(boards.top.length)root.append(table(['名次','同學','收服種類'],boards.top.map(x=>[x.rank,x.name+(x.me?'（你）':''),label(x)])));
    else root.append(node('p','這個班還沒有收服紀錄。'));
    if(!teacher()){
      root.append(node('p',boards.mine?'我的名次 · 第 '+boards.mine.rank+' 名 · '+label(boards.mine):'已收服 0／'+boards.total,'mine'));
      const details=node('details'),gallery=node('div',undefined,'gallery');
      details.append(node('summary','查看我的收服圖鑑'),gallery);
      for(const [id,name] of Object.entries(animals)){
        const known=boards.own.includes(id),card=node('div');
        const image=node('img');image.src='../art/px-'+id+'.webp';image.alt='';image.loading='lazy';
        if(!known)image.className='unknown';
        card.append(image,node('span',known?name:'尚未收服'));gallery.append(card);
      }
      root.append(details);
    }
    return;
  }
  const sub=node('div',undefined,'actions');
  for(const [id,label] of Object.entries(tabs))sub.append(button(label,()=>{tab=id;renderBoard();},false,tab===id));
  const current=boards.boards[tab],precision=tab.endsWith('Accuracy'),minimum=tab.startsWith('week')?30:100;
  root.append(sub,node('p',precision?'依答對率排名，至少有效作答 '+minimum+' 題。':'依有效答對題數排名。'));
  if(current.top.length)root.append(table(['名次','同學','答對／作答','答對率'],current.top.map(x=>[x.rank,x.name+(x.me?'（你）':''),x.right+'／'+x.count,Math.round(x.right/x.count*1000)/10+'%'])));
  else root.append(node('p','目前還沒有人達到上榜條件。'));
  if(!teacher()){
    root.append(node('p',current.mine?'我的名次 · 第 '+current.mine.rank+' 名':'目前未上榜','mine'));
    root.append(button('領取上週參與獎',async e=>{
      e.currentTarget.disabled=true;
      try{const r=await api('class/claim',{});report(r.awarded?'已領取 3 顆妖丹。':'上週尚未達標，或獎勵已領取。');}
      catch(error){report(error.message);}finally{const b=[...root.querySelectorAll('button')].find(x=>x.textContent==='領取上週參與獎');if(b)b.disabled=false;}
    }));
  }
  if(boards.lastCorrect.length||boards.lastAccuracy.length){
    const last=node('details');last.append(node('summary','上週榮譽榜'));
    for(const [name,list] of [['勤學',boards.lastCorrect],['精準',boards.lastAccuracy]]){
      last.append(node('h3',name),...list.map(x=>node('p','第 '+x.rank+' 名 · '+x.name)));
    }
    root.append(last);
  }
}
async function load(){
  const token=++version;
  disconnect();
  seenRaidEffect=null;raidEffectLayer?.remove();raidEffectLayer=null;
  report('');
  root.replaceChildren();
  element('class-guide').hidden=true;
  raidBgm('');/* 換班級或換頁面時先停配樂 */
  if(!cls){report('請先選擇班級。');return;}
  if(view==='raid'){
    room=null;signature='';lastEvent=0;nextRequested=false;
    await refresh(token);
    if(token===version)drawClassGuide();
    return;
  }
  try{
    const data=await api('class/'+view);
    if(token!==version)return;
    boards=data;renderBoard();drawClassGuide();
  }catch(error){if(token===version)report(error.message);}
}
function disconnect(){
  if(socket){socket.onclose=null;socket.close();socket=null;}
  connected=false;clearTimeout(refreshTimer);dropReplies();
}
/* 2026-12-16 討伐變順：戰況由伺服器直接推送，作答也走同一條即時連線；連線斷掉或 4 秒沒回音就改走原本的網路請求。
   同一個 requestId 伺服器只算一次，改走另一條路不會重複作答。 */
const replies=new Map();
function dropReplies(){for(const x of [...replies.values()])x.lost();}
function viaSocket(name,payload,requestId){
  return new Promise((resolve,reject)=>{
    const done=fn=>value=>{clearTimeout(timer);replies.delete(requestId);fn(value);};
    const lost=done(()=>reject(Object.assign(new Error('連線中斷'),{retry:true})));
    const ws=socket,timer=setTimeout(()=>{lost();ws.close();},4000);
    replies.set(requestId,{resolve:done(resolve),reject:done(reject),lost});
    ws.send(JSON.stringify({action:name,requestId,input:payload}));
  });
}
const rest=()=>connected?15000:500;
function reconnect(){
  if(socket||!room||!['waiting','active','paused'].includes(room.status))return;
  const url=new URL('../api/class/raid/socket',location.href);
  url.protocol=location.protocol==='https:'?'wss:':'ws:';
  if(teacher())url.searchParams.set('class',cls);
  const ws=new WebSocket(url);
  socket=ws;
  ws.onopen=()=>{if(socket===ws)connected=true;};
  ws.onmessage=event=>{
    if(socket!==ws)return;
    connected=true;
    let data;try{data=JSON.parse(event.data);}catch{schedule(350);return;}
    if(data.type==='reply'){const r=replies.get(data.requestId);if(data.error)r?.reject(new Error(data.error));else r?.resolve(data);return;}
    if(data.type!=='state')return;
    if(busy)pushed=data;else accept(data.room);
    if(socket===ws)schedule(rest());
  };
  ws.onclose=()=>{if(socket===ws){connected=false;socket=null;dropReplies();schedule(1500);}};
}
function schedule(ms){
  clearTimeout(refreshTimer);
  if(view==='raid')refreshTimer=setTimeout(()=>refresh(version),ms);
}
async function refresh(token){
  if(refreshing){refreshPending=true;return;}
  refreshing=true;
  try{
    const data=await api('class/raid/state');
    if(token===version&&!busy)accept(data.room);
  }catch(error){if(token===version)report(error.message);}
  finally{
    refreshing=false;
    if(view==='raid'){
      schedule(refreshPending?100:connected?15000:2000);
      refreshPending=false;
    }
  }
}
async function action(name,data={}){
  if(busy)return;
  const token=version;busy=true;
  try{
    report('');
    const payload={code:room?.code,...data};
    const key=JSON.stringify([cls,name,payload]);
    if(pendingRequest?.key!==key)pendingRequest={key,id:crypto.randomUUID()};
    const requestId=pendingRequest.id;
    let result;
    if(!teacher()&&['role','next','answer','skill'].includes(name)&&connected&&socket?.readyState===1){
      try{result=await viaSocket(name,payload,requestId);}catch(error){if(!error.retry){pendingRequest=null;throw error;}}
    }
    result??=await api('class/raid/'+name,{...payload,requestId});
    pendingRequest=null;sending=null;
    if(token===version)accept(result.room);
  }catch(error){if(token===version){report(error.message);if(sending){sending=null;if(room)paint();}}}
  finally{
    busy=false;sending=null;const late=pushed;pushed=null;
    if(token===version){if(late)accept(late.room);schedule(rest());}
  }
}
let pushed=null,sending=null;
/* 手指正按著畫面，或正在選角色時，先不重畫，放開再補，按鈕才不會按到一半被換掉 */
let pressedAt=0,paintLater=false;
const holding=()=>Date.now()-pressedAt<1500||!teacher()&&room?.status==='waiting'&&document.activeElement?.name==='role'&&root.contains(document.activeElement);
function paint(){
  if(holding()){if(!paintLater){paintLater=true;setTimeout(()=>{paintLater=false;if(view==='raid')paint();},200);}return;}
  renderRaid();watchRaidEffects();
}
root.addEventListener('pointerdown',()=>{pressedAt=Date.now();});
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,()=>{setTimeout(()=>{pressedAt=0;},60);});
let seenRaidEffect=null,raidEffectLayer=null,arenaFx=null,pixelNeed='';
/* 像素特效：投影打在魔王身上；學生手機沒有魔王圖，縮小放在血量欄 */
function raidPixel(kind,event){
  const role=teacher()?room.members.find(x=>x.id===event.actor)?.role:room.me?.role,rows=kind==='hit'?roleRows(role):SKILL[kind];
  if(!rows?.length)return;
  const boss=root.querySelector('.formation .boss img'),onBoss=['hit','shield','break','interrupt'].includes(kind);
  if(teacher()&&onBoss){if(boss&&arenaFx)pixelPlay(rows,arenaFx,spriteBox(boss,arenaFx),{max:4});return;}
  const target=root.querySelector(`[data-raid-meter="${onBoss?'hp':kind==='boost'?'skill':'guard'}"]`);
  if(!target)return;
  const host=raidEffectLayer,r=target.getBoundingClientRect(),h=Math.min(64,Math.max(44,r.height));
  pixelPlay(rows,host,{x:r.left+r.width/2,foot:r.top+r.height/2+h/2,h},{max:3,group:'meter',cap:110});
}
function accept(next){
  if(next?.code===dismissed)next=null;
  if(room&&next&&(next.created<room.created||next.code===room.code&&next.revision<room.revision))return;
  if(next)offset=next.serverNow-Date.now();
  if(room?.code!==next?.code){lastEvent=0;seenRaidEffect=null;raidEffectLayer?.remove();raidEffectLayer=null;disconnect();}
  room=next;
  if(teacher())raidBgm(next?.status||'');
  if(next&&['active','paused'].includes(next.status))watchHits();else{seenHit=null;lastGuard=null;}
  const nextSignature=JSON.stringify(next&&{...next,serverNow:0});
  if(nextSignature!==signature){
    signature=nextSignature;
    paint();
  }
  reconnect();
  if(room?.status==='active'&&room.me&&!room.me.question&&!room.me.feedback&&!nextRequested){
    nextRequested=true;
    setTimeout(async()=>{try{if(view==='raid'&&room?.status==='active'&&!room.me?.question&&!room.me?.feedback)await action('next');}finally{nextRequested=false;schedule(rest());}},100);
  }
}
const raidEffects={hit:['hp',n=>'傷害 −'+n],shield:['shield',n=>'削盾 −'+n],break:['shield',()=> '破盾！'],
  interrupt:['hp',()=> '合擊打斷！'],boost:['skill',()=> '蓄力完成'],protect:['guard',()=> '八戒護駕'],heal:['guard',n=>'唐僧護持 +'+n]};
function watchRaidEffects(){
  if(!room)return;
  const latest=room.events.at(-1)?.id||0,previous=seenRaidEffect;
  seenRaidEffect=Math.max(previous??0,latest);
  if(previous===null||latest<=previous)return;
  const effects=new Map(),played=new Map();
  for(const event of room.events){
    const effect=event.effect;
    if(event.id<=previous||!effect||!Object.hasOwn(raidEffects,effect.kind)||(!teacher()&&event.actor&&event.actor!==user?.id))continue;
    if((effect.kind==='heal'||effect.kind==='shield')&&!effect.amount)continue;
    effects.set(effect.kind,(effects.get(effect.kind)||0)+(effect.amount||0));
    const role=effect.kind==='hit'?room.members.find(x=>x.id===event.actor)?.role||'':'';played.set(effect.kind+role,[effect.kind,event]);
    if(effect.kind==='hit'&&effect.shield>0)effects.set('shield',(effects.get('shield')||0)+effect.shield);
  }
  if(!effects.size)return;
  raidEffectLayer??=node('div',undefined,'raid-effect-layer');
  const host=document.fullscreenElement||document.body;
  if(raidEffectLayer.parentElement!==host)host.append(raidEffectLayer);
  for(const [kind,event] of played.values())raidPixel(kind,event);
  const rows=new Map();
  for(const [kind,amount] of effects){
    const [key,label]=raidEffects[kind];
    const target=root.querySelector(`[data-raid-meter="${key}"]`)||root.querySelector('h2');
    if(!target)continue;
    const marker=node('span',label(amount),'raid-effect');marker.dataset.kind=kind;
    const rect=target.getBoundingClientRect(),row=rows.get(key)||0;
    rows.set(key,row+1);
    marker.style.left=Math.max(64,Math.min(innerWidth-64,rect.left+rect.width/2))+'px';
    marker.style.top=Math.max(8,Math.min(innerHeight-50,rect.top+5+row*25))+'px';
    marker.setAttribute('aria-hidden','true');
    raidEffectLayer.querySelector(`[data-kind="${kind}"]`)?.remove();raidEffectLayer.append(marker);
    setTimeout(()=>marker.remove(),1080);
    if(!calm()&&key==='hp'){
      const boss=root.querySelector('.formation .boss');
      if(boss){boss.classList.remove('skill-recoil');void boss.offsetWidth;boss.classList.add('skill-recoil');}
    }
  }
}
function meters(){
  const values=[['魔王血量',room.hp,room.maxHp],['妖氣盾',room.shield,room.maxShield]];
  const group=node('div',undefined,'meters');
  for(const [i,[label,value,max]] of values.entries()){
    const item=node('div',label),bar=node('progress');
    item.dataset.raidMeter=i?'shield':'hp';
    bar.max=Math.max(1,max);bar.value=value;
    item.append(node('b',value+'／'+max),bar);group.append(item);
  }
  group.append(tangPath());
  return group;
}
/* B 師父被拖走：唐僧護持＝師父離妖洞還有幾步；被打時繩子把師父往洞口拖 */
function tangPath(){
  const box=node('div',undefined,'path');box.setAttribute('role','img');
  box.dataset.raidMeter='guard';
  box.setAttribute('aria-label','唐僧護持 '+room.guard+'／100：師父離妖洞還有 '+room.guard+' 步');
  const at=g=>'calc((100% - var(--ph) * 1.05) * '+(100-g)/100+')';
  const den=node('div',undefined,'den'),cave=node('img',undefined,'cave'),lurk=node('img',undefined,'lurk');
  cave.src='../art/raid-cave.webp';lurk.src='../art/px-'+room.boss+'.webp';cave.alt=lurk.alt='';den.append(cave,lurk);
  const rope=node('i',undefined,'rope'),tang=node('img',undefined,'tang');tang.src=tangFace(room.guard);tang.alt='';
  const from=lastGuard??room.guard;
  rope.style.left=tang.style.left=at(from);
  box.append(node('span','唐僧護持　師父離妖洞還有 '+room.guard+' 步','lab'),den,rope,tang);
  if(from!==room.guard&&!calm())requestAnimationFrame(()=>requestAnimationFrame(()=>{rope.style.left=tang.style.left=at(room.guard);}));
  else rope.style.left=tang.style.left=at(room.guard);
  lastGuard=room.guard;
  return box;
}
/* A 妖法臨身：魔王攻擊的瞬間，學生手機與投影畫面都播出招畫面 */
function playHit(event){
  const hit=event.hit,big=hit.big,mine=room.me&&hit.wrong?.includes(user?.id);
  const layer=node('div',undefined,'hitfx'+(big?' big':'')+(mine?' mine':''));layer.setAttribute('role','alert');
  const lifetime=big?3200:2600,contact=calm()?0:Math.round(lifetime*.16);
  layer.style.setProperty('--raid-contact',contact+'ms');
  const fx=node('img',undefined,'fx');fx.src='../art/raid-fx-'+room.boss+'.webp';fx.alt='';
  /* 2026-12-07 學生手機也改正面出招：舉起武器 → 攻向螢幕、碎裂（圖與老師投影共用） */
  const front=k=>{const m=node('img',undefined,k);m.src='../art/raid-front-'+room.boss+'-'+k+'.webp';m.alt='';return m};
  const crack=node('img',undefined,'crack');crack.src='../art/raid-crack.webp';crack.alt='';
  const name=node('div',moves[room.boss]?.[big?1:0]||'魔王反擊','move');
  const note=mine?'你剛才答錯了——妖法加重了！':hit.extra?hit.wrong.length+' 人答錯，加重 +'+hit.extra:hit.guarded?'八戒擋下一半':'';
  const dmg=node('div','唐僧護持 −'+hit.damage,'dmg');if(note)dmg.append(node('small',note));
  const lines=tangLines[big?1:0],ts=node('div',undefined,'ts'),face=node('img');
  face.src=tangFace(room.guard);face.alt='';ts.append(face,node('q',lines[event.id%lines.length]));
  layer.append(node('i',undefined,'tint'),fx,front('raise'),front('strike'),node('i',undefined,'flash'),crack,node('i',undefined,'raid-contact'),name,dmg,ts);
  (document.fullscreenElement||document.body).append(layer);
  if(!calm())setTimeout(()=>{
    if(!layer.isConnected)return;
    pixelPlay(bossRows(room.boss,big),layer,{x:innerWidth/2,foot:innerHeight*.72,h:Math.min(innerHeight*.26,innerWidth*.45)},{scale:big?1:.85,right:true,max:9,group:'boss',cap:innerHeight*.6});
    const main=document.querySelector('main');main?.classList.remove('quake');void main?.offsetWidth;main?.classList.add('quake');
    try{navigator.vibrate?.(big?[75,45,85]:65);}catch{}
    document.querySelectorAll('.team .figure').forEach((f,i)=>{
      f.style.setProperty('--d',(i%8)*24+'ms');f.classList.remove('hurt');void f.offsetWidth;f.classList.add('hurt');
    });
  },contact);
  setTimeout(()=>{layer.remove();document.querySelectorAll('.figure.hurt').forEach(f=>f.classList.remove('hurt'));},lifetime);
}
/* 投影（老師端）：出招→命中的大畫面版本，全班角色被打飛 */
function playHitProj(event){
  const hit=event.hit,big=hit.big,lines=tangLines[big?1:0];
  const note=hit.extra?hit.wrong.length+' 人答錯，加重 +'+hit.extra:hit.guarded?'八戒擋下一半':'';
  projHit({boss:room.boss,bossName:bosses[room.boss],move:moves[room.boss]?.[big?1:0]||'魔王反擊',big,damage:hit.damage,note,
    face:tangFace(room.guard),line:lines[event.id%lines.length],host:document.fullscreenElement||document.body,figures:[...document.querySelectorAll('.team .figure')]});
}
function watchHits(){
  const need=room.boss+(room.me?.role||'');
  if(pixelNeed!==need){pixelNeed=need;pixelLoad([...(teacher()?['wk','bj','ss','bl']:[room.me?.role]).flatMap(roleRows),...bossRows(room.boss),...bossRows(room.boss,true),...(teacher()?Object.values(SKILL).flat():{bj:SKILL.protect,ss:SKILL.heal,bl:SKILL.shield,wk:SKILL.boost}[room.me?.role]||[])]);}
  if(preloaded!==room.boss){preloaded=room.boss;
    for(const f of ['raid-fx-'+room.boss,'raid-fu','raid-fuburn','raid-crack','raid-front-'+room.boss+'-raise','raid-front-'+room.boss+'-strike',...(teacher()?['raid-cloud','raid-speed','raid-seal','px-'+room.boss,...(ult[room.boss]&&ult[room.boss]!=='mirror'?['raid-ult-'+ult[room.boss]]:[])]:[])])new Image().src='../art/'+f+'.webp';}
  const latest=room?.events?.findLast(x=>x.hit);
  if(!latest){seenHit??=0;return;}
  const first=seenHit===null;
  if(first||latest.id<=seenHit){seenHit=Math.max(seenHit??0,latest.id);return;}
  seenHit=latest.id;
  if(Date.now()+offset-latest.hit.at<4000)(teacher()?playHitProj:playHit)(latest);
}
function figure(name,art,boss=false){
  const wrap=node('div',undefined,boss?'figure boss':'figure');
  const img=node('img');img.src='../art/px-'+art+'.webp';img.alt='';
  wrap.append(img,node('span',name));wrap.title=name;
  return wrap;
}
function showFormation(parent){
  let arena=parent.querySelector('.arena');
  if(!arena){arena=node('div',undefined,'arena');parent.append(arena);}
  const formation=node('div',undefined,'formation'),team=node('div',undefined,'team');
  const cols=innerWidth<=620?6:8;
  team.style.setProperty('--cols',cols);
  team.style.setProperty('--rows',Math.max(1,Math.ceil(room.members.length/cols)));
  room.members.forEach((member,i)=>{
    const card=figure(member.name,roles[member.role][1]);
    /* 投影出招演出進行中重畫陣型時，接續「被打飛」動畫（不然新資料一到動畫就斷掉） */
    continueFig(card,i,cols);
    if(lastEvent&&room.events.some(x=>x.id>lastEvent&&x.actor===member.id))card.classList.add('strike');
    team.append(card);
  });
  formation.append(figure(bosses[room.boss],room.boss,true),team);
  arenaFx??=node('div',undefined,'arena-fx');
  if(arenaFx.parentElement===arena){for(const x of [...arena.children])if(x!==arenaFx)x.remove();arena.prepend(formation);}else arena.replaceChildren(formation,arenaFx);
  lastEvent=room.events.at(-1)?.id||0;
  return arena;
}
function renderRaid(){
  const previouslyFocused=root.contains(document.activeElement)?document.activeElement?.textContent:null;
  const oldArena=root.querySelector('.arena');
  root.replaceChildren(subtitle());
  if(!room||!['waiting','active','paused'].includes(room.status)&&teacher()){
    if(teacher()){
      const hp=input('hp','number','');hp.placeholder='依人數自動計算';hp.min=1;hp.max=100000;
      const minutes=input('minutes','number','10');minutes.min=3;minutes.max=20;minutes.required=true;
      if(room)root.append(results());
      root.append(form([['魔王',select('boss',bosses,'xiong')],['時間（分鐘）',minutes],['魔王血量',hp]],'開啟討伐房',x=>action('create',x)));
    }else{
      const code=input('code','text','');code.required=true;code.maxLength=6;code.minLength=6;
      root.append(form([['房間碼',code]],'加入討伐',x=>action('join',{code:x.code.trim().toUpperCase()})));
    }
    return;
  }
  root.append(node('p','房號 '+room.code+' · '+status[room.status]+' · '+room.members.length+' 人 · '+room.bankTitle));
  if(!['waiting','active','paused'].includes(room.status)){
    root.append(results(),button('加入下一場',()=>{dismissed=room.code;room=null;signature='';disconnect();renderRaid();schedule(30000);}));
    return;
  }
  if(room.status!=='waiting'){
    const clock=node('p');clock.id='raid-clock';root.append(clock,meters());tick();
  }
  if(room.warning)root.append(node('p','大招預告 · 合擊 '+room.combo+'／'+room.comboNeed,'mine'));
  if(room.nextHit)root.append(node('p','下次攻擊 −'+(room.nextHit.base+room.nextHit.extra)+(room.nextHit.extra?'（'+room.nextHit.wrong+' 人答錯，加重 +'+room.nextHit.extra+'）':'（還沒有人答錯）'),room.nextHit.extra?'mine':undefined));
  if(teacher()){
    const controls=node('div',undefined,'actions');
    if(room.host){
      const command=room.status==='waiting'?'start':room.status==='active'?'pause':'resume';
      controls.append(button({start:'開始討伐',pause:'暫停',resume:'繼續'}[command],()=>action(command),command==='start'&&!room.members.length),
        button('結束討伐',()=>{if(confirm('要結束這場討伐嗎？'))action('end');}));
    }
    const sfx=button(sfxOn()?'音效：開':'音效：關',()=>{setSfx(!sfxOn());sfx.textContent=sfxOn()?'音效：開':'音效：關';sfx.setAttribute('aria-pressed',sfxOn())});
    sfx.className='sfx-toggle';sfx.setAttribute('aria-pressed',sfxOn());sfx.title='魔王出招時的鼓聲、鑼聲（只在老師這台播放）';controls.append(sfx);
    const music=button(bgmOn()?'配樂：開':'配樂：關',()=>{setBgm(!bgmOn());music.textContent=bgmOn()?'配樂：開':'配樂：關';music.setAttribute('aria-pressed',bgmOn())});
    music.className='sfx-toggle';music.setAttribute('aria-pressed',bgmOn());music.title='討伐中的魔王戰配樂（只在老師這台播放）';controls.append(music);
    controls.append(button('全螢幕投影',()=>{const main=document.querySelector('main');if(document.fullscreenElement)document.exitFullscreen();else main.requestFullscreen().catch(()=>report('此瀏覽器無法切換全螢幕。'));}));
    root.append(controls);
    if(oldArena)root.append(oldArena);
    showFormation(root);
    if(room.events.length)root.append(node('p',room.events.at(-1).message));
  }else {
    const mine=room.me;
    if(room.status==='waiting'){
      const list=Object.fromEntries(Object.entries(roles).map(([id,r])=>[id,r[0]+' · '+r[2]]));
      const chooser=select('role',list,mine.role);
      chooser.onchange=()=>{const role=chooser.value;chooser.blur();action('role',{role});};
      const label=node('label','出戰角色 ');label.append(chooser);root.append(label,node('p','等老師開戰後即可答題。'));
    }else {
      const skill=button('技能 '+mine.energy+'／4',()=>action('skill'),!mine.skillReady||room.status!=='active');
      skill.className='skill';skill.dataset.raidMeter='skill';skill.append(node('small',roles[mine.role][2]));root.append(skill);
      if(mine.question||mine.feedback){
        const q=node('div',undefined,'question');
        if(mine.question){
          const clock=node('b');clock.id='question-clock';
          q.append(clock,node('h3',mine.question.text));
          const options=node('div',undefined,'options');
          const id=mine.question.id;
          mine.question.options.forEach((choice,i)=>{
            const sent=sending?.id===id,b=button(mine.question.optionLabels?.[i]??choice,()=>{
              if(busy)return;
              sending={id,choice};b.classList.add('sent');for(const x of options.children)x.disabled=true;
              action('answer',{id,choice});
            },room.status!=='active'||sent);
            if(sent&&sending.choice===choice)b.classList.add('sent');
            options.append(b);
          });
          q.append(options);root.append(q);tick();
        }else {
          q.append(node('h3',mine.feedback.text),node('p',(mine.feedback.correct?'答對了。':'正確答案是「'+(mine.feedback.answerLabel??mine.feedback.answer)+'」。')+'\n'+(mine.feedback.explanation||'（這題沒有附解析）'),'feedback'),
            button('已理解・下一題',()=>action('next'),room.status!=='active'));
          const lockBtn=q.lastElementChild;lockBtn.id='next-btn';lockBtn.dataset.label='已理解・下一題';
          /* C 答錯被貼定身符：冷卻 5 秒時卡片右上角貼一張「定」字符，時間到符紙燒掉（解析照樣看得到） */
          if(mine.lockUntil>Date.now()+offset){
            const fu=node('div',undefined,'fu'+(slapped===mine.lockUntil?' stuck':''));fu.id='fu';
            fu.append(node('b','定'),node('em','定身符'),node('span','','cd'));fu.title=bosses[room.boss]+'的定身符：答錯被定住 5 秒';
            q.classList.add('locked');q.prepend(fu);slapped=mine.lockUntil;
          }
          root.append(q);tick();
        }
      }
    }
  }
  if(previouslyFocused){const match=[...root.querySelectorAll('button,select')].find(x=>!x.disabled&&x.textContent===previouslyFocused);match?.focus({preventScroll:true});}
}
function results(){
  const box=node('section');
  box.append(node('h3',status[room.status]),table(['同學','傷害','修復','保護','削盾','答對／作答'],
    room.members.map(x=>[x.name,x.damage,x.heal,x.protect,x.chip,x.asked===undefined?'—':x.right+'／'+x.asked])));
  if(teacher()&&room.wrong?.length){
    box.append(node('h3','全班常錯題'),...room.wrong.map(x=>node('p',x.text+'（'+x.count+' 次）')));
  }
  if(room.me&&room.status!=='cancelled')box.append(node('p','符合參與門檻時會自動結算妖丹，每天最多 3 場。'));
  return box;
}
function tick(){
  if(!room||view!=='raid'||!room.ends){element('charge')?.remove();return;}
  const now=room.pausedAt||Date.now()+offset;
  const seconds=Math.max(0,Math.ceil((room.ends-now)/1000));
  const clock=element('raid-clock'),questionClock=element('question-clock');
  if(clock)clock.textContent='剩餘 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+(room.status==='paused'?'（暫停）':'');
  if(questionClock&&room.me?.question)questionClock.textContent='本題剩餘 '+Math.max(0,Math.ceil((room.me.question.deadline-now)/1000))+' 秒';
  /* 答錯後 5 秒才能按下一題（伺服器也會擋） */
  const nb=element('next-btn');
  if(nb){const left=Math.ceil(((room.me?.lockUntil||0)-now)/1000);nb.disabled=room.status!=='active'||left>0||busy;nb.textContent=left>0?'被定身了…'+left+' 秒':nb.dataset.label;}
  const fu=element('fu');
  if(fu){
    const left=Math.ceil(((room.me?.lockUntil||0)-now)/1000);
    if(left>0)fu.querySelector('.cd').textContent=left;
    else if(!fu.classList.contains('burn')){fu.classList.add('burn');burning=room.me?.lockUntil||0;
      const fire=node('img',undefined,'fire');fire.src='../art/raid-fuburn.webp';fire.alt='';fu.append(fire);
      setTimeout(()=>{fu.parentElement?.classList.remove('locked');fu.remove();},calm()?200:900);}
  }
  /* 魔王蓄力：攻擊前 3 秒，畫面上方出現警告 */
  let charge=element('charge');
  const wait=room.status==='active'&&room.attackAt?room.attackAt-now:0;
  /* 投影（老師端）：改播大畫面的蓄力演出（妖雲壓境＋大字倒數＋鼓聲） */
  if(teacher()){charge?.remove();const big=room.nextHit?.base>10;projCharge({boss:room.boss,bossName:bosses[room.boss],move:moves[room.boss]?.[big?1:0]||'妖法',big,wait,host:document.fullscreenElement||document.body});return;}
  if(wait>0&&wait<=3000){
    if(!charge){charge=node('div',undefined,'charge');charge.id='charge';charge.setAttribute('role','status');(document.fullscreenElement||document.body).append(charge);}
    const big=room.nextHit?.base>10;
    charge.textContent=bosses[room.boss]+(big?'運起「'+moves[room.boss]?.[1]+'」':'舉起'+moves[room.boss]?.[0])+'，'+Math.ceil(wait/1000)+' 秒後打過來！';
    charge.classList.toggle('big',big);
  }else charge?.remove();
}
window.addEventListener('resize',()=>{if(view==='raid'&&teacher()&&root.querySelector('.arena'))showFormation(root);});
window.addEventListener('pagehide',disconnect);
window.addEventListener('pageshow',e=>{if(e.persisted&&view==='raid')schedule(0);});
setInterval(tick,300);
async function init(){
  try{
    ({user}=await api('me'));
    if(!user||user.mustChange)throw new Error('請先回大廳登入並完成帳號設定。');
    if(teacher()){
      const {classes}=await api('admin/classes');
      const control=element('class');
      for(const {class_name:name} of classes)if(name)control.add(new Option(name,name));
      cls=control.value;control.onchange=()=>{cls=control.value;load();};
      element('class-field').hidden=false;
    }else cls=user.className;
    for(const [id,label] of Object.entries(pages)){
      const pick=button(label,()=>{
        view=id;for(const b of element('nav').children)b.setAttribute('aria-pressed',String(b===pick));
        history.replaceState(null,'','?view='+id);load();
      },false,id===view);
      element('nav').append(pick);
    }
    await load();
  }catch(error){report(error.message);}
}
init();
