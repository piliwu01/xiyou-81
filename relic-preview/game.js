const $=s=>document.querySelector(s),app=$('#app'),dlg=$('dialog'),key='pilirelic-local-v1'
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" style="position:absolute;top:0" aria-hidden="true"><defs><filter id="lightkey" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 1.7 1.7 1.7 1 -1.15"/></filter></defs></svg>')
const heroes=['孫悟空','豬八戒','沙悟淨','白龍馬'],ids=['wukong','bajie','shaseng','bailongma'],base=['如意金箍棒','九齒釘耙','降妖寶杖','龍王寶珠'],tiers=['凡品','靈品','仙品','神品','混沌']
const paths=[
['暴擊','破天金箍棒','一棒擎天','破盾重擊追加 38 點，無盾時每兩擊暴擊。','impacts_ground-slam'],
['分身','萬象金箍棒','千萬化身','每答對 2 題召喚一隻分身，最多 3 隻，每隻追擊 7 點。','melee_double-slash_gold'],
['連擊','風雷金箍棒','大鬧天宮','連對每題多追擊 5 點，最多追加 4 段。','nature_tornado_gold'],
['反傷','玄鐵九齒耙','天蓬震怒','受擊反彈等量傷害，護盾吸收也能反擊。','explosions_dirt-explosion'],
['護盾','金剛九齒耙','天河壁壘','每答對獲得 9 點盾，另以護盾一半的力量撞擊。','holy_divine-shield'],
['吸血','饕餮九齒耙','吞天食地','攻擊吸取 25% 生命，滿血時追加 12 點。','shadow_grasping-hands'],
['控制','流沙降妖杖','流沙囚牢','每答對 2 題封住敵人一回合，流沙額外造成 18 點。','nature_earth-spike'],
['破甲','裂地降妖杖','山河崩裂','命中拆除 25 點護盾，無盾時追加 16 點。','explosions_big-explosion'],
['守護','羅漢降妖杖','金身羅漢','替隊友擋下半數傷害，首次倒下時回復 60 點。','holy_sunburst'],
['冰凍','寒淵龍珠','冰封四海','每答對 3 題冰封兩回合，擊中凍結敵人追加 20 點。','water_wave-crash'],
['雷電','九霄龍珠','萬雷天引','落雷追加 12 點，連鎖擊倒一隻小妖，再追加 12 點。','holy_smite'],
['治療','碧海龍珠','甘霖普降','每答對回復全隊 12 點生命，溢出的治療轉為護盾。','holy_heal-aoe']]
const cards=[
['身外化身','多一隻分身追擊 7 點','clone'],['風雷連擊','每次命中追加 8 點','tempest'],
['金剛不壞','立即得盾 24，答對再加 4','vajra'],['反震','每次受擊反彈 10 點','rebound'],
['冰霜龍息','每 4 次命中冰封一回合','frost'],['九霄雷擊','答對時落雷追加 10 點','thunder'],
['吞噬','擊倒敵人回復 22 點','devour'],['生命恢復','答對回復 6 點','lotus'],
['流沙囚牢','每 3 次命中追加 28 點','quicksand'],['裂地重擊','額外拆除 20 點盾','rupture'],
['猴王號令','每隻分身再追加 6 點','command'],['分身護主','每隻分身減傷 3 點','guardians']]
const combos=[['猴王亂舞','分身追擊再翻倍'],['不動明王','反震另加 15 點並減傷 4'],['冰雷天劫','落雷再加 25 點'],['無底神胃','回復時再吸取 12 點'],['地獄流沙','流沙爆發時封敵一回合']]
const foes=['牛魔王','靈感大王','白骨精','紅孩兒','黃風怪','大鵬金翅鵰','六耳獼猴','玉兔精','金角大王','蠍子精','黑熊精','青毛獅子怪'],mon='niumo linggan baigu honghai huangfeng dapeng liuer yutu jinjiao xiezi heixiong qingshi'.split(' '),places='huoyan tongtian baihu haoshan huangfeng shituo huaguo tianzhu pingding pipa lingshan'.split(' ')
const weeks=[['火焰山再臨','出手後雙方各受 4 點灼傷'],['冰封通天河','每 4 次命中凍結敵方一回合'],['大鬧天宮','開場多一隻分身'],['群妖亂舞','每層增援一隻小妖，勝利多得 3 玄鐵'],['九重天劫','每 3 回合天雷擊敵 30 點，我方受 6 點']]
const runes=[['赤焰','每擊 +6'],['紫電','每 2 擊 +16'],['碧玉','答對得盾 5']],mats=['玄鐵','靈火','五彩神石'],cost=[[2,0,0],[4,1,0],[7,2,1],[12,3,2]]
const week=()=>Math.floor((Date.now()+28800000-345600000)/604800000)
function fresh(){return {h:0,p:[1,1,1,1],lv:[0,0,0,0],m:[8,2,0],trial:true,seen:[],wrong:[],fixed:[],done:[],runes:[],rune:-1,skins:[],skin:-1,energy:0,book:[],records:[],queue:[],wins:0}}
function readSave(){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}let db=readSave()||{i:0,users:[fresh()]},s=db.users[db.i],r=s.run,busy=false,timer
const save=()=>{s.run=r;try{localStorage.setItem(key,JSON.stringify(db))}catch{toast('瀏覽器未允許儲存，本次進度只保留在畫面中')}}
const join=a=>a.join(''),img=(k,c='')=>`<img class="${c}" src="${A[k]}" alt="">`,btn=(t,f,c='',off=false)=>`<button class="${c}" onclick="${f}" ${off?'disabled':''}>${t}</button>`
function toast(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2700)}
function pop(title,body,lock=false){dlg.innerHTML=`${lock?'':btn('✕','dlg.close()','x')}<h2>${title}</h2>${body}`;dlg.oncancel=e=>{if(lock)e.preventDefault()};if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function bg(k){beginScene(k);samplePace();document.body.style.setProperty("--field","url("+A[k]+")");document.body.style.backgroundImage=`url("${A[k]}")`}
function arm(i,c='',lv=4,skin=s.skin){return `<i class="arm ${c}" style="background-image:url(${A.arms});background-position:${Math.floor(i/3)*100/3}% ${i%3*50}%;filter:url(#lightkey) saturate(${[0,.45,1,1.2,1.45][lv]}) hue-rotate(${skin<0?0:45+skin*68}deg) drop-shadow(0 0 ${lv*3}px ${['#999','#56efbd','#62baff','#ca67ff','#ffa629'][lv]})"></i>`}
const route=()=>3*s.h+s.p[s.h],level=()=>s.trial?4:s.lv[s.h],money=(m=s.m)=>join(m.map((v,i)=>`<span class="mat m${i}">${mats[i]} <b>${v}</b></span>`))
function home(){
dlg.close();bg('hall');let h=s.h,i=route(),p=paths[i],lv=level(),bill=cost[lv]
app.innerHTML=`<div class="home"><header><div class="brand"><em>取經八十一難</em>神兵覺醒</div><nav>${btn('試聽','studio()','audition')}${btn('神兵譜','book()')}${btn('訂正 '+s.wrong.length,'review()')}${btn('風雲榜','rank()')}${btn('試玩 '+(db.i+1)+' ▾','profiles()')}${btn('玩法','help()')}</nav></header>
<div class="forge"><aside><h3>選擇主角</h3>${join(heroes.map((n,j)=>btn(img('av'+ids[j])+`<div>${n}<small>${base[j]}</small></div>`,`s.h=${j};sound('switch');home()`,h===j?'on':'')))}</aside>
<section class="stage"><h1>兜率宮</h1><em>太上老君・八卦爐</em><div class="sparks"></div>${img('px'+ids[h],'hero')}${arm(i,'float',lv)}</section>
<article class="panel"><div class="row">${btn('全開試玩','s.trial=true;home()',s.trial?'on':'')}${btn('從凡品養成','s.trial=false;home()',!s.trial?'on':'')}</div>
<div class="item">${arm(i,'',lv)}<div><em>${tiers[lv]}　${'◆'.repeat(lv+1)}${'◇'.repeat(4-lv)}</em><h2>${lv<2?base[h]:p[1]}</h2></div></div>
<div class="row">${join(paths.slice(h*3,h*3+3).map((a,j)=>btn(a[0]+'流',`s.p[s.h]=${j};sound('switch');home()`,i%3===j?'on':'')))}</div>
<p>${lv<2?'仙品解鎖，預覽｜':''}${p[3]}</p><div class="line">覺醒技　<b>${p[2]}</b> ${btn('▶ 預覽','cinema(route(),s.skin)','preview')}</div>
${btn('鑲嵌符文　'+(s.rune<0?'未鑲嵌':runes[s.rune][0])+'　›','socket()','wide')}
<div class="wallet">${money()}</div>
${bill?btn('鍛至'+tiers[lv]+'　'+bill.map((v,j)=>v?mats[j]+v:'').join(' '),'forge()','gold wide'):btn(s.trial?'體驗鍛造　›':'混沌已滿階・查看外觀','s.trial=false;'+(s.trial?'home()':'book()'),'wide')}</article></div>
<footer>${img('sf-laojun')}<div class="talk"><b>太上老君</b><br>${r?'爐火未熄，原隊伍的進度已留好。':s.trial?'先選一件神兵，去火焰山試試身手吧！':'答對得玄鐵，訂正得靈火，擊敗魔王得神石。'}</div>${r?btn('結束此局','giveup()')+btn('繼續挑戰・第 '+r.f+' 層','battle()','gold'):btn('大雷音寺','temple()','jade')+btn('挑戰牛魔王','start(false)','gold')}</footer></div>`
gains()
save()
}
function profiles(){pop('本機試玩存檔',`<p>共用這台裝置即可輪流挑戰。各自保留進度，僅在本機排名。</p>${join(db.users.map((u,j)=>btn(`試玩 ${j+1}　${heroes[u.h]}　勝場 ${u.wins}`,`switchTo(${j})`,'wide')))}${btn('＋ 新增存檔',`db.users.push(fresh());switchTo(db.users.length-1)`,'gold wide')}`)}
function switchTo(j){db.i=j;s=db.users[j];r=s.run;home()}
function forge(){
let l=level(),c=cost[l];if(!c||s.trial)return
if(c.some((v,j)=>s.m[j]<v))return toast('材料不足，挑戰魔王或訂正錯題可補充')
c.forEach((v,j)=>s.m[j]-=v);s.lv[s.h]++;sound('forge');home()
pop('八卦爐開・'+tiers[l+1],arm(route(),'reveal',l+1)+`<h3>${['','基礎攻擊 +4','開啟三種流派','開啟符文鑲嵌','解鎖專屬覺醒技'][l+1]}</h3>`+btn('收下神兵','dlg.close()','gold'))
}
function socket(){pop('神品・符文鑲嵌',`<p>連對 5 題可永久收藏。試玩可自由選用，養成需達神品。</p>`+join(runes.map(([n,d],j)=>btn(n+'　'+d,`s.rune=${j};sound('rune');home()`,'wide '+(s.rune===j?'on':''),level()<3||!s.trial&&!s.runes.includes(j))))+btn('卸下','s.rune=-1;home()'))}
function book(){pop('神兵譜　'+s.seen.length+' / 12',`<p>帶著流派贏一場即可點亮。選取神兵可直接換裝。</p><div class="grid">${join(paths.map(([n,t,u],j)=>btn(arm(j)+t+`<small>${s.seen.includes(j)?'◆':'◇'} ${u}</small>`,`s.h=${Math.floor(j/3)};s.p[s.h]=${j%3};home()`,s.seen.includes(j)?'on':'')))}</div><h3>每週限定・神兵外觀</h3>${btn('原色','s.skin=-1;home()')}${join(weeks.map(([n],j)=>btn(n,`s.skin=${j};home()`,'',!s.skins.includes(j))))}<h3>隱藏合技</h3>${join(combos.map(([n,d],j)=>`<p>${cards[j*2][0]} ＋ ${cards[j*2+1][0]}　<b>${s.book.includes(j)?n+'・'+d:'尚未悟得'}</b></p>`))}`)}
function help(){pop('老君授訣',`<small>自動效能調節・${paceLabel()}　原圖與完整音效</small><p>先試「挑戰牛魔王」。選答案就出招，每題後可看解析。隊伍共用生命，盾先承傷。答錯敵方重擊，連對歸零，已選造化保留。</p><p>連對 3 題選造化、5 題得符文、7 題再選高階造化。混沌神兵連對 10 題或累積答對 12 題自動覺醒，能量可跨關。第 2 輪起重新累積。</p><p>「全開試玩」借用滿階神兵。「從凡品養成」可花材料升階。每人各養一把，同一把免費換流派。出戰後鎖定該局裝備。</p><p>難題得 2 玄鐵，其他得 1。每題首次訂正給 1 靈火，勝魔王給 1 神石及 1 靈火。大雷音寺每週一換規則，舊局可續玩，成績歸入開局週。</p><p>本機獨立試玩，無正式帳號或雲端同步。</p>${btn(db.mute?'開啟音效':'關閉音效','muteSound();help()')}`)}
function temple(){let [n,d]=weeks[week()%5];pop('大雷音寺・無盡試煉',`<div class="banner" style="background-image:linear-gradient(#14102b33,#110c20df),url(${A['bg-lingshan']})"><h2>${n}</h2>${d}</div><p>每 5 層挑戰魔王，每 10 層遭遇強化魔王。生命與造化跨層保留，奇遇可以補給。通過第 5 層可收藏本週神兵外觀。</p>${btn('踏入山門','start(true)','gold')}`)}


function shuffle(a){for(let j=a.length-1;j>0;j--){let k=Math.floor(Math.random()*(j+1));[a[j],a[k]]=[a[k],a[j]]}return a}
function draw(){if(!s.queue.length)s.queue=shuffle(quiz.map((_,j)=>j));r.q=s.queue.pop();r.order=shuffle([1,2,3,4]);r.result=null}
function start(t){
if(r)return
const lv=level()
r={t,w:week(),rule:t?week()%5:-1,h:s.h,i:route(),lv,skin:s.skin,path:lv>=2?route():-1,rune:lv>=3&&(s.trial||s.runes.includes(s.rune))?s.rune:-1,hp:180,shield:0,f:1,c:[],hit:0,num:0,max:0,chain:0,energy:lv===4?s.energy:0,clones:0,freeze:0,loot:[0,0,0],aw:0,mode:s.trial?'全開':'養成',phase:'fight',log:'選擇答案，答對即可出招。'}
floor()
}
function floor(){
const f=r.f
r.boss=!r.t||f%5===0;r.e=r.t?(f%10===0?5:(f+2*Math.floor(f/5)-1)%12):0
r.full=r.enemy=r.t?Math.floor((r.boss?(f%10?155:235):52)+f*6):(r.lv===4?490:280)
r.armor=r.boss?40:10;r.minions=(r.boss?2:0)+(r.rule===3?1:0);r.freeze=0;r.turn=0;r.eventDone=false;r.phase='fight'
draw();battle()
}
const has=i=>r.c.filter(j=>j===i).length,combo=j=>has(j*2)&&has(j*2+1),copies=()=>Math.min(5,r.clones+has(0)+(r.rule===2?1:0))
function bar(v,max,c=''){return `<div class="bar ${c}"><i style="width:${Math.max(0,v)*100/max}%"></i></div>`}
function battle(){
dlg.close();save();bg('bg-'+(r.t?places[(r.f-1)%11]:'huoyan'))
const q=quiz[r.q],res=r.result,p=paths[r.i],k=ids[r.h],e=mon[r.e],active=r.lv===4
app.innerHTML=`<div class="fight"><header>${btn('‹ 暫存回宮','home()')}<h3>${r.t?'大雷音寺・第 '+r.f+' 層　'+weeks[r.rule][0]:'火焰山・神兵試煉'}</h3>${btn('造化 '+r.c.length+'　詳情','detail()')}</header>
<div class="arena"><div class="hud"><div>${heroes[r.h]}　${r.hp} / 180　盾 ${r.shield}${bar(r.hp,180)}<small>${r.path<0?base[r.h]:p[1]}　${r.rune<0?'':runes[r.rune][0]}</small></div><div>${r.f%10===0?'真身・':''}${foes[r.e]}　${r.enemy}　盾 ${r.armor}${bar(r.enemy,r.full,'red')}<small>${r.freeze?'封印 '+r.freeze+' 回合':r.minions?'小妖助戰 ×'+r.minions:'每 3 回合蓄力重擊'}</small></div></div>
<div class="actors"><div class="team">${img('px'+ids[(r.h+1)%4],'ally') }${join(Array.from({length:copies()},(_,j)=>`<img class="clone" style="right:${j*16}%;bottom:${15+j%2*25}%" src="${A['px'+k]}" alt="">`))}${img('px'+k,'player') }${arm(r.i,'seal',r.lv,r.skin)}</div>
<div class="enemy ${r.freeze?'ice':''}">${join(Array.from({length:r.minions},(_,j)=>`<img class="minion" style="left:${j*17}%" src="${A['px'+['wolf','kulou','zhizhu'][j]]}" alt="">`))}${img('px'+e,'foe')}</div></div>
</div><div class="status"><div class="charge">${Array.from({length:10},(_,j)=>'<i class="'+(j<r.chain%10?'lit':'dark')+'">'+([2,4,6,9].includes(j)?['','','選','','符','','選','','','醒'][j]:'◆')+'</i>').join('')}</div><b>連對 ${r.chain} 題</b>　${active?'覺醒 '+Math.max(r.chain%10*10,Math.floor(r.energy/12*100))+'%':'鍛造中'}　<span>${r.log}</span></div>
<section class="quiz"><div class="stem"><em>${r.q>=24?'難題・玄鐵 ×2':'普通・玄鐵 ×1'}</em>　${q[0]}</div>
<div class="answers">${join(r.order.map((j,a)=>btn(`<b>${'ABCD'[a]}</b> ${q[j]}`,`answer(${j})`,res?(j===1?'correct':j===res.j?'bad':''):'',!!res)))}</div>
${res?`<div class="bottom"><span>${res.j===1?'玄鐵 +'+(r.q>=24?2:1):'已收進錯題本'}・${q[5]}</span>${btn(r.enemy<=0||r.hp<=0?'查看戰果':r.pending?'領取造化':'下一題　›','next()','gold')}</div>`:''}</section></div>`
gains();if(r.phase==='cards')pick();if(r.phase==='won'||r.phase==='lost')summary();if(r.phase==='event')eventRoom()
}
function detail(){pop('戰鬥詳情',`${btn('音效設定','studio(r.h)')}<h3>${tiers[r.lv]}・${r.path<0?base[r.h]:paths[r.i][1]}</h3><p>${r.path<0?'尚未開啟流派':paths[r.i][3]}　隊友與主角共用生命。小妖每隻增加 2 點敵方傷害。</p><p>${r.t?weeks[r.rule][1]:''}　答對 ${r.hit} / ${r.num}　覺醒 ${r.aw} 次</p><p>${[...new Set(r.c)].map(j=>cards[j][0]+(has(j)>1?' ×'+has(j):'')).join('、')||'連對 3 題可選造化'}</p>${join(combos.map(([n,d],j)=>combo(j)?`<p>${n}・${d}</p>`:''))}${money(r.loot)}`)}
function earn(i,n){s.m[i]+=n;r.loot[i]+=n}
function answer(j){
if(busy||r.result||r.phase!=='fight')return
busy=true;let ok=j===1,p=r.path,log=[],dmg=0,heal=0,awake=false,atk=0,old=r.armor
r.num++;r.turn++;r.result={j}
if(ok){
r.hit++;r.chain++;r.max=Math.max(r.max,r.chain);let n=r.hit,c=(r.chain-1)%10+1
earn(0,r.q>=24?2:1)
if(c===3||c===7)r.pending=c
if(c===5){let a=[0,1,2].find(v=>!s.runes.includes(v))??(n%3);if(!s.runes.includes(a))s.runes.push(a);r.rune=a;log.push('獲得'+runes[a][0]+'符文')}
if(r.lv===4){r.energy++;if(c===10||r.energy>=12){awake=true;r.aw++;r.energy=0;log.push(paths[p][2])}s.energy=r.energy}
dmg=21+(r.lv?4:0)+has(1)*8+has(5)*10+has(8)*(n%3===0?28:0)+(combo(2)?25:0)
heal=has(7)*6
r.shield+=has(2)*4
if(r.rune===0)dmg+=6;if(r.rune===1&&n%2===0)dmg+=16;if(r.rune===2)r.shield+=5
r.armor=Math.max(0,r.armor-has(9)*20)
if((has(4)||r.rule===1)&&n%4===0||combo(4)&&n%3===0)r.freeze++
switch(p){
case 0:if(old&&r.armor<=dmg||!old&&n%2===0){dmg+=38;log.push('暴擊')}break
case 1:r.clones=Math.min(3,Math.floor(n/2));break
case 2:dmg+=Math.min(c,4)*5;log.push(Math.min(c,4)+' 段追擊');break
case 4:r.shield+=9;dmg+=Math.floor(r.shield/2);break
case 5:if(r.hp===180)dmg+=12;heal+=Math.ceil(dmg/4);break
case 6:if(n%2===0){r.freeze++;dmg+=18}break
case 7:r.armor=Math.max(0,r.armor-25);if(!r.armor)dmg+=16;break
case 9:if(n%3===0)r.freeze+=2;if(r.freeze)dmg+=20;break
case 10:dmg+=12;if(r.minions){r.minions--;dmg+=12;log.push('連鎖雷擊')}break
case 11:heal+=12;break
}
if(copies()){dmg+=copies()*(7+has(10)*6)*(combo(0)?2:1);log.push('分身 ×'+copies())}
if(awake){dmg+=[152,45+copies()*35,135,90,80,95,85,115,75,100,138,70][p];if([3,4,8].includes(p))r.shield+=60;if([5,11].includes(p))heal+=100;if([6,9].includes(p))r.freeze+=2;if(p===7)r.armor=0;if(p===10)r.minions=0}
if(combo(3)){heal+=12;dmg+=12}
if(p===11)r.shield+=Math.max(0,r.hp+heal-180)
r.hp=Math.min(180,r.hp+heal)
if(heal)log.push('治療 +'+heal)
}else{
r.chain=0;if(!s.wrong.includes(r.q))s.wrong.push(r.q);log.push('失手')
}
if(r.rule===0)dmg+=4
if(r.rule===4&&r.turn%3===0)dmg+=30
let block=Math.min(dmg,r.armor);r.armor-=block;r.enemy-=dmg-block
if(old&&!r.armor)log.push('破盾')
if(r.freeze){r.freeze--;log.push('封印')}else if(r.enemy>0){
atk=(ok?4:27)+(r.turn%3?0:6)+r.minions*2+(r.t?Math.floor(r.f*1.3):0)
if(p===8)atk=Math.ceil(atk/2)
atk=Math.max(0,atk-copies()*3*has(11)-(combo(1)?4:0))
const reflect=(p===3?atk:0)+10*has(3)+(combo(1)?15:0)
if(reflect){r.enemy-=reflect;log.push('反震 '+reflect)}
}
if(r.rule===0)atk+=4;if(r.rule===4&&r.turn%3===0)atk+=6
r.shield=Math.min(100,r.shield);let absorb=Math.min(atk,r.shield);r.shield-=absorb;r.hp-=atk-absorb
if(p===8&&r.hp<=0&&!r.saved){r.saved=true;r.hp=60;log.push('羅漢護體')}
r.hp=Math.max(0,r.hp);r.enemy=Math.max(0,r.enemy)
r.log=log.concat(['攻擊 '+dmg,'受傷 '+(atk-absorb)]).join(' ・ ')
battle();busy=false
silence()
if(ok&&!awake){sound('answer');mix(score(r.i,false))}
if(!ok)sound('miss')
if(awake&&matchMedia('(prefers-reduced-motion:reduce)').matches)mix(score(r.i,true))
if(old&&!r.armor)sound('break')
if(ok&&r.chain%10===5)sound('rune')
if(!r.enemy)sound('win')
else if(ok&&atk>absorb&&!awake)sound('counter')
animate(ok,awake,dmg,atk-absorb)
}
function burst(el,name,delay=0){
let [frames,ratio]=FX[name],v=document.createElement('i');v.className='fx';v.style.cssText=`aspect-ratio:${ratio};background-image:url(${A[name]});background-size:${frames*100}% 100%`;el.append(v)
v.animate([{backgroundPosition:'0% 0%'},{backgroundPosition:'100% 0%'}],{duration:680,delay,easing:'steps('+(frames-1)+',end)'}).onfinish=()=>v.remove()
if(delay)v.animate({opacity:[0,0]},{duration:delay})
}
function animate(ok,awake,dmg,hurt){
samplePace(awake?3050:1450)
let a=$('.player'),b=$('.foe'),team=$('.team'),enemy=$('.enemy'),id=ids[r.h],e=mon[r.e],i=r.i,reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
if(reduce)return
function hit(v,x,n,ms){let z=document.createElement('strong');z.textContent='−'+n;v.append(z);z.animate([{transform:'translateY(0)',opacity:0},{opacity:1,offset:.15},{transform:'translateY(-70px)',opacity:0}],{duration:900,delay:ms}).onfinish=()=>z.remove();x.animate([{filter:'brightness(3)'},{translate:'-8px'},{translate:'8px'},{filter:'brightness(1)'}],{duration:270,delay:ms})}
if(ok){
a.src=A['atk'+id];a.animate({translate:['0','-12vw','0']},480).onfinish=()=>a.src=A['px'+id]
burst(enemy,paths[i][4]);hit(enemy,b,dmg,140)
document.querySelectorAll('.clone').forEach((x,j)=>x.animate({translate:['0','-35vw','0']},{duration:550,delay:(100+40*pace.level)*j}))
if(awake){cinema(i,r.skin);for(let j=1;j<=3;j++)burst(enemy,paths[i][4],(400+pace.level*125)*j)}
}
if(hurt){let ms=ok?480:0;b.animate({translate:['0','11vw','0']},{duration:450,delay:ms}).onfinish=()=>b.src=A['px'+e];poseTimer=setTimeout(()=>{if(b.isConnected)b.src=A['atk'+e]},ms+20);burst(team,'impacts_crit-hit',ms);hit(team,a,hurt,ms+100)}
}
function cinema(i,skin){samplePace(3050);if(!$('.fight'))silence();mix(score(i,true));
let id=ids[Math.floor(i/3)];document.querySelector(".awake")?.remove();let ov=document.createElement('div');ov.className='awake a'+i;ov.innerHTML=arm(i,'reveal',4,skin)+`<h1>${paths[i][2]}</h1>`+img('wind'+id);app.append(ov);burst(ov,paths[i][4]);
ov.style.setProperty('--aura',['#b74c18','#612d9f','#147c8c'][i%3])
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
if(!reduce){
for(let j=0;j<6;j++){
let z=document.createElement('img')
z.className='apparition'
z.src=A[i===1?'pxwukong':'atk'+id]
ov.append(z)
let angle=(j*60+i*25)*Math.PI/180,x=Math.cos(angle)*43,y=Math.sin(angle)*39
z.animate([{translate:x+'vw '+y+'vh',opacity:0,scale:'.4'},{opacity:i===1?.9:.45,offset:.35},{translate:x*.23+'vw '+y*.23+'vh',opacity:0,scale:'1.3'}],{duration:940,delay:(100+pace.level*62)*j})
}
burst(ov,'holy_sunburst',570);burst(ov,paths[i][4],1080);burst(ov,paths[i][4],2140)
}
ov.animate({opacity:[0,1,1,1,0]},{duration:3000}).onfinish=()=>ov.remove()
}
function next(){
if(!r.result)return
if(!r.hp||!r.enemy)return finish(r.hp>0)
if(r.pending)return offer(r.pending)
draw();battle()
}
function offer(n){
let list=shuffle(cards.map((_,i)=>i).filter(i=>!has(i)&&(i<10||copies())))
let match=list.find(i=>i<10&&has(i^1))
if(match!=null)list=[match,...list.filter(i=>i!==match)]
if(r.path===1&&!r.c.length)list=[10,...list.filter(i=>i!==10)]
if(list.length<3)list.push(...shuffle([1,2,3,5,7]).filter(i=>!list.includes(i)))
r.options=list.slice(0,3);r.pending=n;r.phase='cards';battle()
}
function pick(){sound('flip');if(r.pending===7)sound('rare');pop(r.pending===7?'金色造化・雙倍或加盾':'三選一・本局保留',`<div class="grid choices">${join(r.options.map(i=>btn(img('card'+cards[i][2])+`<h3>${cards[i][0]}</h3>${cards[i][1]}${r.pending===7?([4,6].includes(i)?' ＋盾 30':' ×2'):''}<small>${i<10&&has(i^1)?'可悟得 '+combos[i>>1][0]:'點選收下'}</small>`,`choose(${i})`)))}</div>`,true)}
function choose(i){
if(r.phase!=='cards'||!r.options.includes(i))return
let twice=r.pending===7
sound('rune');r.c.push(i);if(twice&&i!==4&&i!==6)r.c.push(i);else if(twice)r.shield+=30
if(i===2)r.shield+=twice?48:24
let j=i>>1;r.log='獲得 '+cards[i][0]
if(j<5&&combo(j)){r.log+='　悟得 '+combos[j][0];if(!s.book.includes(j))s.book.push(j)}
r.pending=0;if(r.newFloor){r.newFloor=false;if(r.f%5===3&&!r.eventDone){r.phase='event';battle()}else floor();return}r.phase='fight';draw();battle()
}
function finish(win){
if(r.phase!=='fight')return
if(win){
s.wins++;if(r.path>=0&&!s.seen.includes(r.path))s.seen.push(r.path)
if(r.boss){earn(1,1);earn(2,1)}
if(r.rule===3)earn(0,3)
if(r.t&&r.f===5&&!s.skins.includes(r.rule))s.skins.push(r.rule)
r.hp=Math.min(180,r.hp+has(6)*22)
}
r.phase=win?'won':'lost'
if(r.t){if(!r.id)r.id=Date.now();s.records=s.records.filter(x=>x.id!==r.id);s.records.push({id:r.id,w:r.w,f:r.f-(win?0:1),hit:r.hit,num:r.num,i:r.i,mode:r.mode})}
battle()
}
function summary(){
let win=r.phase==='won'
pop(win?(r.t?'第 '+r.f+' 層・破關':'火焰山・降魔成功'):'惜敗・整裝再戰',`${arm(r.i,'prize',r.lv,r.skin)}<h3>${heroes[r.h]}・${r.path<0?base[r.h]:paths[r.i][0]+'流'}　${r.mode}</h3><p>答對 ${r.hit} / ${r.num}　最高連對 ${r.max}　覺醒 ${r.aw} 次</p><p>${[...new Set(r.c)].map(j=>cards[j][0]+(has(j)>1?' ×'+has(j):'')).join('・')}</p>本局累積　${money(r.loot)}<p>${win&&r.t&&r.f===5?'獲得限定外觀・'+weeks[r.rule][0]:win?'戰果已存入神兵譜':'材料已保留，可回宮訂正或換流派。'}</p>${win&&r.t?btn('暫存回宮','home()')+btn('前往下一層','advance()','gold'):btn('回兜率宮','r=null;home()')+btn('再戰一次','retry()','gold')}`,true)
}
function retry(){let t=r.t;r=null;start(t)}
function advance(){
if(r.phase!=='won')return
r.f++;r.hp=Math.min(180,r.hp+18)
if(r.pending||r.f%5===1){let n=r.pending||3;r.newFloor=true;offer(n)}
else if(r.f%5===3){r.phase='event';battle()}else floor()
}
function eventRoom(){pop('雲間奇遇・老君贈禮',img('sf-laojun','prize')+'<p>前路尚遠，帶一樣上路吧。</p>'+btn('仙桃・回復 65','r.hp=Math.min(180,r.hp+65);floor()')+btn('仙火・靈火 +2','earn(1,2);floor()')+btn('造化・選一張','r.newFloor=true;r.eventDone=true;offer(3)','gold'),true)}
function giveup(){pop('結束這一局？','<p>已取得的材料與紀錄保留，本局強化將消失。</p>'+btn('繼續保留','dlg.close()')+btn('結束此局','r=null;home()','gold'))}
function review(){
let i=s.wrong[0],q=quiz[i]
if(!q)return pop('錯題回爐','<p>目前沒有待訂正的題目。</p>')
pop('訂正・剩 '+s.wrong.length+' 題',`<p>${q[0]}</p>${join(shuffle([1,2,3,4]).map(j=>btn(q[j],`fix(${j})`,'wide')))}<p id="hint"></p>`)
}
function fix(j){let i=s.wrong[0];if(j!==1){$('#hint').textContent=quiz[i][5];return}
s.wrong.shift();if(!s.fixed.includes(i)){s.fixed.push(i);s.m[1]++;toast('訂正成功・靈火 +1')}else toast('複習完成')
home();if(s.wrong.length)review()
}
function rank(k=0){
let rows=db.users.map((u,j)=>{
let list=u.records.filter(x=>x.w===week()),best=w=>Math.max(0,...u.records.filter(x=>x.w===w).map(x=>x.f)),num=list.reduce((a,x)=>a+x.num,0),hit=list.reduce((a,x)=>a+x.hit,0),b=list.sort((a,b)=>b.f-a.f)[0]
return [j+1,[best(week()),num>=10?Math.round(hit/num*100):null,best(week())-best(week()-1),u.seen.length,u.fixed.length][k],b?paths[b.i][1]+'・'+b.mode:'尚未挑戰',hit]
}).sort((a,b)=>b[1]-a[1])
let sum=rows.reduce((a,b)=>a+b[3],0)
pop('本機風雲榜',join(['本週層數','正確率 %','較上週進步','圖鑑','訂正'].map((n,i)=>btn(n,`rank(${i})`,i===k?'on':'')))+`<p>本機共修・本週答對 ${sum} / 1000 題</p>${bar(Math.min(sum,1000),1000)}${sum>=1000&&!s.claim?.includes(week())?btn('領取共修寶箱・神石 3','claim()','gold'):''}${join(rows.map(([j,v,t])=>`<p>試玩 ${j}　${t}　<b>${v??'未滿 10 題'}</b></p>`))}<small>前三榜統計大雷音寺已結算層，圖鑑及訂正榜為歷來累積。</small>`)
}
function claim(){(s.claim??=[]).push(week());s.m[2]+=3;home()}
