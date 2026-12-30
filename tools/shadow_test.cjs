// 影子挑戰規則、獎勵與兩台裝置合併：node tools/shadow_test.cjs
const fs=require('node:fs'),assert=require('node:assert/strict')
const C=new Function(fs.readFileSync('src/shadow-rules.js','utf8')+';return Shadow')()
const source=fs.readFileSync('tools/battle_rules_test.cjs','utf8').split('const pc=')[0]
const fixture=new Function('require',source+'\nreturn fixture;')(require)
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)}
const u=(k,e='金',as='atk',max=100)=>({k,e,as,max}),same=k=>[u(k),u('a'),u('b'),u('c')],S=(k='x')=>C.start(same(k),same('y'))
const go=(s,cmd,b,good,t='foe0')=>{C.begin(s,'me');return C.act(s,'me',cmd,b,good,t)}
ok('答對 ×1.15、答錯半力再 ×0.85；五行相剋 ×1.3',()=>{
  assert.equal(go(S(),'skill',0,true)[0].dmg,Math.round(37*1.15));assert.equal(go(S(),'skill',0,false)[0].dmg,Math.round(37*.5*.85))
  const s=C.start([u('x','金'),u('a')],[u('y','木'),u('b')]);const e=go(s,'skill',0,true)[0];assert.equal(e.weak,true);assert.equal(e.dmg,Math.round(37*1.15*1.3))
  for(const [a,b] of ['金木','木土','土水','水火','火金'])assert.ok(C.weak({e:a},{e:b})&&!C.weak({e:b},{e:a}))})
ok('蓄力每格多 1 下、扣能量，滿 3 格是難題；答錯能量不退',()=>{
  const s=S();s.me.energy=3;const ev=go(s,'skill',2,true);assert.equal(ev.length,3);assert.equal(s.me.energy,1);assert.equal(ev[1].dmg,Math.round(37*.25*1.15))
  assert.deepEqual([['def',0],['skill',2],['skill',3],['ult',0]].map(x=>C.level(...x)),['e','m','h','h'])
  const f=S('wk');f.me.energy=3;assert.equal(go(f,'ult',0,false).length,1);assert.equal(f.me.energy,0)})
ok('防禦：答對減傷 4 成並 +1 能量，只維持到下次出手；答錯沒有效果',()=>{
  const s=S();go(s,'def',0,true);assert.equal(s.me.energy,2);C.begin(s,'foe');assert.equal(C.act(s,'foe','skill',0,true,'me0')[0].dmg,Math.round(37*1.15*.6))
  C.begin(s,'me');assert.equal(s.me.def,false);const f=S();go(f,'def',0,false);assert.equal(f.me.def,false);assert.equal(f.me.energy,1)})
ok('四種絕技與說明相符',()=>{const full=k=>{const s=S(k);s.me.energy=3;return s}
  let s=full('wk');assert.equal(go(s,'ult',0,true).length,4);assert.equal(s.me.energy,0)
  s=full('bl');assert.equal(go(s,'ult',0,true).length,4);assert.equal(s.me.energy,1)
  s=full('bj');go(s,'ult',0,true);const hits=[]
  for(let i=0;i<3;i++){C.begin(s,'foe');const e=C.act(s,'foe','skill',0,true,'me2')[0];hits.push([e.u,e.dmg]);C.begin(s,'me')}
  const d=Math.round(37*1.15*.4);assert.deepEqual(hits.slice(0,2),[['me0',d],['me0',d]].slice(0,2));assert.equal(hits[2][0],'me2')
  s=full('ss');s.me.us.forEach(x=>x.hp=50);assert.deepEqual(go(s,'ult',0,true).map(e=>e.heal),[30,30,30,30])
  C.begin(s,'foe');assert.equal(C.act(s,'foe','skill',0,true,'me0')[0].dmg,Math.round(37*1.15*.85))})
ok('隊友分工：補血、擋一擊、助攻',()=>{
  let s=C.start([u('x'),u('h','金','heal')],same('y'));s.me.us[0].hp=40;let r=C.assist(s,s.me.us[1],'foe0');assert.equal(r.kind,'heal');assert.equal(s.me.us[0].hp,58)
  s.me.us[0].hp=60;assert.equal(C.assist(s,s.me.us[1],'foe0').kind,'atk')
  s=C.start([u('x'),u('g','金','def')],same('y'));C.assist(s,s.me.us[1],'foe0');assert.ok(s.me.us[0].guard);assert.equal(C.act(s,'foe','skill',0,true,'me0')[0].dmg,Math.round(37*1.15*.5));assert.ok(!s.me.us[0].guard)
  s=C.start([u('x'),u('p','金','up')],same('y'));C.assist(s,s.me.us[1],'foe0');assert.equal(go(s,'skill',0,true,'foe1')[0].dmg,Math.round(37*1.15*1.25))})
