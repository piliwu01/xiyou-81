const {chromium,webkit}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),sharp=require('sharp')
;(async()=>{
 const b=process.argv[2]==='webkit'?await webkit.launch():await chromium.launch({channel:'msedge'})
 try{
 const file='outputs/zz-relic-'+process.pid+'.html'
 const html=fs.readFileSync('public/index.html','utf8').replace('if(FAST){pick(picks[0]);return}','if(FAST&&!window.manualPick){pick(picks[0]);return}').replace('<head>','<head><base href="../public/">').replace('if(FAST){$("titlescr").classList.remove("on");openMap()}',`if(FAST){
 window.check=code=>eval(code)
 $("titlescr").classList.remove("on")
 save.tut={...save.tut,skip:true,sfskip:true,prologue:true}
 for(const k of Object.keys(TUT))if(!k.startsWith("relic"))save.tut[k]=1
 EASY=MED=HARD=[{q:"教師題庫測試",a:["甲","乙","丙","丁"]}]
 openLobby()
 }`)
 fs.mkdirSync('outputs',{recursive:true});fs.writeFileSync(file,html)
 const p=await b.newPage({viewport:{width:1366,height:768},hasTouch:true})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',e=>{console.log('ERROR',e.message,e.stack?.slice(0,250));errors.push(e.message)})
 await p.route('https://**/*',route=>route.abort())
 await p.goto(require('url').pathToFileURL(require('path').resolve(file)).href+'?fast')
 const run=t=>p.evaluate(t=>window.check(t),t),shot=async n=>{await p.waitForTimeout(280);await sharp(await p.screenshot()).resize({width:780,withoutEnlargement:true}).png().toFile('outputs/relic-'+n+'.png')}
 const op=k=>p.locator('[data-op="'+k+'"]').first().click()
 await shot('lobby')
 await p.click('#lb-help');await p.click('#hp-tutorials')
 const titles=await p.locator('#hp-page summary').allTextContents()
 assert.ok(await run("Object.keys(TUT).filter(k=>k.startsWith('relic')).map(k=>TUT[k].t)").then(a=>a.length===7&&a.every(t=>titles.includes(t))))
 await p.click('#hp-close')
 assert.equal(await run('relic.canEnter()'),false)
 await p.click('#lb-temple')
 assert.ok((await p.locator('#relic-host dialog').innerText()).includes('天竺國'))
 await op('guide:temple');await op('finish:temple')
 assert.ok(await run('!save.tut.relicTemple'))
 await op('close')
 await run(`(()=>{
 const base={...copyProgress(save),relic:relic.data(),bookPaid:{}}
 const a=copyProgress(base),b=copyProgress(base)
 a.relic.total=[10,3,1];b.relic.total=[7,2,2];a.relic.lv[0]=b.relic.lv[0]=2
 a.relic.runes=[0];b.relic.runes=[2];a.bookPaid.qX=b.bookPaid.qX=1
 a.relic.fixed=b.relic.fixed=1
 const m=mergeSave(a,b,progressBase(base))
 if(String(m.relic.total)!=='17,4,3'||String(relic.balance(m.relic))!=='11,3,3'||m.relic.fixed!==1||m.relic.runes.length!==2)throw Error('merge '+JSON.stringify(m.relic))
 a.relic.total=[2,0,0];b.relic.total=[2,0,0];a.relic.lv=[1,0,0,0];b.relic.lv=[0,1,0,0];base.relic.total=[2,0,0]
 const both=relic.merge(a.relic,b.relic,base.relic)
 if(String(both.lv)!=='1,0,0,0'||relic.balance(both)[0]!==0)throw Error('overspent')
 const w={q:'測試訂正',a:['甲','乙','丙','丁']};addWrong(w);const k=wkey(w);resolveWrong(k,save.wrong[k])
 if(save.relic.fixed!==1||save.relic.total[1]!==1)throw Error('correction')
 })()`)
 await p.click('#lb-relic')
 assert.ok(await p.locator('#relic-host dialog').innerText().then(t=>t.includes('第一卷')))
 await op('close')
 await run('save.cleared.t1=3;save.cleared[32]=3;relic.data().total=[160,120,60]')
 await p.click('#lb-relic')
 const next=()=>p.locator('.lesson .gold').click()
 const lesson=()=>p.locator('#relic-host dialog .lesson').innerText()
 assert.match(await lesson(),/2 玄鐵/)
 await shot('guide-forge')
 await next();assert.match(await lesson(),/流派/);await op('guide:forge:0')
 await next();await next();assert.match(await lesson(),/符文/);await next()
 await shot('forge')
 await op('help');await op('guide:forge')
 await p.setViewportSize({width:390,height:844});await shot('guide-phone')
 await next();assert.ok(await p.locator('.lesson').evaluate(el=>el.scrollWidth<=el.clientWidth))
 await next();assert.ok(await p.locator('.lesson').evaluate(el=>el.scrollWidth<=el.clientWidth))
 await next()
 await op('help');await op('guide:forge');await op('finish:forge');await p.setViewportSize({width:1366,height:768})
 assert.ok(await run('save.tut.relicForge&&save.tut.relicPower'))
 for(let i=0;i<4;i++){await op('upgrade');await op('close')}
 await op('path:1')
 assert.equal(await run('save.relic.lv[0]'),4)
 await op('studio');await op('listen:1');await op('close')
 await op('show');await p.waitForTimeout(400);await shot('show');await op('exit')
 await p.click('[data-go=team]');await shot('team')
 await p.click('[data-relic]');await op('exit');await p.click('#pt-back')
 for(const [width,height] of [[390,844],[820,1180],[1920,1080],[844,390],[1024,768]]){
 await p.setViewportSize({width,height});await shot('home-'+width)
 for(let sel of ['#lb-relic','#lb-temple']){
 let box=await p.locator(sel).boundingBox()
 assert.ok(box&&box.y>=0&&box.x>=0&&box.x+box.width<=width&&box.y+box.height<=height,sel+JSON.stringify(box))
 }
 }
 await p.click('#lb-temple');assert.match(await lesson(),/第 5 層/)
 await next();assert.match(await lesson(),/1,000/);await shot('guide-rank');await next()
 await op('go')
 await p.click('#tm-go')
 await p.waitForFunction(()=>check('inBattle&&!!stats.relic&&cmdOn'),null,{timeout:12000})
 await shot('temple')
 console.log(await run('[stage.name,main.id,stats.relic,save.relic.total]'))
 await run('window.ans=ask(draw("h"),"測試");void 0')
 await p.locator('#q-o button').filter({hasText:'甲'}).click()
 assert.ok(await run('window.ans'))
 assert.equal(await run('stats.relic.earned[0]'),2)
 await run('endBattle("win")')
 await shot('end')
 assert.equal(await run('save.relic.run.floor'),2)
 assert.equal(await run('save.tower.best'),0)
 assert.ok(await run('save.relic.weeks[relic.week()].best===1'))
 await p.click('#e-tnext');await p.waitForSelector('#tm-go');assert.equal(await run('stage.floor'),2)
 await p.click('#tm-go')
 await p.waitForFunction(()=>check('cmdOn&&stage.floor===2&&!!stats.relic'),null,{timeout:12000})
 // 取消返回不影響試煉。確認返回算挑戰結束，答題計入本週
 const before=await run('({...save.relic.weeks[relic.week()]})')
 await run('main.hp=1;stats.asked=4;stats.right=1;stats.relic.c=[0,1];void 0')
 let asked='';p.once('dialog',d=>{asked=d.message();d.dismiss()})
 await p.click('[data-cmd=leave]');assert.match(asked,/第 1 層重來/)
 assert.ok(await run('inBattle&&save.relic.run.floor===2'))
 p.once('dialog',d=>d.accept());await p.click('[data-cmd=leave]')
 await p.waitForFunction(()=>check('!inBattle'),null,{timeout:12000})
 const quit=await run('JSON.parse(localStorage.getItem(SAVE_KEY)).relic')
 assert.deepEqual([quit.run.floor,quit.run.hp,quit.run.c],[1,100,[]])
 const after=quit.weeks[await run('relic.week()')]
 assert.deepEqual([after.best,after.asked,after.right],[before.best,before.asked+4,before.right+1])
 await run('stage=STAGES[0];leaveLobby();openTeam()')
 await p.click('#tm-go')
 await p.waitForFunction(()=>check('cmdOn&&stats?.relic&&stage.id===1'),null,{timeout:12000})
 await run('window.manualPick=true;stats.relic.chain=2;window.skillTest=act("skill");void 0')
 await p.locator('#q-o button').filter({hasText:'甲'}).click()
 await p.waitForSelector('[data-op^="card:"]')
 const art=await p.locator('[data-op^="card:"] img').evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{await img.decode();return img.getAttribute('src')})))
 assert.equal(new Set(art).size,3)
 assert.ok(art.every(url=>url.startsWith('art/relic/cards/')))
 assert.match(await p.locator('.first-choice').innerText(),/連對 3/)
 await shot('cards-live')
 await p.locator('[data-op^="card:"]').first().click()
 await run('window.skillTest')
 assert.equal(await run('stats.relic.c.length'),1)
 assert.ok(await run('save.tut.relicChoice'))
 await run('window.manualPick=false')
 await p.waitForFunction(()=>check('cmdOn'),null,{timeout:12000})
 for(const n of [6,2,6]){
 await run('window.manualPick=true;stats.relic.chain='+n+';window.choiceTest=relic.answer(true,{});void 0')
 await p.waitForSelector('[data-op^="card:"]')
 if(n===6&&!await run('save.tut.relicGold'))assert.match(await p.locator('.first-choice').innerText(),/連對 7/)
 else assert.equal(await p.locator('.first-choice').count(),0)
 await p.locator('[data-op^="card:"]').first().click()
 await run('window.choiceTest')
 }
 await run('window.manualPick=false')
 const scenarios=await run(`(async()=>{
 let checks=0;save.relic.lv=[4,4,4,4];save.relic.total=[999,999,999];save.relic.runes=[]
 for(let i=0;i<12;i++){
 pickMain=['wk','bj','ss','bl'][Math.floor(i/3)]
 save.relic.p[Math.floor(i/3)]=i%3
 stage=STAGES[i];relic.start()
 if(stats.relic.path!==i)throw Error('path '+i)
 for(let j=0;j<10;j++){
 foes[0].hp=100000;foes[0].sh=0;foes[0].broken=1;target=0
 await relic.answer(true,{drawLevel:j%2?'m':'h'})
 relic.protect(main,12);relic.reflect(foes[0]);checks++
 }
 if(stats.relic.earned[0]!==15||stats.relic.chain!==10||save.relic.energy!==0||stats.relic.c.length<2)throw Error('sequence '+i)
 relic.settle(true)
 }
 // 鑲好的符文連對 5 題後不換，新符文仍收藏。沒鑲嵌時當場啟用
 for(const [own,rune,want,size] of [[[0,1,2],2,2,3],[[2],2,2,2],[[],-1,0,1]]){
 stage=STAGES[0];save.relic.runes=own;save.relic.rune=rune;relic.start();stats.relic.chain=4
 foes[0].hp=100000;await relic.answer(true,{drawLevel:'m'})
 if(stats.relic.rune!==want||save.relic.rune!==rune||save.relic.runes.length!==size)throw Error('rune '+own)
 }
 save.relic.runes=[0,1,2]
 for(const st of STAGES){stage=st;relic.start();if(!stats.relic)throw Error('main stage');checks++}
 const week=relic.week()
 for(let f=1;f<=60;f++){
 const st=relic.floorStage(f,0),bosses=1+(st.boss2?1:0)+[].concat(st.partner||[]).length
 if(f%10===0&&!st.boss2||f%10===5&&(bosses!==1||st.partner))throw Error('guard bosses '+f)
 if(Math.abs(st.mult-((f%10===0?.5:f%5===0?1.15:.68)+.045*(f-1)))>1e-9)throw Error('mult '+f)
 if(f%10===5&&relic.floorStage(f,3).mini.length!==Math.min(3,st.mini.length+1))throw Error('reinforce '+f)
 }
 stage={...towerStage(5),temple:true,week,floor:5}
 save.relic.run.floor=5;relic.start();relic.settle(true)
 if(!save.relic.skins.includes(week%5)||save.relic.run.floor!==6)throw Error('skin')
 stage.floor=6;relic.start();relic.settle(false)
 if(save.relic.run.floor!==1||save.relic.weeks[week].best!==5)throw Error('retry')
 save.relic.run.week=week-1;save.relic.run.floor=12
 if(relic.data().run.floor!==1||!save.relic.skins.includes(week%5))throw Error('rollover')
 stage=towerStage(1);relic.start();if(stats.relic)throw Error('tower')
 return [checks,save.relic.seen.length,save.relic.runes.length]
 })()`)
 assert.deepEqual(scenarios,[152,12,3])
 console.log('主線真實出招選卡、32 關、12 流派、訂正與跨裝置合併通過')
 await run('inBattle=false;openLobby()')
 await p.click('#lb-temple')
 await op('close')
 // 額外確認重新開啟會取得存檔
 await p.reload();assert.ok(await run('save.relic.lv[0]===4&&save.tut.relicGold&&save.tut.relicTemple&&save.tut.relicForge'))
 await run('openLobby()')
 await p.click('#lb-relic');await op('exit')
 await run("save.tut={featskip:1};void 0")
 await p.click('#lb-relic');await op('exit')
 await p.click('#lb-temple');await op('close')
 assert.ok(await run('!save.tut.relicForge&&!save.tut.relicTemple'))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
