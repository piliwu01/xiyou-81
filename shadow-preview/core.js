/* 影子挑戰 4 對 4 規則（試玩）：純計算，不碰畫面，網頁與 sim.cjs 共用。
   動作函式會立刻結算，並回傳事件清單 [{u:目標編號, dmg|heal, hp:結算後血量, weak, note}]，畫面照順序演出。 */
const Core=(()=>{
const ROUNDS=7,ATK=37,WEAK=1.3
// 答對率：易題＝p，中題 −.08，難題 −.15。focus＝影子集中攻擊血最少者的機率
const TIER={easy:{n:'輕鬆',p:.55,focus:.2},even:{n:'相當',p:.78,focus:.65},hard:{n:'挑戰',p:.92,focus:.95}}
const LESS={e:0,m:.08,h:.15}
const BEAT={金:'木',木:'土',土:'水',水:'火',火:'金'}
const U={
 wk:{n:'孫悟空',s:'悟空',img:'wukong',e:'金',hero:1,hp:95,as:'atk',skill:'如意金箍棒',ult:['七十二變','攻擊對方全體'],line:'讓俺老孫瞧瞧你的本事！'},
 bj:{n:'豬八戒',s:'八戒',img:'bajie',e:'木',hero:1,hp:115,as:'def',skill:'九齒釘耙',ult:['鐵壁招架','2 回合替全隊挨打，傷害剩 4 成'],line:'打完這場，記得請老豬吃飯！'},
 ss:{n:'沙悟淨',s:'沙僧',img:'shaseng',e:'土',hero:1,hp:105,as:'heal',skill:'降妖寶杖',ult:['捲簾護體','全隊回 30% 血，2 回合減傷'],line:'得罪了，請指教。'},
 bl:{n:'白龍馬',s:'龍馬',img:'bailongma',e:'水',hero:1,hp:100,as:'up',skill:'踏浪突襲',ult:['龍馬精神','攻擊對方全體，能量 +1'],line:'跟得上我的腳步嗎？'},
 niumo:{n:'牛魔王',s:'牛魔王',img:'niumo',e:'火',hp:110,as:'atk',skill:'混鐵重擊'},
 honghai:{n:'紅孩兒',s:'紅孩兒',img:'honghai',e:'火',hp:95,as:'atk',skill:'火尖槍'},
 baigu:{n:'白骨精',s:'白骨精',img:'baigu',e:'金',hp:100,as:'def',skill:'白骨杖'},
 tieshan:{n:'鐵扇公主',s:'鐵扇',img:'tieshan',e:'木',hp:95,as:'up',skill:'芭蕉扇'},
 huangpao:{n:'黃袍怪',s:'黃袍怪',img:'huangpao',e:'木',hp:105,as:'heal',skill:'追風刀'},
 yin:{n:'寅將軍',s:'寅將軍',img:'yin',e:'金',hp:100,as:'atk',skill:'猛虎撲擊'}}
const AS={atk:['攻','傷害較高'],def:['守','攻擊，並替血最少的人擋一擊'],heal:['補','有人血不到六成就補血'],up:['助','攻擊，並讓主角下次傷害 +25%']}
const team=(w,ks)=>({w,us:ks.map((k,i)=>({id:w+i,k,w,e:U[k].e,max:U[k].hp,hp:U[k].hp,guard:false})),energy:1,mood:1,def:false,taunt:0,tb:'',calm:0,up:false,right:0,asked:0})
const start=(a,b)=>({me:team('me',a),foe:{...team('foe',b),energy:2},round:1})
const other=w=>w==='me'?'foe':'me'
const live=t=>t.us.filter(u=>u.hp>0)
const lead=t=>live(t)[0] // 主角倒下時，由下一位接手答題
const pct=t=>t.us.reduce((a,u)=>a+u.hp,0)/t.us.reduce((a,u)=>a+u.max,0)
const weak=(a,b)=>BEAT[a.e]===b.e
function hit(S,a,t,mult){
 const T=S[t.w],tk=T.taunt>0&&T.us.find(u=>u.id===T.tb&&u.hp>0);if(tk)t=tk
 if(t.hp<=0)t=lead(T);if(!t)return null
 let d=ATK*mult*S[a.w].mood*(weak(a,t)?WEAK:1);const notes=[]
 if(tk)d*=.4
 if(T.def)d*=.6
 if(T.calm>0)d*=.85
 if(t.guard){d*=.5;t.guard=false;notes.push('擋下一半')}
 d=Math.min(t.hp,Math.max(1,Math.round(d)));t.hp-=d
 return {u:t.id,dmg:d,hp:t.hp,weak:weak(a,t),note:notes[0]}
}
const mend=(t,n)=>{n=Math.min(Math.round(n),t.max-t.hp);t.hp+=n;return {u:t.id,heal:n,hp:t.hp}}
const level=(cmd,boost)=>cmd==='def'?'e':cmd==='ult'||boost>=3?'h':'m'
// 每方回合開始：上一輪的防禦與減傷到期
function begin(S,w){const t=S[w];t.def=false;if(t.taunt>0)t.taunt--;if(t.calm>0)t.calm--}
function act(S,w,cmd,boost,ok,tid){
 const t=S[w],a=lead(t),foes=S[other(w)],aim=foes.us.find(u=>u.id===tid&&u.hp>0)||lead(foes),ev=[]
 const push=e=>e&&ev.push(e);t.asked++;if(ok)t.right++;t.mood=ok?1.15:.85
 const up=t.up?1.25:1
 if(cmd==='def'){if(ok){t.def=true;t.energy=Math.min(3,t.energy+1)}return ev}
 t.up=false
 if(cmd==='skill'){
  t.energy-=boost
  if(!ok)push(hit(S,a,aim,.5*up))
  else for(let i=0;i<=boost;i++)push(live(foes).length&&hit(S,a,aim,(i?.25:1)*up))
  return ev
 }
 t.energy=0
 if(!ok){push(hit(S,a,aim,.5*up));return ev}
 if(a.k==='wk'||a.k==='bl'){for(const f of live(foes))push(hit(S,a,f,(a.k==='wk'?1.05:.8)*up));if(a.k==='bl')t.energy=1}
 else if(a.k==='bj'){push(hit(S,a,aim,1*up));t.taunt=2;t.tb=a.id}
 else if(a.k==='ss'){for(const u of live(t))push(mend(u,u.max*.3));t.calm=2}
 else push(hit(S,a,aim,2.6*up)) // 妖怪接手時的重擊
 return ev
}
function assist(S,a,tid){
 const t=S[a.w],foes=S[other(a.w)],aim=foes.us.find(u=>u.id===tid&&u.hp>0)||lead(foes),as=U[a.k].as,ls=live(t).slice().sort((x,y)=>x.hp/x.max-y.hp/y.max)[0]
 if(as==='heal'&&ls.hp<ls.max*.6)return {kind:'heal',ev:[mend(ls,18)]}
 const e=hit(S,a,aim,as==='atk'?.62:.45)
 if(as==='def')ls.guard=true
 if(as==='up')t.up=true
 return {kind:as==='heal'?'atk':as,on:ls.id,ev:e?[e]:[]}
}
function end(S){for(const w of ['me','foe'])S[w].energy=Math.min(3,S[w].energy+1);S.round++}
// 影子的決定：指令、蓄力、答對與否、目標
function shadow(S,tier,rnd=Math.random){
 const t=S.foe,T=TIER[tier],r=rnd();let cmd='skill',boost=0
 if(t.energy>=3&&r<.75)cmd='ult';else if(r<.15)cmd='def';else boost=Math.min(t.energy,Math.floor(rnd()*3))
 return {cmd,boost,ok:rnd()<T.p-LESS[level(cmd,boost)]}
}
function aimOf(S,tier,rnd=Math.random){const l=live(S.me);return rnd()<TIER[tier].focus?l.slice().sort((a,b)=>a.hp-b.hp)[0].id:l[Math.floor(rnd()*l.length)].id}
const over=S=>!live(S.me).length||!live(S.foe).length||S.round>ROUNDS
const result=S=>{const d=Math.round(pct(S.me)*100)-Math.round(pct(S.foe)*100)||S.me.right-S.foe.right;return d>0?'win':d<0?'lose':'draw'}
return {ROUNDS,TIER,LESS,BEAT,U,AS,start,live,lead,pct,weak,level,begin,act,assist,end,shadow,aimOf,over,result}
})()
if(typeof module!=='undefined')module.exports=Core