ok('主角倒下換人接手、目標倒下自動換；7 回合後比血量，再比答對數',()=>{
  const s=S();s.me.us[0].hp=0;assert.equal(C.lead(s.me).id,'me1');s.foe.us[0].hp=0;assert.equal(go(s,'skill',0,true,'foe0')[0].u,'foe1')
  const t=S();for(let i=0;i<7;i++){assert.equal(C.over(t),false);C.end(t)}assert.equal(C.over(t),true);assert.equal(t.me.energy,3)
  assert.equal(C.result(t),'draw');t.me.right=1;assert.equal(C.result(t),'win');t.me.us[0].hp=50;assert.equal(C.result(t),'lose')})
ok('任何打法都會結束，血量與能量不出界',()=>{for(let n=0;n<3000;n++){const s=C.start(['wk','bj','ss','bl'].map(k=>u(k,'金木水火土'[n%5],C.HERO[k].as)).sort(()=>Math.random()-.5),['bl','a','b','c'].map(k=>u(k,'水',['atk','def','heal','up'][n%4])))
  while(!C.over(s)){for(const w of ['me','foe']){if(C.over(s))break;C.begin(s,w);const m=w==='me'?{cmd:s.me.energy>=3?'ult':['def','skill'][n%2],boost:0,ok:Math.random()<.6}:C.think(s,'hard');C.act(s,w,m.cmd,m.cmd==='skill'?m.boost:0,m.ok,C.aimOf(s,'even'));const L=C.lead(s[w]);for(const x of s[w].us)if(x!==L&&x.hp>0&&!C.over(s))C.assist(s,x,'foe1')
   for(const t of [s.me,s.foe]){assert.ok(t.energy>=0&&t.energy<=3);for(const x of t.us)assert.ok(Number.isInteger(x.hp)&&x.hp>=0&&x.hp<=x.max)}}C.end(s)}
  assert.ok(['win','lose','draw'].includes(C.result(s)))}})
ok('加成：攻擊、減傷、回合回血、開場能量',()=>{
  const s=C.start([{...u('x'),atk:50}],same('y'),{energy:1,heal:10},{cut:20,energy:1});assert.deepEqual([s.me.energy,s.foe.energy],[2,3])
  assert.equal(go(s,'skill',0,true)[0].dmg,Math.round(37*1.15*1.5*.8));s.me.us[0].hp=95;assert.deepEqual(C.end(s).map(e=>e.heal),[5]);assert.deepEqual(C.end(s),[])
  s.me.us[0].hp=50;s.foe.us.forEach(x=>x.hp=0);assert.deepEqual(C.end(s),[])})
/* 存檔 */
const ui=fs.readFileSync('src/shadow.js','utf8').replace(/\r\n/g,'\n'),gc=fs.readFileSync('src/gacha.js','utf8').split(/\r?\n/).find(x=>x.startsWith('const gcDay='))
const open=()=>{const c=fixture();c.run([gc,ui.slice(ui.indexOf('const shToday'),ui.indexOf('const shUnit='))].join('\n').replace(/^const /gm,'globalThis.'));c.run('saveDefaults();save.dan=0');return c}
const J=(c,s)=>JSON.parse(c.run(`JSON.stringify(${s})`)),D='2026-12-30'
ok('每天 3 位、同一位只算一次，隔天重來；練習不給獎',()=>{const c=open(),r=(k,x,d=D)=>c.run(`shRecord("${d}","${k}","${x}")`)
  assert.deepEqual([r('a','win'),r('a','win'),r('b','lose'),r('b','win'),r('c','draw'),r('d','win')],[5,0,2,0,5,0]);assert.equal(J(c,'save.dan'),12)
  assert.equal(r('a','win','2026-12-31'),5);assert.equal(c.run('shRecord("2026-12-31",undefined,"win")'),0);assert.deepEqual(J(c,'save.shadow'),{d:'2026-12-31',got:{a:5},t:'easy'})})
