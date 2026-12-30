/* 神兵進度只存數字、索引與週紀錄。獎勵累計，鍛造支出依實際階級推算。 */
relic=(()=>{
/*CATALOG*/
paths[0][3]='剩 1 面盾時重擊追加 38 點，無盾時每兩次答對再暴擊。'
paths[5][3]='答對回復主角攻擊力的 25%，滿血時追加 12 點。'
paths[7][3]='每次答對削盾 1 面，無盾時追加 16 點。'
paths[10][3]='答對落雷追加 12 點，連鎖擊倒另一隻小妖時再追加 12 點。'
cards[9][1]='每次答對額外拆除 1 面盾'
cards[6][1]='擊倒敵人回復主角 22 點生命'
weeks[0][1]='回合結束時雙方各受 4 點灼傷，保留最後 1 點生命'
weeks[3][1]='有空位時增援一隻小妖，勝利多得 3 玄鐵'
const keys=['wk','bj','ss','bl'],num=v=>Number.isSafeInteger(v)&&v>=0?v:0
const list=(a,n)=>Array.from({length:n},(_,i)=>num(a?.[i]))
const valid=(a,n)=>Array.isArray(a)?a.filter(j=>Number.isInteger(j)&&j>=0&&j<n):[]
const union=(a,b)=>[...new Set([...a,...b])]
const levelCost=lv=>cost.slice(0,lv).reduce((a,c)=>a.map((v,i)=>v+c[i]),[0,0,0])
function balance(s){return s.lv.reduce((a,l)=>a.map((n,j)=>n-levelCost(l)[j]),s.total.slice())}
function clean(t={}){
 t=t||{}
 const w=week(),weeks={},record=t.run||{}
 for(const k of [w,w-1]){
 const a=t.weeks?.[k]||{}
 weeks[k]={best:num(a.best),right:num(a.right),asked:num(a.asked)}
 }
 const s={total:list(t.total,3),lv:list(t.lv,4).map(x=>Math.min(x,4)),p:list(t.p,4).map(x=>x%3),edit:list(t.edit,4),
 energy:num(t.energy)%12,at:num(t.at),gear:num(t.gear),runes:valid(t.runes,3),skins:valid(t.skins,5),book:valid(t.book,5),seen:valid(t.seen,12),fixed:num(t.fixed),claimed:num(t.claimed),weeks,
 run:{week:w,at:num(record.at),floor:1,hp:100,chain:0,hits:0,c:[],shield:0}}
 s.rune=s.runes.includes(t.rune)?t.rune:-1;s.skin=s.skins.includes(t.skin)?t.skin:-1
 if(record.week===w)Object.assign(s.run,{floor:Math.max(1,num(record.floor)),hp:Math.min(100,num(record.hp)||100),chain:num(record.chain),hits:num(record.hits),shield:Math.min(300,num(record.shield)),c:valid(record.c,12).slice(0,32),blessing:num(record.blessing)})
 return s
}
function data(){return save.relic=clean(save.relic)}
const addDelta=(a,b,o)=>o==null?Math.max(a,b):Math.max(a,b,a+b-o)
function merge(remote,local,base,repeated=0){
 if(!remote||!local)return clean(local||remote)
 const a=clean(remote),b=clean(local),o=base?clean(base):null,t=clean(a)
 t.total=a.total.map((v,j)=>Math.max(v,b.total[j],addDelta(v,b.total[j],o?.total[j])-(j===1?repeated:0)))
 t.claimed=Math.max(a.claimed,b.claimed)
 if(a.claimed&&a.claimed===b.claimed&&o&&o.claimed!==a.claimed)t.total[2]=Math.max(a.total[2],b.total[2],t.total[2]-3)
 t.fixed=Math.max(a.fixed,b.fixed,addDelta(a.fixed,b.fixed,o?.fixed)-repeated)
 for(const k of ['book','seen','skins','runes'])t[k]=union(a[k],b[k])
 for(let h=0;h<4;h++){
 if(b.edit[h]>a.edit[h]){t.edit[h]=b.edit[h];t.p[h]=b.p[h]}
 while(t.lv[h]<b.lv[h]&&balance(t).every((v,i)=>v>=cost[t.lv[h]][i]))t.lv[h]++
 }
 if(b.at>a.at){t.at=b.at;t.energy=b.energy}
 if(b.gear>a.gear){t.gear=b.gear;t.skin=b.skin;t.rune=b.rune}
 if(b.run.at>a.run.at)t.run=b.run
 for(const k in t.weeks){
 t.weeks[k].best=Math.max(a.weeks[k].best,b.weeks[k].best)
 for(const f of ['right','asked'])t.weeks[k][f]=addDelta(a.weeks[k][f],b.weeks[k][f],o?.weeks[k][f])
 }
 return t
}
function correct(){let s=data();s.fixed++;s.total[1]++}
const canForge=()=>!!sealOf(1),canEnter=()=>!!save.cleared[32]
const el=id=>document.getElementById(id),host=document.createElement('div')
host.id='relic-host';document.body.append(host)
const root=host.attachShadow({mode:'open'})
root.innerHTML=`<style>${/*STYLE*/}</style><style>
:host{position:fixed;inset:0;z-index:99990;background:transparent;pointer-events:none}
:host:before,.home:before{display:none}
#forge{position:absolute;inset:0;overflow:auto;pointer-events:auto;background:#130d1a url(art/relic/hall.webp) center/cover}
#forge[hidden]{display:none}
#forge .stage{display:block;position:absolute;height:auto;inset:0;transform:none;background:none}
#forge .home{position:relative;min-height:100%;height:auto}
#forge .panel{background:#171223f5}
@media(max-width:740px){#forge .stage{position:relative;height:245px}#forge{background-position:center top;background-size:auto 470px;background-repeat:no-repeat}}
@media(min-width:741px) and (max-width:1000px) and (orientation:portrait){#forge .stage{position:relative;height:100%}}
dialog{pointer-events:auto}
.lesson{max-width:480px;margin:auto}
.lesson img{width:clamp(64px,13vh,114px);aspect-ratio:2/3;border:1px solid #d6a957;border-radius:8px;box-shadow:0 3px 18px #0007}
dialog .lesson p{text-align:left;font-size:17px;line-height:1.7;margin:12px 0 18px}
.lesson footer{gap:6px;padding-inline:0;flex-wrap:wrap}
.lesson footer button{white-space:nowrap}
.lesson small,.first-choice{color:#ffe2a5}
dialog .first-choice{margin:0 auto 12px;max-width:32em;font-size:15px;line-height:1.55}
@media(max-height:520px){.lesson img{float:left;margin:0 14px 6px 0}.lesson footer{clear:both}}dialog .track .arm{width:60px}dialog p{text-align:center}
dialog .rankline{display:flex;justify-content:space-between;padding:8px;border-bottom:1px solid #554553}
#flash{position:absolute;top:18%;left:50%;transform:translateX(-50%);background:#1b1025ed;padding:8px 18px;border:1px solid #daa343;z-index:10;text-align:center}
#flash:empty{display:none}
.arm{pointer-events:none}
.awake{z-index:30}
</style><svg width="0" height="0" style="position:absolute"><defs><filter id="lightkey" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 1.7 1.7 1.7 1 -1.15"/></filter></defs></svg><section id="forge" hidden></section><div id="animations"></div><dialog></dialog><div id="flash"></div>`
const pane=root.querySelector('#forge'),dlg=root.querySelector('dialog'),app=root.querySelector('#animations')
const $=sel=>sel==='.fight'?inBattle:root.querySelector(sel)
const FX=Object.fromEntries(Object.entries(PIXEL_ART).map(([k,v])=>[k,[12,v[0]]]))
const A=new Proxy({},{get(_,k){return 'art/'+(k==='arms'?'relic/arms':FX[k]?'pixelfx/'+k:k.replace(/^(px|atk|wind|av)/,'$1-'))+'.webp'}})
const img=(k,c='')=>`<img alt="" class="${c}" src="${A[k]}">`
/*PACE*/
const db={mute:false,sfx:72,amb:22}
try{const opts=JSON.parse(localStorage.getItem('xy-relic-sound'));if(opts){db.mute=!!opts.mute;for(const k of ['amb','sfx'])db[k]=Math.min(100,num(opts[k]))}}catch{}
let SAMPLES={},loading
function loadSound(){
 if(window.XYRelicSamples){SAMPLES=window.XYRelicSamples;return Promise.resolve(true)}
 if(!loading)loading=new Promise(resolve=>{
 const script=document.createElement('script');script.src='art/relic/samples.js'
 script.onload=()=>{SAMPLES=window.XYRelicSamples||{};resolve(!!SAMPLES.fire)}
 script.onerror=()=>{loading=null;resolve(false)}
 document.head.append(script)
 })
 return loading
}
/*SOUND*/
/*ART*/
const btn=(label,op,cl='',disabled=false)=>`<button type="button" class="${cl}" data-op="${op}" ${disabled?'disabled':''}>${label}</button>`
let flashTimer,selected=0,fromTeam=false,cardResolve,ranking,request=0
function flash(msg){let box=$('#flash');box.textContent=msg;clearTimeout(flashTimer);flashTimer=setTimeout(()=>box.textContent='',2100)}
function modal(title,html,lock=false){
 dlg.innerHTML=(lock?'':btn('✕','close','x'))+`<h2>${title}</h2>${html}`
 dlg.oncancel=e=>{if(lock)e.preventDefault()}
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;gains()
}
function close(){dlg.close();dlg.replaceChildren();gains()}
dlg.addEventListener('close',()=>{if(!dlg.open){if($('.mixer'))silence();dlg.replaceChildren();gains()}})
const wallet=m=>m.map((n,j)=>`<span class="mat m${j}">${mats[j]} <b>${n}</b></span>`).join(' ')
function entry(id){
 const h=keys.indexOf(id),s=data(),lv=s.lv[h]
 return `<button type="button" class="pt-back relic-equip" data-relic="${h}">神兵　${tiers[lv]}・${lv<2?base[h]:paths[h*3+s.p[h]][1]} ▸</button>`
}
const lessons={forge:['relicForge','relicPaths','relicPower'],temple:['relicTemple','relicRank']}
const lessonArt={relicForge:'tempest',relicPaths:'clone',relicPower:'thunder',relicTemple:'guardians',relicRank:'lotus'}
const needsGuide=k=>!save.tut.featskip&&!save.tut[k]
function guide(group,index=0){
 const pages=lessons[group],k=pages[index],entry=TUT[k],last=index===pages.length-1
 modal(entry.t,`<div class="lesson">${img('relic/cards/'+lessonArt[k])}
 <p>${esc(entry.d)}</p><small>新手教學　${index+1} / ${pages.length}</small>
 <footer>${last?'':btn('跳過教學','finish:'+group)}${index?btn('上一步','guide:'+group+':'+(index-1)):''}${btn(last?(group==='forge'?'進入兜率宮':'查看試煉'):'下一步',last?'finish:'+group:'guide:'+group+':'+(index+1),'gold')}</footer></div>`,true)
 $('.lesson .gold').focus({preventScroll:true})
}
function forge(h=0,team=false){
 if(inBattle)return
 if(!canForge())return modal('兜率宮','<p>第一卷試煉通過後，太上老君就會為你開爐。闖關答對的玄鐵與訂正取得的靈火會先保留。</p>')
 selected=h;fromTeam=team;loadSound().then(ok=>{if(ok&&!pane.hidden)gains()});pane.hidden=false
 close();drawForge();samplePace()
 if(needsGuide('relicForge'))guide('forge')
}
function drawForge(){
 const s=data(),h=selected,i=h*3+s.p[h],lv=s.lv[h],p=paths[i],bill=cost[lv],m=balance(s)
 pane.innerHTML=`<div class="home"><header><div class="brand">兜率宮・神兵覺醒</div><nav>${btn('試聽','studio')+btn('神兵譜','book')+btn('玩法','help')+btn(fromTeam?'返回編隊':'返回大廳','exit')}</nav></header>
 <div class="forge"><aside><h3>選擇主角</h3>${heroes.map((v,j)=>btn(img('av'+ids[j])+`<div>${v}<small>${base[j]}</small></div>`,'hero:'+j,h===j?'on':'')).join('')}</aside>
 <section class="stage"><h1>兜率宮</h1><em>太上老君・八卦爐</em><div class="sparks"></div>${img('px'+ids[h],'hero')}${arm(i,'float',lv,s.skin)}</section>
 <article class="panel"><div class="item">${arm(i,'',lv,s.skin)}<div><em>${tiers[lv]}　${'◆'.repeat(lv+1)}${'◇'.repeat(4-lv)}</em><h2>${lv<2?base[h]:p[1]}</h2></div></div>
 <div class="row">${paths.slice(h*3,h*3+3).map((a,j)=>btn(a[0]+'流','path:'+j,s.p[h]===j?'on':'')).join('')}</div>
 <p>${lv<2?'仙品啟用・':''}${p[3]}</p><div class="line">覺醒技　<b>${p[2]}</b> ${btn('預覽','show','preview')}</div>
 ${btn('鑲嵌符文　'+(s.rune<0?'未鑲嵌':runes[s.rune][0]),'socket','wide')}
 <div class="wallet">${wallet(m)}</div>
 ${bill?btn('鍛至'+tiers[lv]+'　'+bill.map((v,j)=>v?mats[j]+v:'').join(' '),'upgrade','gold wide'):btn('已達混沌・選擇外觀','book','wide')}
 <small>流派隨主角自動裝備，切換不花材料。</small></article></div>
 <footer>${img('sf-laojun')}<div class="talk"><b>太上老君</b><br>答對得玄鐵，訂正得靈火，擊敗魔王收神石。</div>${btn('返回'+(fromTeam?'編隊':'大廳'),'exit','gold')}</footer></div>`
 gains()
}
function upgrade(){
 let s=data(),h=selected,bill=cost[s.lv[h]]
 if(!canForge()||!bill)return
 if(balance(s).some((v,j)=>v<bill[j]))return flash('材料不足，闖關或訂正錯題後再來。')
 s.lv[h]++;persist();sound('forge');drawForge()
 modal('八卦爐開・'+tiers[s.lv[h]],arm(h*3+s.p[h],'reveal',s.lv[h],s.skin)+`<p>${['','主角攻擊 +4','三種流派啟用','可鑲嵌符文','解鎖神兵覺醒'][s.lv[h]]}</p>`+btn('收下神兵','close','gold'))
}
function studio(){
 modal('神兵試聽',`<div class="mixer">${[['sfx','出招音量'],['amb','爐火音量']].map(([k,n])=>`<label>${n}<input type="range" min="0" max="100" value="${db[k]}" data-volume="${k}"><output>${db[k]}%</output></label>`).join('')}
 <div class="row">${btn(db.mute?'解除靜音':'靜音','mute')+btn('停止試聽','stop')}</div>
 <div class="row">${heroes.map((n,j)=>btn(n,'studio:'+j,selected===j?'on':'')).join('')}</div>
 ${[0,1,2].map(j=>{let i=selected*3+j;return `<div class="track">${arm(i,'',4,-1)}<div><b>${paths[i][1]}</b><small>${paths[i][2]}</small></div>${btn('出招','sound:'+i)+btn('覺醒','listen:'+i,'on')}</div>`}).join('')}</div>`)
}
function book(){
 const s=data()
 modal('神兵譜・'+s.seen.length+' / 12',`<div class="grid">${paths.map((p,i)=>btn(arm(i,'',4,s.skin)+p[1]+`<small>${p[2]}</small>`,'view:'+i,s.seen.includes(i)?'on':'')).join('')}</div><h3>每週限定外觀</h3>${btn('原色','skin:-1')+weeks.map(([n],j)=>btn(n,'skin:'+j,'',!s.skins.includes(j))).join('')}<h3>隱藏合技</h3>${combos.map(([n,d],j)=>`<p>${cards[j*2][0]} ＋ ${cards[j*2+1][0]}　${s.book.includes(j)?n+'・'+d:'尚未悟得'}</p>`).join('')}`)
}

function temple(){
 const s=data(),w=week(),run=s.run,f=run.floor,[n,d]=weeks[w%5],open=canEnter()
 if(open&&needsGuide('relicTemple'))return guide('temple')
 modal('大雷音寺・無盡試煉',`<div class="banner" style="background-image:linear-gradient(#14102b33,#110c20ef),url(art/bg-lingshan.webp)"><h2>${n}</h2>${d}</div><p>每週一換局・本週最高 ${s.weeks[w].best} 層</p>
 <p>${open?`第 ${f} 層　主角生命 ${run.hp}%　造化 ${run.c.length} 項<br>每 5 層守關、每 10 層雙魔王。過第 5 層收藏外觀。<br>通關自動暫存，戰敗或中途返回大廳都從第一層重來。`:'通過第 32 關「天竺國」完成八十一難後開放。'}</p>
 ${btn('新手教學','guide:temple')+btn('班級風雲榜','rank')+btn('挑戰第 '+f+' 層','go','gold',!open)}`)
}
// 每層的對手與倍率。守關層：逢 5 單一魔王（倍率從 1.15 起），逢 10 雙魔王（從 .5 起），一般層從 .68 起，每層 +.045。
// 2026-12-30 使用者決定：原本守關一律 1.15，且逢 5 也會照鎮妖塔出雙魔王，第 5 層就卡關。
function floorStage(f,w=week()){
 const st=towerStage((f-1)%20+1),duo=f%10===0
 // 沿用正式戰場與出題流程，獨立關卡識別碼，禁止領取鎮妖塔獎勵。
 Object.assign(st,{temple:true,id:'temple-'+f,week:w,floor:f,rules:[],dan:0,name:'大雷音寺・第 '+f+' 層',mult:(duo?.5:f%5===0?1.15:.68)+.045*(f-1)})
 if(duo&&!st.boss2){st.boss2=st.boss==='niumo'?'honghai':'niumo';st.partner=[];st.mini=[];st.iname=''}
 if(f%10===5){st.boss2=st.partner=undefined;st.iname=''}
 if(w%5===3&&!st.boss2&&!st.partner?.length&&st.mini.length<3)st.mini.push(Object.keys(MINI)[0])
 return st
}
async function go(){
 if(!canEnter()||inBattle)return
 const s=data(),f=s.run.floor,w=s.run.week
 if(f%5===3&&s.run.blessing!==f)return modal('雲間奇遇・老君贈禮',img('sf-laojun','prize')+'<p>選一份補給，本層只領一次。</p>'+btn('仙桃・回復 35%','peach')+btn('靈火 ×2','fire')+btn('隨機造化','gift'))
 close();await bankReady
 if(bankEmpty()){await noBank();return}
 if(!canEnter()||w!==week()||data().run.floor!==f)return temple()
 const st=floorStage(f,w)
 leaveLobby();stage=st;el('stage').style.backgroundImage='url('+st.bg+')';openTeam()
}
async function rank(){
 const seq=++request
 if(!cloudReady())return modal('班級風雲榜','<p>登入學校帳號後即可查看班級排行。</p>')
 modal('班級風雲榜','正在同步同班紀錄…')
 try{
 let cls=''
 if(cloud.user.role==='teacher'){
 const a=(await api('/admin/classes')).classes
 if(!dlg.open||seq!==request)return
 if(!a.length)return modal('班級風雲榜','尚無班級')
 ranking={classes:a};return modal('選擇班級',a.map((x,j)=>btn(esc(x.class_name),'class:'+j)).join(''))
 }
 if(!await cloudSave())throw Error('請稍後重試')
 await fetchRanks(cls,seq)
 }catch{if(seq===request&&dlg.open)modal('班級風雲榜','目前無法同步，請稍後再試。')}
}
async function fetchRanks(cls,seq){
 try{
 const res=await api('/class/relic?class='+encodeURIComponent(cls))
 if(seq!==request||!dlg.open)return
 ranking=res;showRanks(0)
 }catch{if(seq===request&&dlg.open)modal('班級風雲榜','無法讀取班級紀錄。')}
}
function showRanks(j){
 let rows=ranking.list.filter(x=>x.values[j]!=null).sort((a,b)=>b.values[j]-a.values[j]),pos=0
 modal('班級風雲榜', ['本週層數','正確率 %','較上週進步','圖鑑','訂正'].map((v,i)=>btn(v,'tab:'+i,i===j?'on':'')).join('')+
 `<p>全班本週大雷音寺答對 ${ranking.sum} / 1000 題</p>${ranking.sum>=1000&&cloud.user?.role==='student'&&data().claimed!==ranking.week?btn('共修寶箱・神石 +3','treasure','gold'):''}<small>正確率需答滿 10 題，圖鑑與訂正累計。</small>`+
 (rows.map((x,i)=>{if(!i||x.values[j]!==rows[i-1].values[j])pos=i+1;return `<div class="rankline"><span>${pos}　${esc(x.name)}${x.me?'（我）':''}</span><b>${x.values[j]}</b></div>`}).join('')||'<p>還沒有符合條件的成績。</p>'))
}
function start(){
 samplePace();loadSound()
 const s=data(),h=keys.indexOf(pickMain),run=stage.temple?s.run:null
 if(stage.tower&&!run){stats.relic=null;hud();return}
 const lv=canForge()?s.lv[h]:0,i=h*3+s.p[h]
 stats.relic={i,h,lv,path:lv>=2?i:-1,skin:s.skin,rune:lv>=3?s.rune:-1,chain:run?.chain||0,c:run?.c.slice()||[],hits:run?.hits||0,shield:run?.shield||0,rule:run?run.week%5:-1,earned:[0,0,0],ret:0}
 if(lv)main.atk+=4
 if(run)main.hp=Math.max(1,Math.round(main.max*run.hp/100))
 hud()
}
function hud(){
 const bar=el('relic-bar'),b=stats?.relic
 bar.hidden=!inBattle||!b
 if(bar.hidden)return
 const row=el('tac-row');if(row)row.outerHTML=tacRow()
 bar.textContent=`${b.lv>=2?paths[b.i][0]+'流':'玄鐵 +'+b.earned[0]} ・連對 ${b.chain}${b.lv===4?' ・覺醒 '+Math.max(b.chain%10*10,Math.floor((save.relic?.energy||0)*100/12))+'%':''}${b.shield?' ・盾 '+b.shield:''}`
}
// 隊伍欄「戰術」那一列後面的造化加成（放戰場上會蓋住角色與血量牌）。
function gain(){
 const b=inBattle&&stats?.relic,line=b?gainLine(b):[]
 return line.length?`<div class="rl-gain"><b>造化</b>${line.map(([n,v])=>`<span>${n} <i>${v}</i></span>`).join('')}</div>`:''
}
// 造化的加成數值。出招結算、戰場顯示、加成狀態都讀這裡，數字才不會對不上。
function power(b){
 const has=j=>count(b,j),combo=j=>has(j*2)&&has(j*2+1)
 return {hit:has(1)*8+has(5)*10+(combo(2)?25:0)+(combo(3)?12:0),burst:has(8)*28,clone:(7+has(10)*6)*(combo(0)?2:1),
 heal:has(7)*6+(combo(3)?12:0),shield:has(2)*4,back:has(3)*10+(combo(1)?15:0),cut:has(11)*3,flat:combo(1)?4:0,chip:has(9),kill:has(6)*22,
 ice:combo(4)?3:has(4)?4:0}
}
function gainLine(b){
 if(!b.c.length)return []
 const p=power(b),n=clones(b)
 return [['追擊',p.hit,'+'],['分身',n&&n*p.clone,'+'],['每 3 題',p.burst,'+'],['回血',p.heal,'+'],['得盾',p.shield,'+'],['反震',p.back,''],['減傷',n*p.cut+p.flat,''],['破盾',p.chip,'+'],['擊倒回血',p.kill,'+'],['冰封',p.ice&&`每 ${p.ice} 題`,'']]
 .filter(x=>x[1]).map(([k,v,s])=>[k,s+v])
}
// 「查看加成狀態」裡的神兵造化一欄。鎮妖塔、影子挑戰沒有神兵，不顯示。
function buffs(){
 const b=stats?.relic;if(!b)return null
 const p=power(b),n=clones(b)
 const text=[k=>`多 ${k} 隻分身，目前共 ${n} 隻（最多 5 隻），每次答對合計追擊 ${n*p.clone} 點`,k=>`每次答對追擊 +${8*k}`,k=>`每次答對得盾 +${4*k}（選到時已先得盾）`,k=>`主角受擊反彈 ${10*k} 點`,
 ()=>'每 4 次答對冰封敵人一回合',k=>`每次答對落雷追擊 +${10*k}`,k=>`每擊倒一隻敵人，主角回復 ${22*k} 點`,k=>`每次答對主角回復 ${6*k} 點`,k=>`每 3 次答對追擊 +${28*k}`,k=>`每次答對多拆 ${k} 面盾`,k=>`每隻分身追擊 +${6*k}（目前 ${n} 隻）`,k=>`主角受擊減傷 ${3*n*k} 點（每隻分身 ${3*k}，目前 ${n} 隻）`]
 const rows=[]
 if(b.lv)rows.push([tiers[b.lv]+'神兵','主角攻擊 +4（已算進攻擊力）'+(b.path>=0?`；${paths[b.path][0]}流：${paths[b.path][3]}`:'')])
 if(b.rune>=0)rows.push([runes[b.rune][0]+'符文',runes[b.rune][1]])
 for(const j of [...new Set(b.c)])rows.push([cards[j][0]+(count(b,j)>1?' ×'+count(b,j):''),text[j](count(b,j))])
 combos.forEach(([name,d],j)=>{if(b.c.includes(j*2)&&b.c.includes(j*2+1))rows.push(['合技・'+name,`<em>${d}</em>`])})
 if(!b.c.length)rows.push(['還沒有造化','連對 3 題可選一張，連對 7 題選金色造化。','dim'])
 return {title:`神兵造化（${b.c.length} 項）`,rows}
}
function choose(b,gold){
 const options=shuffle(cards.map((_,j)=>j).filter(i=>!b.c.includes(i)))
 let pair=options.find(j=>j<10&&b.c.includes(j^1))
 if(pair!=null)options.splice(options.indexOf(pair),1),options.unshift(pair)
 if(options.length<3)options.push(...shuffle([1,2,3,5,7]).filter(j=>!options.includes(j)))
 const picks=options.slice(0,3),hint=gold?'relicGold':'relicChoice'
 return new Promise(resolve=>{
 const pick=j=>{
 if(!picks.includes(j)||!cardResolve)return
 if(needsGuide(hint))save.tut[hint]=1
 cardResolve=null;close();sound('rune')
 const gain=gold&&j!==4&&j!==6?2:1
 for(let k=0;k<gain;k++){if(b.c.length>=32)b.c.shift();b.c.push(j)}
 if(j===2)b.shield+=24*gain
 if(gold&&gain===1)b.shield+=30
 const s=data(),pair=j>>1
 if(j<10&&b.c.includes(j^1)){s.book=union(s.book,[pair]);flash('悟得 '+combos[pair][0]+'・'+combos[pair][1])}
 persist();hud();resolve()
 }
 cardResolve=pick
 if(FAST){pick(picks[0]);return}
 sound('flip');if(gold)sound('rare')
 modal(gold?'金色造化・三選一':'神兵造化・三選一',`${needsGuide(hint)?`<p class="first-choice">${esc(TUT[hint].d)}</p>`:''}<div class="grid choices">${picks.map(j=>btn(img('relic/cards/'+cards[j][2])+`<h3>${cards[j][0]}</h3>${cards[j][1]}${gold?([4,6].includes(j)?' ＋盾 30':' ×2'):''}<small>${j<10&&b.c.includes(j^1)?'合技・'+combos[j>>1][0]:'選擇造化'}</small>`,'card:'+j)).join('')}</div>`,true)
 })
}
const count=(b,j)=>b.c.filter(x=>x===j).length
const clones=b=>Math.min(5,(b.path===1?Math.min(3,Math.floor(b.hits/2)):0)+count(b,0)+(b.rule===2?1:0))
function protect(p,d){
 const b=stats?.relic
 if(!b||!inBattle||d<=0)return d
 if(b.path===8)d=Math.ceil(d/2)
 if(p!==main)return d
 const q=power(b),reflect=(b.path===3?d:0)+q.back
 b.ret+=reflect
 d=Math.max(0,d-clones(b)*q.cut-q.flat)
 let absorb=Math.min(b.shield,d);d-=absorb;b.shield-=absorb
 if(d>=p.hp&&b.path===8&&!b.rescue){b.rescue=true;p.hp=Math.min(p.max,60);d=0;bubble(p,'羅漢護體')}
 hud();return d
}
function reflect(f){
 const b=stats?.relic
 if(!b?.ret)return
 const v=Math.min(Math.max(0,f.hp-1),b.ret);b.ret=0
 if(v){f.hp-=v;floatNum(f,'反震 −'+v);update()}
}
async function answer(ok,q){
 const b=stats?.relic
 if(!inBattle||!b||q.noBook||fuBusy)return
 samplePace()
 if(!ok){b.chain=0;sound('miss');hud();return}
 const s=data(),iron=q.drawLevel==='h'?2:1
 b.earned[0]+=iron;s.total[0]+=iron
 const c=++b.chain,n=++b.hits,p=b.path,step=(c-1)%10+1
 const awake=b.lv===4&&(++s.energy>=12||step===10)
 if(awake)s.energy=0
 s.at=Math.max(Date.now(),s.at+1)
 if(step===5){
 const j=[0,1,2].find(k=>!s.runes.includes(k))??(n%3)
 const fresh=!s.runes.includes(j),use=b.rune<0
 s.runes=union(s.runes,[j]);if(use)b.rune=j // 自己鑲好的符文整場不換
 if(fresh||use){flash((use?'神兵共鳴・':'收藏・')+runes[j][0]+'符文');sound('rune')}
 }
 persist();hud()
 if(step===3||step===7)await choose(b,step===7)
 if(!inBattle||stats.relic!==b)return
 let foe=foes[target]?.hp>0?foes[target]:foes.find(f=>f.hp>0)
 if(!foe||main.hp<=0)return
 if(awake){
 if(!FAST&&!RM){samplePace(3050);cinema(b.i,b.skin);await new Promise(done=>setTimeout(done,3000))}
 else mix(score(b.i,true))
 }else if(p>=0)mix(score(b.i,false));else sound('answer')
 const g=power(b)
 let damage=g.hit+(n%3===0?g.burst:0),heal=g.heal
 const copies=clones(b)
 damage+=copies*g.clone
 if(copies&&!FAST&&!RM)for(let j=0;j<copies;j++){
 const x=new Image();x.src=main.img;x.className='rl-copy';x.style.bottom=(12+j*7)+'%';el('stage').append(x)
 x.animate([{right:'15%',opacity:0},{opacity:.88,offset:.3},{right:'68%',opacity:0}],{duration:battleMs(580),delay:battleMs((90+32*pace.level)*j)}).onfinish=()=>x.remove()
 }
 if(b.rune===0)damage+=6
 if(b.rune===1&&n%2===0)damage+=16
 b.shield+=g.shield+(b.rune===2?5:0)
 let chip=g.chip+(p===7?1:0)
 if(chip&&foe.sh>0&&!foe.broken){foe.sh=Math.max(0,foe.sh-chip);if(!foe.sh)await breakFoe(foe,main)}
 if(p===0&&(!foe.sh&&n%2===0||foe.sh===1))damage+=38
 if(p===2)damage+=Math.min(step,4)*5
 if(p===4){b.shield+=9;damage+=Math.floor(b.shield/2)}
 if(p===5){if(main.hp===main.max)damage+=12;heal+=Math.ceil(main.atk/4)}
 if(p===6&&n%2===0){foe.iceRound=round;damage+=18}
 if(p===7&&!foe.sh)damage+=16
 if(p===9){if(n%3===0)foe.relicIce=round+1;if(foe.relicIce>=round){foe.iceRound=round;damage+=20}}
 if(p===10){damage+=12;const x=foes.find(f=>f.mini&&f.hp>0&&f!==foe);if(x){await bagFoe(x,'連鎖雷擊');damage+=12}}
 if(p===11){heal+=12;for(const a of allies)if(a.hp>0)a.hp=Math.min(a.max,a.hp+12)}
 if((count(b,4)||b.rule===1)&&n%4===0||g.ice===3&&n%3===0)foe.iceRound=round
 if(awake){
 damage+=[152,45+copies*35,135,90,80,95,85,115,75,100,138,70][p]
 if([3,4,8].includes(p))b.shield+=60
 if([5,11].includes(p))heal+=100
 if([6,9].includes(p))foe.relicIce=round+1
 if(p===7&&foe.sh>0&&!foe.broken){foe.sh=0;await breakFoe(foe,main)}
 if(p===10)for(const x of foes.filter(f=>f.mini&&f!==foe&&f.hp>0))await bagFoe(x,'萬雷天引')
 }
 if(p===11)b.shield+=Math.max(0,main.hp+heal-main.max)
 if(heal&&main.hp>0){heal=Math.min(heal,main.max-main.hp);main.hp+=heal;if(heal)floatNum(main,'+'+heal,'heal')}
 b.shield=Math.min(300,b.shield)
 // 原招式仍負責擊倒、收服及復活，追擊留最後一點生命。
 damage=Math.min(damage,Math.max(0,foe.hp-1))
 if(damage){foe.hp-=damage;floatNum(foe,'神兵 −'+damage,'weak')}
 update();hud()
}
function endRound(){
 const b=stats?.relic,f=foes.find(x=>x.hp>0)
 if(!b||!f)return
 let v=b.rule===0?4:b.rule===4&&round%3===0?30:0
 if(v){f.hp=Math.max(1,f.hp-v);main.hp=Math.max(1,main.hp-(v===4?4:6));floatNum(f,'−'+v);update()}
}
function settle(won){
 const b=stats.relic;if(!b)return ''
 const s=data(),f=stage.floor
 if(won){
 if(b.path>=0)s.seen=union(s.seen,[b.path])
 if(!stage.temple||f%5===0){b.earned[1]++;s.total[1]++;b.earned[2]++;s.total[2]++}
 if(b.rule===3){s.total[0]+=3;b.earned[0]+=3}
 sound('win')
 }
 if(stage.temple&&stage.week===week()&&s.run.floor===f){
 const w=s.weeks[stage.week]
 w.asked+=stats.asked;w.right+=stats.right
 if(won){
 w.best=Math.max(w.best,f)
 if(f===5)s.skins=union(s.skins,[b.rule])
 s.run={week:stage.week,floor:f+1,at:Date.now(),chain:b.chain,hits:b.hits,c:b.c,shield:b.shield,hp:Math.min(100,Math.ceil(main.hp*100/main.max)+10)}
 }else{s.run=clean().run;s.run.at=Date.now()}
 }
 return `<div><span>神兵鍛造</span><b>${wallet(b.earned)}${stage.temple&&won&&f===5?'<br>獲得本週限定外觀':''}</b></div>`
}

// 中途返回大廳視同戰敗：答題計入本週，下次從第 1 層開始。程式出錯或關閉網頁不算。
function quit(){if(stage?.temple&&stats?.relic){settle(false);persist()}}
function prefs(){try{localStorage.setItem('xy-relic-sound',JSON.stringify(db))}catch{}gains()}
root.addEventListener('input',e=>{
 const k=e.target.dataset.volume;if(!k)return
 db[k]=Number(e.target.value);e.target.nextElementSibling.textContent=db[k]+'%';prefs()
})
root.addEventListener('click',async e=>{
 const button=e.target.closest('[data-op]');if(!button)return
 const [op,arg]=button.dataset.op.split(':'),j=Number(arg)
 if(op==='card'){cardResolve?.(j);return}
 if(op==='close'){request++;silence();close();return}
 if(op==='guide')return guide(arg,Number(button.dataset.op.split(':')[2]||0))
 if(op==='finish'){
 if(arg==='forge'||canEnter()){
 for(const k of lessons[arg])save.tut[k]=1
 persist()
 }
 if(arg==='temple')return temple()
 close();return
 }
 if(op==='go')return go()
 if(op==='rank')return rank()
 if(op==='class')return fetchRanks(ranking.classes[j].class_name,++request)
 if(op==='tab')return showRanks(j)
 if(op==='treasure'&&ranking?.sum>=1000&&ranking.week===week()&&cloud.user?.role==='student'){
 const s=data()
 if(s.claimed!==ranking.week){s.claimed=ranking.week;s.total[2]+=3;persist()}
 return showRanks(0)
 }
 const s=data()
 if(['peach','gift','fire'].includes(op)){
 const run=s.run
 if(!canEnter()||run.floor%5!==3||run.blessing===run.floor)return
 run.blessing=run.floor;run.at=Date.now()
 if(op==='peach')run.hp=Math.min(100,run.hp+35)
 if(op==='fire')s.total[1]+=2
 if(op==='gift'){let x=Math.floor(Math.random()*10);run.c=run.c.concat(x).slice(-32);flash('獲得 '+cards[x][0])}
 persist();return go()
 }
 if(op==='exit'){pane.hidden=true;pane.replaceChildren();app.replaceChildren();silence();gains();if(fromTeam)ptDraw();return}
 if(op==='stop')return silence()
 if(op==='mute'){db.mute=!db.mute;prefs();if(!db.mute&&SAMPLES.fire)initSound();return studio()}
 if(op==='studio'){if(Number.isInteger(j)){selected=j;drawForge()}silence();return studio()}
 if(op==='show'||op==='listen'||op==='sound'){
 if(!SAMPLES.fire&&!await loadSound())return flash('音效尚未載入，請稍後再試')
 if(pane.hidden)return
 silence()
 if(op==='show')return cinema(selected*3+s.p[selected],s.skin)
 return mix(score(j,op==='listen'))
 }
 if(op==='help')return modal('老君授訣',`${btn('重看新手教學','guide:forge','gold')}<p>主線答對得 1 玄鐵，難題得 2。完成訂正可得靈火。打贏主線或守關層得 1 神石和 1 靈火。</p><p>連對 3 題選造化、5 題得符文、7 題選金色造化，造化加成只給主角。混沌神兵連對 10 題或累積答對 12 題覺醒。答錯保留已選的造化。</p><p>戰鬥中神兵追擊會留最後 1 點生命。大雷音寺保留造化、連對與主角生命比例，過層回復 10%。</p><small>自動效能調節・${paceLabel()}</small>`)
 if(op==='book')return book()
 if(op==='socket')return modal('神品・鑲嵌符文','<p>連對 5 題可收藏。選擇的符文套用至所有神品以上武器，戰鬥中不會被換掉。</p>'+runes.map(([n,d],k)=>btn(n+'・'+d,'rune:'+k,'wide',s.lv[selected]<3||!s.runes.includes(k))).join('')+btn('卸下','rune:-1'))
 if(op==='rune'||op==='skin'){s[op]=j;s.gear=Math.max(Date.now(),s.gear+1);sound('rune');close()}
 if(op==='upgrade')return upgrade()
 if(op==='hero')selected=j
 if(op==='view'){selected=Math.floor(j/3);close()}
 if(op==='path'||op==='view'){s.p[selected]=j%3;s.edit[selected]=Math.max(Date.now(),s.edit[selected]+1)}
 if(['hero','path','view'].includes(op))sound('switch')
 persist();drawForge()
})
function prepare(){
 if(!SAMPLES.fire)loadSound()
 else if(!db.mute)initSound()
}
document.addEventListener('click',e=>{
 if(inBattle||!pane.hidden||e.target.closest?.('#lb-relic,#lb-temple,#tm-go,[data-relic]'))prepare()
},true)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pauseSampling();if(inBattle&&!FAST)persist()}else samplePace()
 gains()
})
window.addEventListener('pagehide',()=>{away=true;pauseSampling();gains()})
window.addEventListener('pageshow',()=>{away=false;samplePace();gains()})
el('lb-relic').onclick=()=>forge(Math.max(0,keys.indexOf(pickMain)))
el('lb-temple').onclick=temple
el('pt-info').addEventListener('click',e=>{const b=e.target.closest('[data-relic]');if(b)forge(+b.dataset.relic,true)})
function leave(){
 pane.hidden=true;pane.replaceChildren();if(dlg.open)close();gains()
 el('relic-bar').hidden=true;app.replaceChildren()
 document.querySelectorAll('.rl-copy').forEach(x=>x.remove())
 samplePace()
}
return {quit,buffs,gain,start,answer,merge,correct,entry,protect,reflect,endRound,settle,temple,go,floorStage,leave,pace,data,balance,canEnter,canForge,forge,root,week,
 defeat(){const b=stats?.relic;if(inBattle&&b&&main.hp>0)main.hp=Math.min(main.max,main.hp+power(b).kill)},
 broken(){if(stats?.relic)sound('break')}}
})()

