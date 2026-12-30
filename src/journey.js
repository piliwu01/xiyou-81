/* 使用正式題庫、錯題本與班級編隊。所有入口共用同一份進度。 */
journeyUI=(()=>{
const jr=$("jr")
let route=0,selected=[],meeting=null
const member=k=>Object.hasOwn(CH,k)?CH[k]:Object.hasOwn(BOSS,k)?BOSS[k]:fuMap.get(k)
const portrait=k=>fuMap.has(k)?fuPic(fuMap.get(k),false):member(k).img
const skill=k=>({yin:"重擊魔王 15% 血量，士氣 +1",honghai:"全體敵人各減 15% 血量",heixiong:"能量 +1，士氣 +1",wk:"重擊魔王 20% 血量",bj:"我方士氣 +2",ss:"全體敵人各減 12% 血量",bl:"能量 +1"})[k]||"重擊魔王 15% 血量"
const limit=ms=>typeof AbortSignal.timeout==="function"?AbortSignal.timeout(ms):undefined
const eligible=()=>cloudReady()&&cloud.user.role==="student"&&!!cloud.user.className
function pending(){
 const a=save.journey?.aid
 return eligible()&&a&&!a.spent&&a.cls===cloud.user.className&&member(a.id)?a:null
}
function sync(){
 persist()
 if(cloudReady())cloudSave()
}
const jrImg=src=>`<img src="${src}" alt="">`
const jrBtn=(act,label,off=false,cls="")=>`<button class="${cls}" data-act="${act}" ${off?"disabled":""}>${label}</button>`
function jrShow(title,body,bg="huaguo"){
 jr.hidden=false
 jr.style.backgroundImage=`linear-gradient(#0a152873,#071220eb 90%),url(art/bg-${bg}.webp)`
 const back=meeting?"pass":title?"home":"lobby"
 jr.innerHTML=`<div class="jwrap"><header>${jrBtn(back,meeting?"揮手道別":title?"‹ 取經奇遇":"‹ 遊戲大廳")}<span>妖丹 ${save.dan} 顆</span></header>
 <h1>${title||"取經奇遇"}</h1>${body}</div>`
 jr.scrollTop=0
 jr.querySelector("button").focus({preventScroll:true})
 const lesson=title===FEST.lamp.n?"festLamp":Object.values(FEST).some(f=>f.n===title)?"festFoe":{"心魔降臨":"journeyHeart","妖怪遠征隊":"journeyTrip","同班偶遇":"journeyPeer","影子挑戰":"journeyShadow"}[title]
 if(lesson&&!jr.inert)coach(lesson)
}
function home(){
 meeting=null
 const t=jrState().trip,a=pending(),n=jrCount()
 const card=(act,bg,pic,title,line,cta)=>jrBtn(act,`<div class="jscene" style="background-image:url(art/bg-${bg}.webp)">${pic}</div><h2>${title}</h2><p>${line}</p><b>${cta}　›</b>`,false,"jcard")
 jrShow("",`<p>西行路上，今天想去哪裡？</p><div class="jcards">
 ${festUI.card(card)}
 ${card("heart","yinwu",jrImg(jrDark(Math.min(3,Math.floor(n/5)))),"心魔降臨",`訂正錯題，解鎖暗黑造型<br>已降伏 ${Math.floor(n/5)} / 4 位心魔`,n>=20?"更換造型":"挑戰心魔")}
 ${card("trip","huoyan",(t?.ids||Object.keys(BOSS).slice(0,3)).map(k=>jrImg(fuImage(k))).join(""),"妖怪遠征隊",t?`${jrRoutes[t.r][0]} · 已答對 ${t.steps.length} / ${jrRoutes[t.r][3]} 題<br>${t.ids.map(k=>BOSS[k].n).join("、")}`:"派出 3 隻閒置妖怪<br>答對題目，帶回寶物換道具",save.journey?.notice?"查看同步通知":t?"查看遠征":"挑選隊員")}
 ${card("peer","liangjie",a?jrImg(portrait(a.id)):["ss","wk","bj"].map(k=>jrImg(CH[k].img)).join(""),"同班偶遇",a?`${esc(a.name)} 的${member(a.id).n}將助陣<br>${skill(a.id)}`:"主線過關有 20% 機會遇見同學<br>邀一位隊員幫忙下一戰",a?"查看助陣":"偶遇規則")}
 ${card("shadow","huaguo",shMine().slice(0,3).map(u=>`<img src="${u.img}" alt="" ${u.flip?'style="transform:scaleX(-1)"':""}>`).join(""),"影子挑戰",`挑戰同班同學的隊伍，4 對 4<br>${!eligible()?"登入學生帳號就能挑戰，也可以先練習":shLeft()?"今天還有 "+shLeft()+" 場有獎勵":"今天的獎勵領完了"}`,"挑選對手")}
 </div><footer>${jrBtn("map","前往取經地圖",false,"gold")}</footer>`)
}
function available(){
 return Object.entries(save.wrong).filter(([,w])=>!w.img||imgSrc(w.img))
}
function isNew(k,w){
 return ![wrongStamp(k),...(w.prior||[])].some(id=>save.wrongDone[id])
}
function heart(msg=""){
 const n=jrCount(),i=Math.floor(n/5),list=available(),skins=jrState().skins
 jrShow("心魔降臨",`<p>每訂正 5 道不同的錯題，就能降伏一位心魔。歷史訂正也算，同一題只算一次。</p>
 <div class="jgrid">${jrIds.map((k,m)=>jrBtn("skin:"+k,`${jrImg(jrDark(m))}<b>心魔${CH[k].s}</b><p>${m<i?skins[k]?"已穿戴 · 換回原貌":"穿戴暗黑造型":m===i?"訂正 "+n%5+" / 5 題":"累積 "+(m+1)*5+" 題解鎖"}</p>`,m>=i,m===i?"chosen":"")).join("")}</div>
 <p role="status">${msg||"已訂正 "+n+" / 20 題 · "+(list.length?"可訂正 "+list.length+" 題，每題可得 "+BOOK_DAN+" 顆妖丹":Object.keys(save.wrong).length?"圖片暫時無法載入，請確認題庫。":"錯題本已清空！")}</p>
 <footer>${list.length?jrBtn("correct",i<4?"迎戰心魔"+CH[jrIds[i]].s:"繼續訂正",false,"gold"):""}${jrBtn("map","前往取經地圖")}</footer>`,"yinwu")
}
async function question(fix){
 const owner=cloud.generation
 jr.hidden=true;stats=null
 await bankReady
 if(owner!==cloud.generation)return
 refreshWrongPictures()
 const list=available(),row=list.find(([k,w])=>isNew(k,w))||list[0]
 if(fix&&!row)return heart()
 if(!fix&&bankEmpty())return trip("目前沒有可練習的題目，請先載入題庫。")
 const q=fix?row[1]:draw("e"),uid=jrState().trip?.uid
 const source=fix&&!q.o&&[...EASY,...MED,...HARD,...Object.values(LORE).flat()].find(x=>x.ord&&wkey(x)===row[0])
 const ok=await ask({...q,noBook:fix,ord:q.o||source?.ord||q.ord,x:source?.x||q.x},fix?"心魔降臨・訂正錯題":"遠征途中")
 if(owner!==cloud.generation)return
 if(fix){
  const [key]=row,w=save.wrong[key]
  if(!w)return heart()
  if(!ok){w.miss++;w.at=nextWrongTime(key,w);persist();return heart("心魔還在，再試一次！")}
  const before=jrCount()
  resolveWrong(key,w);save.dan+=BOOK_DAN
  const n=jrCount(),unlock=n>before&&n%5===0
  if(unlock)jrState().skins[jrIds[n/5-1]]=true
  sync()
  heart(unlock?"已穿上暗黑"+CH[jrIds[n/5-1]].s+"造型！":n===before?"訂正成功！這題已計入過進度。":"答對了！心魔失去一層護盾。")
 }else{
  if(ok&&uid&&uid===jrState().trip?.uid)jrAdvance()
  trip(ok?"答對了！隊伍向前一步。":"答錯了，隊伍原地休息。")
 }
}
const pool=()=>Object.keys(BOSS).filter(k=>save.caught[k]&&![pickMain,...pickAllies,...(save.lastAllies||[])].includes(k))
// 登入後先確認雲端空位，再提交隊伍。等候期間不讓第二次點擊建立另一趟。
async function dispatch(){
 const generation=cloud.generation,ids=selected.slice(),r=route
 const valid=()=>ids.length===3&&ids.every(id=>pool().includes(id))
 if(jrState().trip||!valid()){selected=[];trip();return}
 const remote=cloud.owner!=null
 const render=msg=>{if(generation===cloud.generation){selected=[];trip(msg)}}
 if(remote){
  jrShow("妖怪遠征隊","<p role='status'>正在確認其他裝置的遠征進度…</p>")
  jr.inert=true
 }
 try{
  if(remote){
   if(cloud.saving)await Promise.race([cloud.saving,new Promise(done=>setTimeout(done,4000))])
   if(generation!==cloud.generation)return
   if(!cloudReady()||cloud.saving||!await cloudSave(false,limit(5000))){
    render("無法確認雲端空位，尚未派遣。請連線後再試。");return
   }
   if(generation!==cloud.generation)return
   const active=jrState().trip
   if(active){render("另一台裝置已派隊前往"+jrRoutes[active.r][0]+"，已載入該隊進度。");return}
   if(!valid()){render("編隊已更新，請重新選擇閒置妖怪。");return}
  }
  const uid=jrToken()
  jrState().trip={uid,r,ids,steps:[]}
  persist()
  if(remote){
   const ok=await cloudSave(false,limit(5000))
   if(generation!==cloud.generation)return
   if(jrState().trip?.uid!==uid){render("");return}
   if(!ok||cloud.base?.journey?.trip?.uid!==uid){
    render("隊伍已暫存在這台裝置。同步前請先別換裝置。");return
   }
  }
  render("遠征隊出發了！")
 }finally{jr.inert=false}
}
function trip(msg=""){
 const j=jrState(),t=j.trip,r=t?t.r:route,[place,item,bg,need]=jrRoutes[r]
 if(j.notice){msg=j.notice;delete j.notice;persist()}
 const hero=k=>jrImg(fuImage(k))+BOSS[k].n
 const shopBtn=jrBtn("shop","寶物兌換"+(jrGoods.some((k,i)=>jrLeft(j,i)>=JR_SWAP&&(save.items[k]||0)<PILL_MAX)?"・可換":""))
 jrShow("妖怪遠征隊",`<p role="status">${esc(msg)||"主線一般戰、錯題訂正或遠征練習，每答對一題前進一步。"}</p>
 <div class="jgrid routes">${jrRoutes.map(([p,it,b,count],i)=>jrBtn("route:"+i,`<b>${p}</b><p>${it} × ${jrLeft(j,i)}｜${count} 題</p>`,!!t,i===r?"chosen":"")).join("")}</div>
 <h2>${place} · ${item} ＋ ${need*2} 顆妖丹</h2>
 ${t?`<div class="jline">${t.ids.map(k=>`<div>${hero(k)}</div>`).join("")}</div>
 <p>${t.steps.length===need?"遠征歸來！":"途中"}　${t.steps.length} / ${need}</p>
 <footer>${t.steps.length===need?jrBtn("claim:"+t.uid,"領取寶物",false,"gold"):jrBtn("practice","遠征練習",false,"gold")+jrBtn("map","主線出戰")+jrBtn("heart","訂正錯題")}${shopBtn}</footer>`:
 `<p>${pool().length<3?"還需要 "+(3-pool().length)+" 隻閒置的主線妖怪。可以先調整編隊或去收服。":"選 3 隻未上陣的主線妖怪，歸隊前無法出戰。"}</p>
 <div class="jpool">${pool().map(k=>jrBtn("pick:"+k,hero(k),!selected.includes(k)&&selected.length===3,selected.includes(k)?"chosen":"")).join("")}</div>
 <footer>${jrBtn("send","派遣遠征　"+selected.length+" / 3",selected.length!==3,"gold")}${jrBtn("map","前往取經地圖")}${shopBtn}</footer>`}`,bg)
}
function shop(msg=""){
 const j=jrState()
 jrShow("寶物兌換",`<p role="status">${msg||"同一種寶物集滿 "+JR_SWAP+" 份，可以換 1 件戰鬥道具。"}</p>
 <div class="jgrid jshop">${jrRoutes.map(([,item],r)=>{
  const v=PILLS[jrGoods[r]],n=jrLeft(j,r),own=save.items[jrGoods[r]]||0,full=own>=PILL_MAX
  return `<div>${pillIcon(v)}<b>${v.n}</b><p>${v.d}</p><p class="jhave">${item} ${n} / ${JR_SWAP} 份<br>道具已持有 ${own} / ${PILL_MAX}</p>${jrBtn("swap:"+r,full?"已達上限":n<JR_SWAP?"還差 "+(JR_SWAP-n)+" 份":"兌換 1 件",full||n<JR_SWAP,"gold")}</div>`
 }).join("")}</div>
 <footer>${jrBtn("trip","返回遠征隊")}</footer>`,"chanyuan")
}
function peer(){
 const a=pending(),ids=meeting?.team||(a?[a.id]:[])
 jrShow("同班偶遇",`<h2>${meeting?esc(meeting.name)+"一行人來了！":a?esc(a.name)+" 的隊員已就位":"西行路上，與同學並肩作戰"}</h2>
 <div class="jgrid ${ids.length===1?"solo":""}">${ids.map(k=>jrBtn("invite:"+k,jrImg(portrait(k))+`<b>${member(k).n}</b><p>${skill(k)}</p>`,!!a)).join("")}</div>
 <p>${meeting?"點選一位隊員，或揮手道別。":a?"已邀請隊員。":"學生登入後，每次主線過關有 20% 機會遇到同班同學上次儲存的隊伍，對方不用在線。"}<br>受邀隊員在下一場普通主線開場助陣一次。試煉和鎮妖塔不消耗助陣。</p>
 <footer>${meeting?jrBtn("pass","揮手道別"):jrBtn("map","前往取經地圖",false,"gold")}</footer>`,"liangjie")
}
async function meet(){
 if(!eligible()||pending()||Math.random()>=.2)return false
 const generation=cloud.generation
 try{
  const result=await api("/class/encounter",{method:"POST",body:{previous:jrState().aid?.name||""},signal:limit(3500)})
  if(generation!==cloud.generation||!eligible()||pending()||!result.peer)return false
  const team=result.peer.team.filter(k=>member(k))
  if(!team.length)return false
  meeting={name:result.peer.name,team,generation}
  peer();return true
 }catch{return false}
}
async function assist(){
 const a=pending()
 if(!a||stage.tower||stage.trial)return
 const {name,id,uid}=a,token=jrToken(),generation=cloud.generation
 // 先以既有版本檢查提交消耗紀錄，同一邀請只有先成功的裝置可出招。
 if(cloud.saving)await Promise.race([cloud.saving,new Promise(r=>setTimeout(r,3000))])
 if(cloud.saving||navigator.onLine===false)return
 if(generation!==cloud.generation||pending()?.uid!==uid)return
 jrState().aid.spent=token;persist()
 if(!await cloudSave(false,limit(4000))||generation!==cloud.generation||cloud.base?.journey?.aid?.spent!==token){
  if(generation===cloud.generation&&jrState().aid?.spent===token){
   delete jrState().aid.spent;persist()
  }
  return
 }
 const tag=document.createElement("div")
 tag.id="jr-help"
 if(!Object.hasOwn(CH,id))tag.className="jr-mon"
 tag.innerHTML=jrImg(portrait(id))+`<div>${esc(name)} 的${member(id).n}助陣！<br>${skill(id)}</div>`
 document.body.append(tag)
 if(id==="yin"||id==="heixiong")setMorale(1)
 if(id==="bj")setMorale(2)
 else if(id==="bl"||id==="heixiong")energy=Math.min(3,energy+1)
 else for(const f of foes.filter(f=>f.hp>1&&(id==="ss"||id==="honghai"||f===bossOf()))){
  const d=Math.min(f.hp-1,Math.round(f.max*(id==="ss" ? 0.12 : id==="wk" ? 0.2 : 0.15)))
  f.hp-=d;floatNum(f,d)
 }
 update();await sleep(1900);tag.remove()
}
function map(){
 meeting=null;jr.hidden=true;openMap()
}
$("jr-map").onclick=()=>{$("map").classList.remove("on");home()}
jr.onclick=e=>{
 const b=e.target.closest("button")
 if(!b||b.disabled||jr.hidden)return
 const [act,k]=b.dataset.act.split(":"),j=jrState()
 if(act.startsWith("sh-"))return shadowUI.click(act,k)
 if(act.startsWith("fs-"))return festUI.click(act,k)
 shadowUI.cancel()
 switch(act){
 case "shadow":shadowUI.open();break
 case "fest":festUI.open();break
 case "home":home();break
 case "map":case "pass":map();break
 case "lobby":jr.hidden=true;openLobby();break
 case "heart":refreshWrongPictures();heart();break
 case "skin":if(jrUnlocked(k)){j.skins[k]=!j.skins[k];sync();heart()}break
 case "correct":question(true);break
 case "practice":if(j.trip)question(false);else trip();break
 case "trip":selected=[];trip();break
 case "route":route=+k;trip();break
 case "pick":{
  const y=jr.scrollTop
  selected=selected.includes(k)?selected.filter(id=>id!==k):[...selected,k]
  trip();jr.scrollTop=y;break
 }
 case "send":dispatch();break
 case "claim":{
  if(j.trip?.uid!==k){trip();break}
  const item=jrRoutes[j.trip.r][1],n=jrClaim()
  if(n){sync();trip("帶回"+item+"和 "+n+" 顆妖丹，隊員已歸隊！")}
  break
 }
 case "shop":shop();break
 case "swap":{
  const v=PILLS[jrGoods[+k]]
  if(jrSwap(+k)){sync();shop("用 "+JR_SWAP+" 份"+jrRoutes[+k][1]+"換到 1 件"+v.n+"！戰鬥時從「道具・戰術」使用。")}else shop()
  break
 }
 case "peer":peer();break
 case "invite":
  if(!meeting||meeting.generation!==cloud.generation||pending()||!meeting.team.includes(k)){map();break}
  j.aid={name:meeting.name,id:k,seq:(j.aid?.seq||0)+1,uid:jrToken(),cls:cloud.user.className}
  sync();map();break
 }
}
function status(){
 const t=save.journey?.trip,ready=t&&t.steps.length===jrRoutes[t.r][3],a=pending()
 $("jr-dot").hidden=!ready&&!a&&!save.journey?.notice&&!festUI.dot()
 $("jr-map").textContent=save.journey?.notice?"奇遇・通知":ready?"奇遇・領獎":a?"奇遇・助陣":festUI.dot()?"奇遇・節慶":"取經奇遇"
}
function teamNote(){
 const a=pending(),t=save.journey?.trip
 const help=a&&!stage.tower&&!stage.trial?"<br>同班助陣　"+esc(a.name)+" 的"+member(a.id).n+"・"+skill(a.id):""
 return help+(t?"<br>遠征中　"+t.ids.map(k=>BOSS[k].n).join("、")+"（"+t.steps.length+" / "+jrRoutes[t.r][3]+"）":"")
}
return {show:jrShow,btn:jrBtn,home,meet,assist,status,teamNote}
})()
