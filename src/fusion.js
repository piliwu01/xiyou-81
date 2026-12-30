/* 乾坤煉妖爐。配方 ID 固定，避免日後排序改動存檔。 */
const fuRows=[
['honghai','huangfeng','焚天風魔','火','三昧焚天陣','一位腹藏三昧火，一位口吐黃沙風。','連焰'],
['baigu','baiyan','幽冥蛛后','金','萬骨天羅網','三變白骨迷師父，百眼齊開放金光。','定身'],
['niumo','linggan','覆海牛王','水','怒海踏山河','大力牛王闖入通天河，河中金魚來相迎。','反震'],
['liuer','yinjiao','金雷魔猿','金','六道奔雷','六耳偷聽真假事，銀角持葫喚姓名。','追擊'],
['yutu','baigu','月蝕妖姬','水','月下攝魂','本是廣寒宮中客，偏逢白骨化人形。','月療'],
['bailu','laoshu','九尾幻皇','木','千面幻境','比丘國丈原為鹿，無底洞中鼠成精。','替身'],
['yin','te','雙斧虎將','金','裂岩雙斬','寅時猛獸遇野牛，雙叉嶺上兩相逢。','追擊'],
['xiong','heixiong','玄岩熊尊','土','山門鐵掌','雙叉嶺、黑風山，兩頭巨熊把山攔。','堅甲'],
['bai','liuzei','碧鱗劍客','木','青蛇出鞘','白衣秀士持長劍，六種心念盡斬斷。','破甲'],
['qingshi','hu','金鬃獅衛','金','獅虎金盾','烏雞國中青獅吼，黃風嶺上虎先鋒。','堅甲'],
['tuolong','linggan','滄浪龍君','水','翻江逐浪','黑水河裡鼉龍游，通天河中金魚躍。','破甲'],
['xiezi','baigu','紫螯毒后','火','倒馬毒鉤','琵琶洞裡蠍尾刺，白虎嶺上白骨行。','定身'],
['baixiang','te','鎮岳象王','土','象踏山河','六牙白象踏山來，雙叉嶺上野牛迎。','反震'],
['dapeng','saitaisui','赤日鵬皇','火','金翅焚雲','金翅遮天飛萬里，紫金鈴響起煙沙。','連焰'],
['jiutou','tuolong','九首赤蛟','水','赤潮九嘯','祭賽國中九頭蟲，黑水河畔小鼉龍。','追擊'],
['xiniu','dujiao','霆角犀王','金','紫電奔雷','一位辟寒鬧元宵，一位鋼圈收兵器。','破甲'],
['huangmei','saitaisui','妙音丹師','土','金鐃攝魂','小雷音裡金鐃合，朱紫國外寶鈴鳴。','月療'],
['liuzei','liuer','六臂鬼將','木','六欲亂刃','六賊擾心，六耳亂真。','追擊'],
['bailu','baigu','幽燈骨鹿','木','魂燈引路','比丘國丈生雙角，三變屍魔借白骨。','替身'],
['huangpao','baozi','逐月狼影','水','星夜雙刃','奎木狼披黃袍，南山王藏豹影。','定身'],
['huli','niumo','震火力士','火','雷錘裂地','車遲國虎力求雨，火焰山牛王逞威。','連焰'],
['jiuling','yutu','玉蓮仙姝','木','蓮華回春','九靈元聖護群獅，月宮玉兔落凡塵。','月療'],
['fu0','fu2','混沌焚天帝','火','天地熔爐','風火與海潮相逢，兩位融合妖怪再入爐。','焚海'],
['fu4','fu5','太陰九天皇','水','星月輪轉','月蝕照九尾，兩位神妖再入爐。','星佑']
]
const fuPass={連焰:'連答每多對一題，攻擊增強 8%，上限 32%。',定身:'每第 2 次出手，讓目標停一回合。',反震:'受到攻擊後，下次出手增強 40%。',追擊:'每第 2 次出手，傷害加 30%。',月療:'出手時，替血量比例最低的存活隊員補 6% 生命。',替身:'每場首次受到致命傷時保留 1 點生命。',堅甲:'自身受傷減少 18%。',破甲:'每次出手額外削盾。',焚海:'連答強化，並額外削盾。',星佑:'出手補血，首次致命傷保留 1 點生命。'}
const fuAll=fuRows.map(([a,b,n,e,skill,hint,pass],i)=>{
 const id='fu'+i,r=i>=22?3:[0,1,6,7,8,9,10,11].includes(i)?0:[2,3,12,13,14,15,16,17].includes(i)?1:2
 const t={id,i,a,b,n,e,skill,hint,pass,r,rank:['靈妖','仙妖','神妖','混沌妖皇'][r],need:[2,3,4,5][r],total:[3,4,5,5][r]}
 MPASSIVE[id]={n:pass,d:fuPass[pass]}
 return t
})
const fuLines=[
 '風輪一轉，火焰就追上了雲。','我織的網，專捕不肯散去的噩夢。','踏過河床，身後的浪便是城牆。','一道雷，兩根棒，連回音都追不上我！',
 '月缺那晚，我把月光藏進了骨笛。','九條尾巴，九個幻身。你看見的是哪一個？','左斧開山，右斧護你。','我的肩上，還留著黑風山的石頭。',
 '六念皆空，劍心自明。','你走在前，背後交給我。','兩河匯流，誰還攔得住這一槍？','別眨眼，我的鉤子比影子快。',
 '我走一步，山河也得挪一步。','太陽落山前，帶你飛過獅駝嶺。','九張嘴吵了一夜，總算都同意跟著你。','角尖那道雷，專劈鐵盾。',
 '丹還沒煉好，先來聽一段鈴聲。','六隻手都忙著打妖怪，誰來幫我搔背？','燈火未滅，便有歸途。','追得上月光，就追得上我。',
 '雷是鼓，火是錘，山是我的鐵砧！','一瓣蓮花，送你一口生氣。','大海也曾是火。今日，讓你見見它的從前。','等九條尾巴接住月光，我就替你照亮回家的路。']
