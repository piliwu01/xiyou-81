/* ---------- 影子挑戰規則（2026-12-30）：純計算，不碰畫面。tools/shadow_test.cjs 也直接讀這個檔 ----------
   單位 {k 代號, e 五行, as 類型 atk／def／heal／up, max 血量}。基礎值大家一樣；2026-12-30 使用者要求加上各玩家當下的加成：
   單位可帶 atk（攻擊 +%），max 先算好；隊伍可帶 {cut 受傷 −%, heal 每回合結束回血 %, energy 開場能量}。加成由 shadow.js 的 shPow 算。
   動作函式會立刻結算，並回傳事件 [{u 目標, dmg 或 heal, hp 結算後血量, weak 是否相剋}]，畫面照順序演出。 */
const Shadow=(()=>{
const ROUNDS=7,ATK=37,WEAK=1.3;
/* 影子答對率：易題＝p，中題 −8%，難題 −15%。focus＝集中攻擊血最少者的機率 */
const TIER={easy:{n:"輕鬆",p:.55,focus:.2},even:{n:"相當",p:.78,focus:.65},hard:{n:"挑戰",p:.92,focus:.95}};
const LESS={e:0,m:.08,h:.15},BEAT={金:"木",木:"土",土:"水",水:"火",火:"金"};
const HERO={wk:{hp:95,as:"atk"},bj:{hp:115,as:"def"},ss:{hp:105,as:"heal"},bl:{hp:100,as:"up"}};
/* 主線的類型對照：攻擊型、破盾型、輔助型、擾亂型 */
const KIND={atk:{hp:100,as:"atk"},brk:{hp:101,as:"def"},sup:{hp:103,as:"heal"},dis:{hp:98,as:"up"}};
const AS={atk:["攻","傷害較高"],def:["守","攻擊，並替血最少的人擋一擊"],heal:["補","有人血不到六成就補血"],up:["助","攻擊，主角下次傷害 +25%"]};
const ULT={wk:["七十二變","攻擊對方全體"],bj:["鐵壁招架","2 回合替全隊挨打，傷害剩 4 成"],ss:["捲簾護體","全隊回 30% 血，2 回合減傷"],bl:["龍馬精神","攻擊對方全體，能量 +1"]};
const team=(w,us,g={})=>({w,cut:g.cut||0,heal:g.heal||0,us:us.map((u,i)=>({...u,id:w+i,w,hp:u.max,guard:false})),energy:Math.min(3,1+(g.energy||0)),mood:1,def:false,taunt:0,tb:"",calm:0,up:false,right:0,asked:0});
/* 我方先出手，所以影子開場多 1 格能量 */
const start=(a,b,ga,gb={})=>({me:team("me",a,ga),foe:team("foe",b,{...gb,energy:(gb.energy||0)+1}),round:1});
const other=w=>w==="me"?"foe":"me",live=t=>t.us.filter(u=>u.hp>0);
const lead=t=>live(t)[0]; /* 主角倒下時，由下一位接手答題 */
const pct=t=>t.us.reduce((a,u)=>a+u.hp,0)/t.us.reduce((a,u)=>a+u.max,0),weak=(a,b)=>BEAT[a.e]===b.e;
function hit(S,a,t,mult){
  const T=S[t.w],tk=T.taunt>0&&T.us.find(u=>u.id===T.tb&&u.hp>0);if(tk)t=tk;
  if(t.hp<=0)t=lead(T);if(!t)return null;
  const wk=weak(a,t);let d=ATK*mult*S[a.w].mood*(wk?WEAK:1)*(1+(a.atk||0)/100)*(1-T.cut/100);
  if(tk)d*=.4;if(T.def)d*=.6;if(T.calm>0)d*=.85;if(t.guard){d*=.5;t.guard=false}
  d=Math.min(t.hp,Math.max(1,Math.round(d)));t.hp-=d;return {u:t.id,dmg:d,hp:t.hp,weak:wk};
}
const mend=(t,n)=>{n=Math.min(Math.round(n),t.max-t.hp);t.hp+=n;return {u:t.id,heal:n,hp:t.hp}};
const level=(cmd,boost)=>cmd==="def"?"e":cmd==="ult"||boost>=3?"h":"m";
/* 每方回合開始：上一輪的防禦與減傷到期 */
function begin(S,w){const t=S[w];t.def=false;if(t.taunt>0)t.taunt--;if(t.calm>0)t.calm--}
const target=(t,id)=>t.us.find(u=>u.id===id&&u.hp>0)||lead(t);
function act(S,w,cmd,boost,ok,tid){
  const t=S[w],a=lead(t),foes=S[other(w)],aim=target(foes,tid),ev=[],push=e=>{if(e)ev.push(e)};
  t.asked++;if(ok)t.right++;t.mood=ok?1.15:.85;
  if(cmd==="def"){if(ok){t.def=true;t.energy=Math.min(3,t.energy+1)}return ev}
  const up=t.up?1.25:1;t.up=false;t.energy-=cmd==="ult"?3:boost;
  if(!ok){push(hit(S,a,aim,.5*up));return ev}
  if(cmd==="skill"){for(let i=0;i<=boost&&live(foes).length;i++)push(hit(S,a,aim,(i?.25:1)*up));return ev}
  if(a.k==="wk"||a.k==="bl"){for(const f of live(foes))push(hit(S,a,f,(a.k==="wk"?1.05:.8)*up));if(a.k==="bl")t.energy=1}
  else if(a.k==="bj"){push(hit(S,a,aim,up));t.taunt=2;t.tb=a.id}
  else if(a.k==="ss"){for(const u of live(t))push(mend(u,u.max*.3));t.calm=2}
  else push(hit(S,a,aim,2.6*up)); /* 妖怪接手時的重擊 */
  return ev;
}
function assist(S,a,tid){
  const t=S[a.w],aim=target(S[other(a.w)],tid),low=live(t).slice().sort((x,y)=>x.hp/x.max-y.hp/y.max)[0];
  if(a.as==="heal"&&low.hp<low.max*.6)return {kind:"heal",on:low.id,ev:[mend(low,18)]};
  const e=hit(S,a,aim,a.as==="atk"?.62:.45);if(a.as==="def")low.guard=true;if(a.as==="up")t.up=true;
  return {kind:a.as==="heal"?"atk":a.as,on:low.id,ev:e?[e]:[]};
}
/* 回合結束：神佛的每回合回血（分出勝負就不回），雙方能量 +1 */
function end(S){const ev=[];for(const w of ["me","foe"]){const t=S[w];t.energy=Math.min(3,t.energy+1);if(t.heal&&live(S[other(w)]).length)for(const u of live(t)){const e=mend(u,u.max*t.heal/100);if(e.heal)ev.push(e)}}S.round++;return ev}
/* 影子的決定：指令、蓄力、答對與否、目標 */
function think(S,tier,rnd=Math.random){
  const t=S.foe,r=rnd();let cmd="skill",boost=0;
  if(t.energy>=3&&r<.75)cmd="ult";else if(r<.15)cmd="def";else boost=Math.min(t.energy,Math.floor(rnd()*3));
  return {cmd,boost,ok:rnd()<TIER[tier].p-LESS[level(cmd,boost)]};
}
function aimOf(S,tier,rnd=Math.random){const l=live(S.me);return (rnd()<TIER[tier].focus?l.slice().sort((a,b)=>a.hp-b.hp)[0]:l[Math.floor(rnd()*l.length)]).id}
const over=S=>!live(S.me).length||!live(S.foe).length||S.round>ROUNDS;
const result=S=>{const d=Math.round(pct(S.me)*100)-Math.round(pct(S.foe)*100)||S.me.right-S.foe.right;return d>0?"win":d<0?"lose":"draw"};
return {ROUNDS,TIER,HERO,KIND,AS,ULT,start,live,lead,pct,weak,level,begin,act,assist,end,think,aimOf,over,result};
})();
