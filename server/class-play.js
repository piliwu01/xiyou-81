import {sha} from './auth.js';
import {originalOptionOrder} from '../src/question-order.mjs';

export const roles = ['wk','bj','ss','bl'];
export const raidBosses = {
  xiong: {name:'熊山君',skill:'熊掌震地'},
  huangfeng: {name:'黃風怪',skill:'三昧神風'},
  honghai: {name:'紅孩兒',skill:'三昧真火'},
  niumo: {name:'牛魔王',skill:'火牛衝陣'},
  baigu: {name:'白骨精',skill:'屍魔三變'},
  yinjiao: {name:'銀角大王',skill:'移山壓頂'},
  liuer: {name:'六耳獼猴',skill:'真假難辨'},
  huangmei: {name:'黃眉大王',skill:'人種袋'},
  dapeng: {name:'大鵬金翅鵰',skill:'陰陽二氣瓶'},
  jiuling: {name:'九靈元聖',skill:'九頭銜人'}
};
const monsters = ('yin xiong te liuzei bai heixiong hu huangfeng baigu huangpao yinjiao qingshi honghai tuolong huli linggan dujiao xiezi liuer niumo jiutou huangmei saitaisui baiyan baixiang dapeng bailu laoshu baozi jiuling xiniu yutu').split(' ');
export function reject(message,status=400){throw Object.assign(new Error(message),{status});}
export const dayOf = time => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(time);
export function mondayOf(day,offset=0){
  const date = new Date(day+'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7+offset);
  return date.toISOString().slice(0,10);
}
export async function bankFor(db,cls){
  const row = await db.prepare("SELECT title,data,updated_at FROM xiyou_banks WHERE class_name IN (?, '') ORDER BY class_name DESC LIMIT 1").bind(cls).first();
  if(!row)return null;
  const parsed=JSON.parse(row.data);
  const source=[...(parsed.題目||[]),...Object.values(parsed.典故||{}).flat()];
  const questions=[];
  const seen=new Set();
  for(const q of source){
    if(!q||!Array.isArray(q.錯誤選項))continue;
    const text=String(q.題目||'').trim(),answer=String(q.答案||'').trim();
    const options=[...new Set([answer,...q.錯誤選項.map(x=>String(x).trim())].filter(Boolean))];
    if(!text||!answer||options.length<2||options.length>6)continue;
    const key=JSON.stringify([text,options.slice().sort()]);
    if(seen.has(key))continue;
    seen.add(key);
    const originalOptions=originalOptionOrder(options,options.length===q.錯誤選項.length+1?q.答案位置:undefined);
    questions.push({text,answer,options,originalOptions,explanation:String(q.解析||'').trim(),key,...(q.圖片?{img:true}:{})});
  }
  return {title:row.title,version:row.updated_at,questions};
}
export async function answerStatement(db,{cls,id,day,key,version,correct}){
  const fingerprint=await sha(JSON.stringify([version,key]));
  return db.prepare('INSERT OR IGNORE INTO xiyou_rank_answers VALUES(?,?,?,?,?)').bind(cls,id,day,fingerprint,+correct);
}
export const recordAnswer=async(db,job)=>(await answerStatement(db,job)).run();
function board(rows,kind,minimum,me){
  const compare=kind==='capture'?(a,b)=>b.count-a.count:kind==='accuracy'
    ?(a,b)=>b.right*a.count-a.right*b.count||b.right-a.right
    :(a,b)=>b.right-a.right||b.right*a.count-a.right*b.count;
  const list=rows.filter(x=>kind==='capture'?x.count>0:kind==='accuracy'?x.count>=minimum:x.right>0).sort(compare);
  let rank=0;
  const ranked=list.map((row,i)=>{
    if(!i||compare(list[i-1],row)!==0)rank=i+1;
    const {id,...entry}=row;return {...entry,rank,me:id===me};
  });
  return {top:ranked.filter(x=>x.rank<=10),mine:ranked.find(x=>x.me)||null};
}
async function rankings(db,cls,user,kind,now){
  const me=user.role==='student'?user.id:null;
  if(kind==='capture'){
    const {results}=await db.prepare("SELECT u.id,u.display_name name,p.data FROM users u LEFT JOIN xiyou_progress p ON p.user_id=u.id WHERE u.role='student' AND u.class_name=? ORDER BY u.id").bind(cls).all();
    let own=[];
    const rows=results.map(({data,...row})=>{
      let caught={};try{caught=JSON.parse(data||'{}')?.caught||{}}catch{}
      const ids=monsters.filter(key=>Object.hasOwn(caught,key)&&Boolean(caught[key]));
      if(row.id===me)own=ids;
      return {...row,count:ids.length};
    });
    return {className:cls,total:monsters.length,own,...board(rows,'capture',0,me)};
  }
  const week=mondayOf(dayOf(now)),last=mondayOf(week,-7);
  const {results}=await db.prepare(`SELECT u.id,u.display_name name,
    COUNT(a.day) AS total_n,coalesce(SUM(a.correct),0) AS total_r,
    COUNT(CASE WHEN a.day>=? THEN 1 END) AS week_n,coalesce(SUM(CASE WHEN a.day>=? THEN a.correct END),0) AS week_r,
    COUNT(CASE WHEN a.day>=? AND a.day<? THEN 1 END) AS last_n,
    coalesce(SUM(CASE WHEN a.day>=? AND a.day<? THEN a.correct END),0) AS last_r
    FROM users u LEFT JOIN xiyou_rank_answers a ON a.user_id=u.id AND a.class_name=u.class_name
    WHERE u.role='student' AND u.class_name=? GROUP BY u.id ORDER BY u.id`).bind(week,week,last,week,last,week,cls).all();
  const rows=period=>results.map(x=>({id:x.id,name:x.name,count:x[period+'_n'],right:x[period+'_r']}));
  return {className:cls,week,boards:{
    weekCorrect:board(rows('week'),'correct',0,me),weekAccuracy:board(rows('week'),'accuracy',30,me),
    totalCorrect:board(rows('total'),'correct',0,me),totalAccuracy:board(rows('total'),'accuracy',100,me)
  },lastCorrect:board(rows('last'),'correct',0,me).top.filter(x=>x.rank<=3),
    lastAccuracy:board(rows('last'),'accuracy',30,me).top.filter(x=>x.rank<=3)};
}
/* 鎮妖塔（2026-12-04）：本月排行從同班學生存檔的 tower 欄位計算（和收服榜一樣不另存）；老師另看進度分布、全班常錯題，並設定本月題目範圍 */
const monthOf=time=>dayOf(time).slice(0,7);
async function towerInfo(db,cls,user,month){
  const me=user.role==='student'?user.id:null,teacher=user.role==='teacher';
  const {results}=await db.prepare("SELECT u.id,u.display_name name,p.data FROM users u LEFT JOIN xiyou_progress p ON p.user_id=u.id WHERE u.role='student' AND u.class_name=? ORDER BY u.id").bind(cls).all();
  const dist=Array(21).fill(0),miss={},list=[];
  for(const {id,name,data} of results){
    let t={};try{t=JSON.parse(data||'{}')?.tower||{}}catch{}
    const ok=t&&t.m===month,best=ok&&Number.isInteger(t.best)?Math.max(0,Math.min(20,t.best)):0;
    dist[best]++;
    if(ok&&teacher&&t.miss&&typeof t.miss==='object')for(const [q,n] of Object.entries(t.miss))if(Number.isFinite(n))miss[q]=(miss[q]||0)+Math.min(99,n);
    if(!best)continue;
    let rounds=0;for(let f=1;f<=best;f++){const r=Number(t.rd?.[f]);rounds+=Number.isFinite(r)&&r>0?Math.min(999,r):99}
    list.push({id,name,best,rounds});
  }
  list.sort((a,b)=>b.best-a.best||a.rounds-b.rounds);
  let rank=0;const ranked=list.map((x,i)=>{if(!i||list[i-1].best!==x.best||list[i-1].rounds!==x.rounds)rank=i+1;const {id,...e}=x;return {...e,rank,me:id===me}});
  const cfg=await db.prepare('SELECT units FROM xiyou_tower_cfg WHERE class_name=? AND month=?').bind(cls,month).first().catch(()=>null);
  let units=[];try{units=JSON.parse(cfg?.units||'[]')}catch{}
  const out={className:cls,month,units,top:ranked.filter(x=>x.rank<=10),mine:ranked.find(x=>x.me)||null};
  if(teacher){
    const row=await db.prepare("SELECT data FROM xiyou_banks WHERE class_name IN (?, '') ORDER BY class_name DESC LIMIT 1").bind(cls).first();
    let all=[];try{all=[...new Set((JSON.parse(row?.data||'{}').題目||[]).map(q=>String(q.單元||'').trim()).filter(Boolean))]}catch{}
    Object.assign(out,{dist,unitsAll:all,miss:Object.entries(miss).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([q,n])=>({q,n}))});
  }
  return out;
}
// 同班其他學生最後儲存的編隊。班級與本人只取自登入資料，略過尚未編隊者。
// 影子挑戰用的養成摘要：只留算加成要用的欄位，逐一檢查型別；形狀和存檔相同，前端用同一支 shPow 計算。
function growOf(text,team){
  let g;try{g=JSON.parse(text)||{};}catch{g={};}
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},int=(v,max)=>Number.isInteger(v)&&v>0?Math.min(v,max):0;
  const sf=obj(g.sf),key=/^[a-z]{2,10}$/,on=(Array.isArray(sf.on)?sf.on:[]).filter(k=>typeof k==='string'&&/^[a-z]{2,10}-[0-2]$/.test(k)).slice(0,60);
  const used=new Set(on.map(k=>k.split('-')[0])),own=obj(g.own),cleared=obj(g.cleared),t=obj(obj(g.talents)[team[0]]);
  return {
    sf:{eq:typeof sf.eq==='string'&&key.test(sf.eq)?sf.eq:'',on,dao:Object.fromEntries(Object.entries(obj(sf.dao)).filter(([k])=>used.has(k)).map(([k,v])=>[k,int(v,60)]))},
    relic:{lv:roles.map((_,i)=>int(Array.isArray(g.lv)?g.lv[i]:0,4))},
    talents:{[team[0]]:{war:int(t.war,3),guard:int(t.guard,3),self:int(t.self,3)}},
    bond:Object.fromEntries(Object.entries(obj(g.bond)).filter(([k,v])=>k.length<=20&&int(v,1)).slice(0,80).map(([k,v])=>[k,int(v,20)])),
    gacha:{own:Object.fromEntries(team.flatMap(k=>['h-'+k,'b-'+k]).filter(k=>own[k]).map(k=>[k,1]))},
    cleared:Object.fromEntries(['1',...Array.from({length:8},(_,i)=>'t'+(i+1))].filter(k=>int(cleared[k],3)).map(k=>[k,int(cleared[k],3)])),
  };
}
async function classTeams(db,cls,me){
  const {results}=await db.prepare(`SELECT u.id,u.display_name AS name,
    json_extract(p.data,'$.lastMain') AS leader,
    json_extract(p.data,'$.lastAllies') AS members,
    json_object('sf',json_extract(p.data,'$.sf'),'lv',json_extract(p.data,'$.relic.lv'),'talents',json_extract(p.data,'$.talents'),
      'bond',json_extract(p.data,'$.bond'),'own',json_extract(p.data,'$.gacha.own'),'cleared',json_extract(p.data,'$.cleared')) AS grow
    FROM users u JOIN xiyou_progress p ON p.user_id=u.id
    WHERE u.role='student' AND u.class_name=? AND u.id<>? AND u.must_change=0
    AND json_valid(p.data) AND json_type(p.data,'$.lastAllies')='array'
    ORDER BY random()`).bind(cls,me).all();
  const teams=[];
  for(const row of results){
    if(!roles.includes(row.leader))continue;
    const team=[row.leader];
    for(const id of JSON.parse(row.members)){
      if(typeof id!=='string'||team.includes(id))continue;
      if(roles.includes(id)||monsters.includes(id)||/^fu(?:[0-9]|1[0-9]|2[0-3])$/.test(id))team.push(id);
      if(team.length===4)break;
    }
    teams.push({id:row.id,name:String(row.name||'同班同學').slice(0,30),team,grow:growOf(row.grow,team)});
  }
  return teams;
}
export async function classPlay(env,user,path,method,body,url,req){
  const db=env.DB,teacher=user.role==='teacher';
  if(!teacher&&user.role!=='student')reject('此功能限師生帳號。',403);
  const cls=teacher?String(url.searchParams.get('class')||body.className||'').trim():user.class_name;
  if(!cls||cls.length>40)reject('請先選擇班級。',403);
  const now=Date.now(),day=dayOf(now);
  if(path==='/class/encounter'&&method==='POST'){
    if(teacher)reject('僅限學生偶遇同班隊伍。',403);
    const teams=await classTeams(db,cls,user.id);
    const pick=teams.find(t=>t.name!==body.previous)||teams.at(-1);
    return {peer:pick?{name:pick.name,team:pick.team}:null};
  }
  // 影子挑戰：最多三支同班隊伍。key 是當天有效的代碼，只用來判斷今天是否切磋過，不外流帳號編號。
  if(path==='/class/shadow'&&method==='POST'){
    if(teacher)reject('僅限學生挑戰同班影子。',403);
    // all：新版前端拿全班名單，自己挑戰力相近的；沒帶的是更新前就開著的舊頁面，維持隨機 3 位
    const teams=(await classTeams(db,cls,user.id)).slice(0,body.all===1?40:3);
    return {day,peers:await Promise.all(teams.map(async t=>({key:(await sha(day+'|shadow|'+user.id+'|'+t.id)).slice(0,12),name:t.name,team:t.team,grow:t.grow})))};
  }
  if(path==='/class/fusion'&&method==='GET'){
    const {results}=await db.prepare(`SELECT f.fusion id,u.display_name name FROM xiyou_fusion_first f
      LEFT JOIN users u ON u.id=f.user_id AND u.class_name=f.class_name AND u.role='student'
      WHERE f.class_name=? ORDER BY f.born DESC,f.fusion`).bind(cls).all();
    // 首發學生已刪除或轉班：釋出名額，下一位煉成的同學就能取得
    if(results.some(row=>row.name===null))await db.prepare(`DELETE FROM xiyou_fusion_first WHERE class_name=?
      AND NOT EXISTS(SELECT 1 FROM users u WHERE u.id=user_id AND u.class_name=xiyou_fusion_first.class_name AND u.role='student')`).bind(cls).run();
    return {first:results.filter(row=>row.name!==null)};
  }
  if(path==='/class/hero'&&method==='GET')return rankings(db,cls,user,'hero',now);
  if(path==='/class/capture'&&method==='GET')return rankings(db,cls,user,'capture',now);
  if(path==='/class/relic'&&method==='GET'){
    const week=Math.floor((now+28800000-345600000)/604800000)
    const {results}=await db.prepare("SELECT u.id,u.display_name name,p.data FROM users u JOIN xiyou_progress p ON p.user_id=u.id WHERE u.role='student' AND u.class_name=? ORDER BY u.id").bind(cls).all()
    const list=[],n=v=>Number.isSafeInteger(v)&&v>0?Math.min(v,1e7):0
    let sum=0
    for(const {id,name,data} of results){
      let s
      try{s=JSON.parse(data)?.relic}catch{continue}
      if(!s)continue
      const a=s.weeks?.[week],asked=n(a?.asked),right=Math.min(n(a?.right),asked),best=n(a?.best)
      const seen=new Set(Array.isArray(s.seen)?s.seen.filter(v=>Number.isInteger(v)&&v>=0&&v<12):[])
      sum+=right
      list.push({name:String(name||'取經人').slice(0,30),me:id===user.id,values:[best||null,asked>=10?Math.round(100*right/asked):null,asked?best-n(s.weeks?.[week-1]?.best):null,seen.size||null,n(s.fixed)||null]})
    }
    return {week,list,sum}
  }
  if(path==='/class/tower'&&method==='GET'){
    const m=String(url.searchParams.get('m')||''),month=/^\d{4}-\d{2}$/.test(m)?m:monthOf(now);
    return towerInfo(db,cls,user,month);
  }
  if(path==='/class/tower'&&method==='POST'){
    if(!teacher)reject('只有老師能設定範圍。',403);
    const units=Array.isArray(body.units)?[...new Set(body.units.map(x=>String(x).trim()).filter(x=>x&&x.length<=40))].slice(0,60):[];
    await db.prepare('INSERT INTO xiyou_tower_cfg(class_name,month,units,updated_at) VALUES(?,?,?,?) ON CONFLICT(class_name,month) DO UPDATE SET units=excluded.units,updated_at=excluded.updated_at').bind(cls,monthOf(now),JSON.stringify(units),now).run();
    return {ok:true,units};
  }
  if(path==='/class/answer'&&method==='POST'&&!teacher){
    const bank=await bankFor(db,cls);
    if(!bank||body.version!==bank.version||!Array.isArray(body.options)||body.options.length>6)return {counted:false};
    const key=JSON.stringify([body.question,body.options.slice().sort()]);
    const q=bank.questions.find(x=>x.key===key);
    if(!q||!(body.choice===null||q.options.includes(body.choice)))return {counted:false};
    await recordAnswer(db,{cls,id:user.id,day,key,version:bank.version,correct:q.answer===body.choice});
    return {counted:true};
  }
  if(path==='/class/claim'&&method==='POST'&&!teacher){
    const week=mondayOf(day,-7),until=mondayOf(day);
    const result=await db.prepare(`INSERT OR IGNORE INTO xiyou_class_awards
      SELECT ?, 'week', ?, ?, 3 FROM xiyou_rank_answers WHERE user_id=? AND class_name=? AND day>=? AND day<?
      GROUP BY user_id HAVING COUNT(*)>=30 AND SUM(correct)>=10`).bind(user.id,week,day,user.id,cls,week,until).run();
    return {awarded:!!result.meta.changes};
  }
  if(path.startsWith('/class/raid/')){
    const action=path.slice('/class/raid/'.length);
    const allowedGet=['state','socket'];
    const allowedPost=['create','join','start','pause','resume','end','role','next','answer','skill'];
    if(!(method==='GET'?allowedGet:method==='POST'?allowedPost:[]).includes(action))reject('無效的討伐操作。',404);
    if(['create','start','pause','resume','end'].includes(action)&&!teacher)reject('只有老師能操作。',403);
    if(['join','role','next','answer','skill'].includes(action)&&teacher)reject('此操作限學生。',403);
    if(action==='socket'&&req.headers.get('Origin')!==url.origin)reject('無法建立跨網站連線。',403);
    const stub=env.XIYOU_RAID.get(env.XIYOU_RAID.idFromName(cls));
    const context={id:user.id,name:user.display_name,teacher,cls};
    if(action==='socket')return stub.fetch('https://room/socket',{headers:{Upgrade:'websocket','X-Player':encodeURIComponent(JSON.stringify(context))}});
    let bank;
    if(action==='create'){
      const valid=await db.prepare("SELECT 1 FROM users WHERE role='student' AND class_name=? LIMIT 1").bind(cls).first();
      if(!valid)reject('這個班級沒有學生。',404);
      bank=await bankFor(db,cls);
      if(bank)bank.questions=bank.questions.filter(q=>!q.img); /* 全班討伐的投影畫面還不顯示圖片，圖片題先不出（2026-12-03） */
      if(!bank?.questions.length)reject('請先發布這班的題庫（全班討伐不出圖片題）。',409);
      if(new TextEncoder().encode(JSON.stringify(bank)).length>1000000)reject('討伐題庫過大，請先縮小題庫。',413);
    }
    return stub.fetch('https://room/'+action,{method:'POST',body:JSON.stringify({context,input:body,bank})});
  }
  reject('找不到班級功能。',404);
}