const fuMap=new Map(fuAll.map(t=>[t.id,t]))
// 2026-12-30 異色重新配色（每隻專屬色），檔名由 s 改成 r，避免瀏覽器快取舊圖
const fuPic=(t,sh)=>'art/fusion/'+t.i+(sh?'r':'')+'.webp'
const fuName=k=>fuMap.get(k)?.n||BOSS[k].n
const fuHave=k=>fuMap.has(k)?save.fusion?.own?.[k]>0:!!save.caught[k]
const fuSh=k=>fuMap.has(k)?!!save.fusion?.rare?.[k]:!!save.shiny?.[k]
const fuOwned=()=>fuAll.filter(t=>fuHave(t.id)).map(t=>t.id)
const fuParty=()=>[...fuOwned(),...Object.keys(BOSS).filter(k=>save.caught[k]&&!jrAway(k))]
function fuUnit(t){
 const shiny=lookShiny(t.id),cy='融合・'+t.n,mst=mstStars(cy),scale=(1+BAL.mstUp*(mst-1))*lvMul()
 // 一般與異色原圖都朝右，編隊及戰場沿用收服妖怪的左向顯示。
 return {id:'m-'+t.id,mid:t.id,n:t.n,s:t.n,img:fuPic(t,shiny),fr:'',e:t.e,shiny,cy,mst,kind:'mon',ai:'atk',role:fuPass[t.pass],type:shiny?'異色':'融合',skill:t.skill,line:t.skill+'！',flip:true,max:Math.round(BAL.baseHP*BAL.role[ROLE.atk]*scale),atk:Math.round(50*scale)}
}
function fuParents(t){return t.r===3?[fuMap.get(t.a).a,fuMap.get(t.b).a]:[t.a,t.b]}
const fuSpecial={baiyan:'千眼破綻・奇數次出手攻擊加 10',yinjiao:'葫蘆收招・首次答錯後替主角擋一次傷害',bailu:'鹿壽延年・生命上限加 20',laoshu:'遁地藏身・偶數回合閃避'}
function fuLinks(t){return fuParents(t).map((k,j)=>({k,text:fuSpecial[k]||(j?'護身・受傷減 7':'強攻・攻擊加 6')}))}
function fuInitBattle(c){
 const t=fuMap.get(c.mid)
 if(!t)return
 c.fuLinks=fuLinks(t).filter(l=>party.some(p=>p.mid===l.k)).map(l=>l.k)
 for(const k of c.fuLinks){
 if(k==='bailu'){c.max+=20;c.hp=c.max}
 else if(!fuSpecial[k]&&k===fuParents(t)[0])c.atk+=6
 }
}
function fuAnswer(ok){
 const c=party.find(p=>p.fuLinks&&p.hp>0)
 if(!c)return
 c.chainFu=ok?(c.chainFu||0)+1:0
 if(!ok&&c.fuLinks.includes('yinjiao')&&!c.sealedFu){c.sealedFu=true;c.guardFu=true;bubble(c,'葫蘆收招！')}
}
function fuAttack(c){
 const t=fuMap.get(c.mid)
 if(!t)return 1
 c.turnFu=(c.turnFu||0)+1
 let m=1
 if(c.turnFu%2&&c.fuLinks.includes('baiyan'))m+=10/c.atk
 if(['連焰','焚海'].includes(t.pass))m+=Math.min(4,Math.max(0,(c.chainFu||0)-1))*.08
 if(t.pass==='追擊'&&!(c.turnFu%2))m+=.3
 if(t.pass==='反震'&&c.hitFu){m+=.4;c.hitFu=false}
 if(['月療','星佑'].includes(t.pass)){
 const p=party.filter(p=>p.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
 const h=Math.min(p.max-p.hp,Math.ceil(p.max*.06))
 if(h){p.hp+=h;floatNum(p,'+'+h,'heal');update()}
 }
 return m
}
function fuHurt(p,d){
 if(d<=0)return d
 if(p===main){
 const guard=party.find(c=>c.guardFu&&c.hp>0)
 if(guard){guard.guardFu=false;bubble(p,'葫蘆護身！');return 0}
 }
 if(!p.fuLinks)return d
 const t=fuMap.get(p.mid)
 if(p.fuLinks.includes('laoshu')&&round%2===0){bubble(p,'遁地！');return 0}
 if(p.fuLinks.some(k=>!fuSpecial[k]&&k===fuParents(t)[1]))d=Math.max(0,d-7)
 if(t.pass==='堅甲')d=Math.round(d*.82)
 if(d)p.hitFu=true
 if(d>=p.hp&&!p.savedFu&&['替身','星佑'].includes(t.pass)){p.savedFu=true;bubble(p,'幻影替身！');return p.hp-1}
 return d
}
// 反叛只看原始素材的即時星級。妖皇沿配方遞迴計算，不讀融合體的戰鬥熟練度。
function fuRiskStars(id){
 const t=fuMap.get(id)
 if(t)return Math.min(fuRiskStars(t.a),fuRiskStars(t.b))
 return mstStars(BOSS[id].cy)+Number(awake(id))
}
function fuRiskText(t){
 const stars=fuRiskStars(t.id)
 const n=pickAllies.filter(k=>!CH[k]).length
 const team=pickAllies.includes(t.id)
 const risk=riskPercent(rateOf(t.id,team?n:1,stars,ptEq()))
 return '反叛按 '+stars+' 星計算・'+(team?'本隊':'只帶這隻妖怪時')+' '+risk+'%'
}
function fuInfo(t){
 const u=fuUnit(t)
 return `<h3>${u.shiny?'異色・':''}${t.n}　${starStr(u.mst)}</h3>血量 ${u.max} ／ 攻擊 ${u.atk}<p>${fuRiskText(t)}</p><p>${t.skill}｜${u.role}</p>同隊共鳴（每隊限一隻融合妖怪）${fuLinks(t).map(l=>'<p>'+(pickAllies.includes(l.k)?'✦ ':'')+fuName(l.k)+'・'+l.text+'</p>').join('')}`
}
function fuData(){
 const d=save.fusion??={}
 for(const k of ['own','rare','known','miss'])d[k]??={}
 return d
}
const fuRoot=$('fu-room')
let fuSlots=[],fuBusy=false,fuFirst=[],fuMsg='',fuTicket=0
const fuKeys=[...STAGES.map(s=>s.boss),'fu0','fu2','fu4','fu5']
const fuOrigin=k=>fuMap.has(k)?'二次融合':'第 '+STAGES.find(s=>s.boss===k).id+' 關'
const fuImage=k=>fuMap.has(k)?fuPic(fuMap.get(k),fuSh(k)):fuSh(k)?shinyImg(k):BOSS[k].img
const fuCode=slots=>slots.slice().sort().join('/')
const fuFind=()=>fuAll.find(t=>fuCode([t.a,t.b])===fuCode(fuSlots))
const fuRate=t=>[5,15,35][Number(fuSh(t.a))+Number(fuSh(t.b))]
function fuPage(content){
 fuRoot.hidden=false
 fuRoot.innerHTML=`<div class="fu-wrap"><div class="fu-bar"><button data-f="back">回大廳</button><b>乾坤煉妖爐</b><button data-f="book">圖鑑 ${fuOwned().length}/24</button></div>${content}</div>`
 fuRoot.scrollTop=0
}
function fuCleanTeam(ids){
 let used=false
 return [...new Set(ids)].filter(k=>{
 if(jrAway(k)||k===pickMain||!CH[k]&&!fuHave(k))return false
 if(!fuMap.has(k))return !!(CH[k]||BOSS[k])
 if(used)return false
 used=true;return true
 }).slice(0,3)
}
async function fuLobbyNews(){
 const ticket=++fuTicket
 if(!cloudReady()||cloud.user.role!=='student'||!cloud.user.className)return
 const owner=cloud.owner
 await fuFetch()
 if(ticket!==fuTicket||owner!==cloud.owner||!$('lobby').classList.contains('on')||!fuMsg)return
 lbLines.push(fuMsg)
 const key=SAVE_KEY+'-fu-news-'+owner
 try{
 if(localStorage.getItem(key)===fuMsg)return
 localStorage.setItem(key,fuMsg)
 }catch{}
 $('lb-bub').textContent=fuMsg
}
function fuEnter(){
 fuFirst=[];fuMsg='';fuTicket++
 fuSlots=fuKeys.filter(fuHave).slice(0,2)
 const first=fuAll.find(t=>(!t.r||save.fusion?.known?.[t.id])&&fuHave(t.a)&&fuHave(t.b)&&!fuHave(t.id))
 if(first)fuSlots=[first.a,first.b]
 fuHome();fuFetch()
 if(sealOf(1))coach("fusion").then(()=>{
  if(!fuRoot.hidden)fuRoot.querySelector('.fu-note [data-f="book"]')?.focus({preventScroll:true})
 })
}
async function fuFetch(){
 if(!cloudReady()||cloud.user.role!=='student'||!cloud.user.className)return
 const ticket=fuTicket
 fuFirst=[];fuMsg=''
 try{
 const res=await api('/class/fusion')
 if(ticket!==fuTicket)return
 fuFirst=res.first||[]
 const recent=fuFirst[0],t=fuMap.get(recent?.id)
 if(t)fuMsg='班級首發 ✦ '+recent.name+' 煉出了'+t.n
 if($('fu-news'))$('fu-news').textContent=fuMsg
 fuRoot.querySelectorAll('[data-first]').forEach(el=>el.textContent=fuBy(el.dataset.first))
 }catch{}
}
function fuBy(id){const f=fuFirst.find(x=>x.id===id);return f?'班級首發・'+f.name:''}
function fuHome(note=''){
 const t=fuFind(),d=fuData(),ready=t&&fuHave(t.a)&&fuHave(t.b)&&sealOf(1)
 const slots=[0,1].map(i=>{
 const k=fuSlots[i]
 return `<button class="fu-slot" data-f="pick" data-i="${i}">${k?'<img src="'+fuImage(k)+'" alt="">':''}<span>${k?fuName(k)+' ↻':'＋ 選妖'}</span></button>`
 }).join('')
 const count=t?d.own[t.id]||0:0
 fuPage(`<div id="fu-news">${esc(fuMsg)}</div><div class="fu-hall">${slots}</div>
 <div class="fu-note">${note?'<p>'+note+'</p>':''}
 ${!sealOf(1)?'<h2>通過第一卷試煉後開爐</h2>':!t?'<h2>'+(fuSlots.filter(Boolean).length<2?'請選兩位已收服的魔王':d.miss[fuCode(fuSlots)]?'這一對試過了，換一位吧':'靈氣不合，換一位試試')+'</h2>':
 `<h2>${t.rank}・${count?t.n:'爐火相應'}</h2>${t.hint}<p>${fuName(t.a)} ${fuRiskStars(t.a)} 星 ＋ ${fuName(t.b)} ${fuRiskStars(t.b)} 星</p><b>反叛按較低的 ${fuRiskStars(t.id)} 星計算</b><small>含覺醒星，素材升星後自動更新，不必重煉。</small><p>${t.total} 題答對 ${t.need} 題　／　${d.rare[t.id]?'已得異色':'異色 '+fuRate(t)+'%・第 10 次成功必得（'+count+'/10）'}</p>`}
 <button data-f="book">查配方</button> <button class="fu-main" data-f="go" ${ready?'':'disabled'}>開始煉妖</button>
 ${count?'<button data-f="result" data-i="'+t.i+'">去編隊</button>':''}
 <p>融合保留兩位素材。異色只改外觀，素材中有 0、1、2 隻異色時，機率分別為 5%、15%、35%。</p>
 </div>`)
}
function fuPick(i){
 fuPage('<button data-f="home">返回煉妖房</button><p>選擇已收服的魔王，剪影下方標示取得關卡。</p><div class="fu-grid">'+fuKeys.map(k=>`<button data-f="select" data-i="${i}" data-k="${k}" ${!fuHave(k)||fuSlots[1-i]===k?'disabled':''}><img class="${fuHave(k)?'':'fu-dark'}" src="${fuImage(k)}" alt="">${fuHave(k)?fuName(k):'未取得'}<small>${fuOrigin(k)}${fuHave(k)?'・'+fuRiskStars(k)+' 星':''}</small></button>`).join('')+'</div>')
}
function fuBook(){
 const d=fuData()
 fuPage('<button data-f="home">返回煉妖房</button><p>先從謎語猜配方。配對後會記住素材，失敗可再挑戰。最後兩式要用融合妖怪。</p><div class="fu-list">'+fuAll.map(t=>{
 const won=fuHave(t.id),known=won||!t.r||d.known[t.id],ready=fuHave(t.a)&&fuHave(t.b)
 return `<article><img class="${won?'':'fu-dark'}" src="${fuPic(t,fuSh(t.id))}" alt=""><div><b>${t.rank}・${won?(fuSh(t.id)?'異色 ':'')+t.n:'第 '+(t.i+1)+' 式'}</b>
 <small>${known?[t.a,t.b].map(k=>(fuHave(k)?'✓ ':'')+fuName(k)+'（'+fuOrigin(k)+'）').join('<br>'):t.hint}</small>
 ${won?'<small>反叛按 '+fuRiskStars(t.id)+' 星計算</small>':''}<small data-first="${t.id}">${esc(fuBy(t.id))}</small>
 ${won?'<button data-f="result" data-i="'+t.i+'">查看與編隊</button>':''}
 <button data-f="${known?'use':'hint'}" data-i="${t.i}" ${known&&!ready?'disabled':''}>${known?ready?'套用':'尚缺素材':'提示'}</button></div></article>`
 }).join('')+'</div>')
}
function fuSelect(){
 const d=fuData(),t=fuFind(),code=fuCode(fuSlots)
 const repeat=d.miss[code]
 if(t)d.known[t.id]=1
 else if(fuSlots.filter(Boolean).length===2)d.miss[code]=1
 persist();fuHome(!t&&!repeat&&d.miss[code]?'這兩位無法融合。':'')
}
async function fuStart(t){
 if(fuBusy||!t||!sealOf(1)||!fuHave(t.a)||!fuHave(t.b))return
 if(bankEmpty()){fuHome('尚無題庫，請先由老師提供題目。');return}
 fuBusy=true
 const ticket=fuTicket
 try{
 fuRoot.hidden=true
 let right=0
 const seen=new Set(),available=new Set([...EASY,...MED,...HARD].map(questionId))
 for(let i=0;i<t.total;i++){
 let q=draw(t.r>1?'h':t.r?'m':'e')
 if(seen.has(questionId(q))&&seen.size<available.size)q=shuffle([...EASY,...MED,...HARD]).find(x=>!seen.has(questionId(x)))
 seen.add(questionId(q))
 const ok=await ask(q,'煉妖 '+(i+1)+'/'+t.total+'・已答對 '+right+'/'+t.need)
 if(ticket!==fuTicket)return
 if(ok)right++
 }
 if(right<t.need){fuHome('答對 '+right+' 題，還差 '+(t.need-right)+' 題。素材都保留了！');return}
 const d=fuData(),id=t.id
 d.own[id]=(d.own[id]||0)+1
 const shiny=!d.rare[id]&&(d.own[id]>=10||Math.random()*100<fuRate(t))
 if(shiny)d.rare[id]=1
 persist()
 if(cloudReady())cloudSave().then(()=>{if(ticket===fuTicket)fuFetch()}).catch(()=>{})
 fuHome()
 fuRoot.querySelector('.fu-hall').classList.add('fu-cast')
 await new Promise(r=>setTimeout(r,RM?50:1450))
 if(ticket===fuTicket)fuResult(t,shiny?'異色降臨！':'破爐而出！')
 }finally{fuBusy=false}
}
function fuResult(t,title='融合圖鑑'){
 if(!fuHave(t.id))return
 fuPage(`<div class="fu-hall fu-born"><img src="${fuImage(t.id)}" alt="${t.n}"></div><div class="fu-note">${title} <span data-first="${t.id}">${esc(fuBy(t.id))}</span><p>「${fuLines[t.i]}」</p>${fuInfo(t)}
 <button data-f="home">返回煉妖房</button> <button class="fu-main" data-f="equip" data-i="${t.i}">加入隊伍並編隊</button><small>替換原融合妖怪或第 3 位隊友，編隊後可自由調整。</small></div>`)
}
fuRoot.onclick=e=>{
 const b=e.target.closest('button[data-f]')
 if(!b||b.disabled||fuBusy)return
 const i=Number(b.dataset.i),t=fuAll[i]
 switch(b.dataset.f){
 case 'home':fuHome();break
 case 'book':fuBook();break
 case 'pick':fuPick(i);break
 case 'select':fuSlots[i]=b.dataset.k;fuSelect();break
 case 'hint':fuPage(`<h2>第 ${i+1} 式</h2><p>${t.hint}</p><p>第一位是${fuName(t.a)}（${fuOrigin(t.a)}），另一位來自${fuOrigin(t.b)}。</p><button data-f="home">回去配對</button>`);break
 case 'use':fuSlots=[t.a,t.b];fuSelect();break
 case 'go':fuStart(fuFind());break
 case 'result':fuResult(t);break
 case 'back':fuTicket++;fuRoot.hidden=true;openLobby();break
 case 'equip':{
 if(!fuHave(t.id))return
 ptFill()
 let j=pickAllies.findIndex(k=>fuMap.has(k))
 if(j<0)j=2
 pickAllies[j]=t.id
 fuRoot.hidden=true;fuTicket++;openParty();ptSlot=String(j);ptTab='mon';ptDraw();break
 }
 }
}