ok('舊存檔或壞掉的資料都能補好',()=>{const c=open();for(const v of ['undefined','null','[]','{d:3,got:5,t:9}'])assert.deepEqual(J(c,`shFix(${v})`),{d:'',got:{},t:'easy'});assert.deepEqual(J(c,'shFix({got:{a:999,b:5,c:"5"}}).got'),{b:5})})
ok('玩家當下的加成：讀神佛、靈台、神兵、天賦、星等，未解鎖不算；數字和神佛說明一致',()=>{
  const c=fixture(),fus=fs.readFileSync('src/fusion.js','utf8');c.run('globalThis.fuMap=globalThis.fuMap||new Map()')
  c.run(ui.slice(ui.indexOf('const SH_SF='),ui.indexOf('/* 不足 4 人')).replace(/^const /gm,'globalThis.').replace('function shPow(','globalThis.shPow=function('))
  const pow=(s,ids)=>JSON.parse(c.run(`JSON.stringify(shPow(${JSON.stringify(s)},${JSON.stringify(ids)}))`))
  const none=pow({},['wk','bj']);assert.deepEqual([none.atk,none.hp,none.cut,none.from],[0,0,0,[]]);assert.equal(c.run('shScore(shPow({},["wk"]))'),100)
  const s={sf:{eq:'laojun',on:['guanyin-0','juling-1','nanji-0'],dao:{guanyin:10,juling:29,nanji:10}},cleared:{1:1,t1:1,t3:1},relic:{lv:[4,0,0,0]},talents:{wk:{war:1,guard:1,self:0}},gacha:{own:{'b-yin':1,'h-bj':1}},bond:{}}
  s.bond[c.run('BOSS.yin.cy')]=25;const p=pow(s,['wk','yin','bj']);assert.deepEqual(p.us.map(x=>[x.atk,x.hp]),[[12+20+3,5+5],[12+30,5+30],[12+5,5+5]]);assert.equal(p.heal,2)
  assert.equal(pow({...s,cleared:{}},['wk']).atk,0)
  const T=JSON.parse(c.run('JSON.stringify(Object.fromEntries(Object.keys(SF).map(k=>[k,SF[k].bonus])))')),M=JSON.parse(c.run('JSON.stringify(SH_SF)'));assert.deepEqual(Object.keys(M).sort(),Object.keys(T).sort())
  for(const k in M)for(const [f,v] of Object.entries(M[k]))assert.match(T[k],{atk:new RegExp(`(全隊攻擊|對魔王的傷害) \\+${v}%`),hp:new RegExp(`全隊(最大)?血量 \\+${v}%`),lead:new RegExp(`主角攻擊 \\+${v}%`),cut:new RegExp(`(攻擊|傷害) −${v}%`),heal:new RegExp(`回 ${v}% 血`),energy:/能量 \+1/}[f],k+' '+f)})
ok('挑對手：2 位最接近＋1 位隨機；換一批輪完全班；切磋過的排後面',()=>{
  const pick=new Function(ui.slice(ui.indexOf('function shPick('),ui.indexOf('/* 不足 4 人'))+';return shPick')()
  const R=[100,104,110,130,150,180,200,240,260].map((score,i)=>({key:'k'+i,score,done:0})),third=new Set()
  for(let i=0;i<300;i++){const o=pick(R,106,new Set());assert.deepEqual(o.slice(0,2).map(r=>r.score).sort(),[104,110]);assert.equal(new Set(o).size,3);third.add(o[2].key)}assert.equal(third.size,7)
  for(let i=0;i<100;i++){const s=new Set(),a=[1,2,3].flatMap(()=>pick(R,100,s));assert.equal(new Set(a).size,9);assert.equal(pick(R,100,s).length,3)}
  const D2=R.map((r,i)=>({...r,done:i<3?1:0}));for(let i=0;i<100;i++)assert.ok(pick(D2,100,new Set()).every(r=>!r.done))
  for(const n of [1,2,3,4]){const s=new Set();for(let i=0;i<5;i++){const o=pick(R.slice(0,n),100,s);assert.equal(o.length,Math.min(3,n));assert.equal(new Set(o).size,o.length)}}})
const two=(first,a,b)=>{const c=open(),r=xs=>xs.forEach(x=>c.run(`shRecord("${x[2]||D}","${x[0]}","${x[1]}")`));r(first);c.run('globalThis.t_b=progressBase(save);globalThis.t_r=copyProgress(save)');r(a)
  c.run('globalThis.t_a=copyProgress(save);for(const k in save)delete save[k];Object.assign(save,copyProgress(t_r))');r(b);c.run('globalThis.t_m=mergeSave(t_a,save,t_b)');return {dan:J(c,'t_m.dan'),got:J(c,'t_m.shadow.got')}}
ok('兩台裝置合併：同一位只發一次、合計最多 3 位、妖丹與紀錄一致',()=>{
  assert.deepEqual(two([],[['a','win']],[['a','lose']]),{dan:5,got:{a:5}})
  assert.equal(two([],[['a','win']],[['b','lose']]).dan,7)
  const m=two([['a','lose']],[['b','win'],['c','win']],[['d','win'],['e','lose']]);assert.equal(Object.keys(m.got).length,3);assert.equal(m.dan,15)
  assert.equal(two([['a','win']],[],[['b','win','2026-12-31']]).dan,10)})
console.log(`影子挑戰 ${pass} 項通過`)
