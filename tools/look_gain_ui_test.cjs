// 選角切換原色／異色、造化加成顯示：node tools/look_gain_ui_test.cjs（需 NODE_PATH 指向 playwright）
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const file='outputs/look-gain-'+process.pid+'.html'
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
 fs.mkdirSync('outputs',{recursive:true})
 fs.writeFileSync(file,fs.readFileSync('public/index.html','utf8').replace('<head>','<head><base href="../public/">').replace('if(FAST){$("titlescr").classList.remove("on");openMap()}',`if(FAST){
 window.check=code=>eval(code)
 $("titlescr").classList.remove("on")
 save.tut={skip:true,featskip:true,sfskip:true,prologue:true};for(const k of Object.keys(TUT))save.tut[k]=1
 EASY=MED=HARD=[{q:"測試題",a:["甲","乙","丙","丁"]}]
 save.cleared={1:3,2:3,3:3,4:3,t1:3};save.caught={yin:true,xiong:true,te:true,niumo:true};save.shiny={yin:1,niumo:1};save.look={}
 save.fusion={own:{fu0:1},rare:{fu0:1},known:{},miss:{}}
 pickMain="wk";pickAllies=save.lastAllies=["yin","ss","bl"];openLobby()
 }`))
 const p=await b.newPage({viewport:{width:1366,height:768}}),errors=[]
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**/*',r=>r.abort())
 await p.goto(require('url').pathToFileURL(require('path').resolve(file)).href+'?fast')
 const run=s=>p.evaluate(s=>window.check(s),s)
 const src=sel=>p.locator(sel+' img').first().getAttribute('src')

 // 大廳編隊
 await p.click('[data-go=team]');await p.click('[data-slot="0"]')
 assert.equal(await p.locator('#pt-grid .lookbtn').count(),3)
 assert.equal(await src('.pt-card[data-id=yin]'),'art/shiny-yin.webp')
 const before=await run('JSON.stringify([unitOf("yin").max,unitOf("yin").atk])')
 await p.click('#pt-grid [data-look=yin]')
 assert.equal(await src('.pt-card[data-id=yin]'),await run('BOSS.yin.img'))
 assert.equal(await src('[data-slot="0"]'),await run('BOSS.yin.img'))
 assert.equal(await run('unitOf("yin").fr===BOSS.yin.fr&&!unitOf("yin").shiny'),true)
 assert.equal(await run('JSON.stringify([unitOf("yin").max,unitOf("yin").atk])'),before)
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.look),'yin')
 assert.deepEqual(await run('pickAllies'),['yin','ss','bl'])
 assert.equal(await run('[...featPreloads.keys()].some(k=>k.includes("-s-yin"))'),false)
 const sizes=[[1920,1080],[1366,768],[820,1180],[390,844],[360,740],[844,390]]
 const fit=async(root,w)=>assert.deepEqual(await p.evaluate(root=>[...document.querySelectorAll(root+' .lookbtn')].filter(b=>{const r=b.getBoundingClientRect(),c=b.parentElement.querySelector('.pick,.pt-card').getBoundingClientRect();return b.scrollWidth>b.clientWidth+1||r.height<33||r.top<c.bottom-1||Math.abs(r.width-c.width)>1}).length,root),0,root+w)
 for(const [width,height] of sizes){await p.setViewportSize({width,height});await p.waitForTimeout(120);await fit('#party',width)
 if([1366,390].includes(width))await p.screenshot({path:'outputs/look-party-'+width+'.png'})}
 await p.setViewportSize({width:1366,height:768});await p.click('#pt-back')

 // 出戰前選隊：同一設定，另可切換融合妖怪
 await run('stage=STAGES[0];leaveLobby();openTeam()')
 assert.equal(await src('#tm-ally .pick[data-id=yin]'),await run('BOSS.yin.img'))
 await p.click('#tm-ally [data-look=fu0]')
 assert.equal(await src('#tm-ally .pick[data-id=fu0]'),'art/fusion/0.webp')
 assert.equal(await run('fuSh("fu0")'),true) // 擁有異色的紀錄不變，煉妖機率不受影響
 assert.deepEqual(await run('pickAllies'),['yin','ss','bl'])
 for(const [width,height] of sizes){await p.setViewportSize({width,height});await p.waitForTimeout(120);await fit('#team',width)
 if([1366,390].includes(width))await p.screenshot({path:'outputs/look-team-'+width+'.png'})}
 // 跨裝置：以較晚切換的為準
 assert.equal(await run(`(()=>{const a=copyProgress(save),c=copyProgress(save);a.look={yin:5};c.look={yin:-9,te:3};return JSON.stringify([mergeSave(a,c).look,mergeSave(c,a).look])})()`),'[{"yin":-9,"te":3},{"yin":-9,"te":3}]')
 assert.ok(await run('JSON.parse(localStorage.getItem(SAVE_KEY)).look.yin<0'))

 // 戰鬥：原色隊友上場，造化加成顯示
 await p.setViewportSize({width:1366,height:768});await run('save.relic.lv=[4,4,4,4];save.relic.p=[0,0,0,0];void 0')
 await p.click('#tm-go');await p.waitForFunction(()=>check('cmdOn&&!!stats?.relic'),null,{timeout:12000})
 assert.equal(await run('elOf(party.find(p=>p.mid==="yin")).querySelector("img").getAttribute("src").includes("-s-")'),false)
 assert.equal(await p.locator('.rl-gain').count(),0)
 await run('stats.relic.path=-1;stats.relic.rune=-1;stats.relic.lv=1;void 0')
 const answer=async(c,hits=0)=>run(`(async()=>{const b=stats.relic;b.c=${JSON.stringify(c)};b.hits=${hits};b.chain=0;b.shield=0;foes[0].hp=foes[0].max=100000;foes[0].sh=9;foes[0].broken=0;main.hp=1;target=0;await relic.answer(true,{});return [100000-foes[0].hp,main.hp-1,b.shield,9-foes[0].sh,document.querySelector('.rl-gain').innerText.replace(/\\s+/g,'')]})()`)
 // 顯示的數字要等於實際結算
 let r=await answer([1,1,5]);assert.deepEqual(r.slice(0,4),[26,0,0,0]);assert.match(r[4],/追擊\+26/)
 r=await answer([0,0,10]);assert.equal(r[0],26);assert.match(r[4],/分身\+26/)
 r=await answer([0,1,10]);assert.equal(r[0],34);assert.match(r[4],/追擊\+8分身\+26/)
 r=await answer([6,7]);assert.deepEqual(r.slice(0,2),[12,18]);assert.match(r[4],/追擊\+12回血\+18擊倒回血\+22/)
 r=await answer([2,9]);assert.deepEqual(r.slice(2,4),[4,1]);assert.match(r[4],/得盾\+4破盾\+1/)
 r=await answer([8],2);assert.equal(r[0],28);assert.match(r[4],/每3題\+28/)
 r=await answer([2,3]);assert.match(r[4],/反震25減傷4/)
 assert.equal(await run('(()=>{const b=stats.relic;b.shield=0;b.ret=0;const d=relic.protect(main,20);return d+","+b.ret})()'),'16,25')
 r=await answer([4,5]);assert.equal(r[0],35);assert.match(r[4],/追擊\+35/)
 // 最多造化時各尺寸不出界、不蓋到角色血量牌
 await run('stats.relic.c=[0,1,2,3,4,5,6,7,8,9,10,11,11,1];stats.relic.lv=4;stats.relic.path=1;stats.relic.shield=120;main.hp=main.max;update();void 0')
 await answer([0,1,2,3,4,5,6,7,8,9,10,11,11,1]);await run('main.hp=main.max;update();void 0')
 for(const n of ['few','full']){
 if(n==='few')await run('window.keep=stats.relic.c;stats.relic.c=[1,3,7];relic.protect(main,1);void 0')
 else await run('stats.relic.c=window.keep;relic.protect(main,1);void 0')
 for(const [width,height] of sizes.concat([[1024,768],[1180,820]])){
 await p.setViewportSize({width,height});await p.waitForTimeout(250)
 const m=await p.evaluate(()=>{const R=e=>e.getBoundingClientRect(),P=document.querySelector('#plist'),b=R(P),g=document.querySelector('.rl-gain');const over=e=>{const r=R(e);return Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1}
 return {gain:Math.round(R(g).height),font:getComputedStyle(g).fontSize,plist:Math.round(b.height),wide:[...g.children].some(e=>R(e).right>b.right-3)||P.scrollWidth>P.clientWidth+1,hit:[...document.querySelectorAll('#tags>*,.u .spr img,#menu.on,.bossbar,#relic-bar')].filter(over).map(e=>e.id||e.alt||e.className),scroll:document.documentElement.scrollHeight-innerHeight}})
 console.log(n,width+'x'+height,JSON.stringify(m));assert.equal(m.wide,false);assert.deepEqual(m.hit,[])
 await p.screenshot({path:'outputs/gain-'+n+'-'+width+'.png'})}}
 // 完整說明
 await p.setViewportSize({width:390,height:844});await p.click('.buffbtn')
 const t=await p.innerText('#buff-list');assert.match(t,/神兵造化（14 項）/);assert.match(t,/風雷連擊 ×2/);assert.match(t,/合技・猴王亂舞/)
 await p.screenshot({path:'outputs/gain-sheet.png'})
 assert.ok(await p.evaluate(()=>{const e=document.querySelector('#buff-list');return e.scrollWidth<=e.clientWidth+1}))
 assert.deepEqual(errors,[]);console.log('原色異色切換與造化加成顯示測試通過')
 }finally{await b.close();fs.rmSync(file,{force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
