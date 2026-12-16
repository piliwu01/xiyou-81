// 今日一難測試：node tools/daily_test.cjs
// 2026-12-16 使用者「放進遊戲」：規則傷害、蓋章與升級、集章獎勵、換月、兩台裝置合併不重複領。
const fs=require('node:fs'),assert=require('node:assert/strict');
const rules=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const fixture=new Function('require',rules.slice(0,rules.indexOf('const pc='))+'\nreturn fixture;')(require);
const g=fs.readFileSync('src/game.js','utf8'),gc=fs.readFileSync('src/gacha.js','utf8').replace(/\r\n/g,'\n'),dy=fs.readFileSync('src/daily.js','utf8').replace(/\r\n/g,'\n'),html=fs.readFileSync('src/body.html','utf8');
const line=n=>{const l=gc.split('\n').find(x=>x.startsWith('const '+n+'='));assert.ok(l,n);return l};
const core=[line('gcDay'),line('gcG'),line('gcTicket'),dy.slice(0,dy.indexOf('let dyGen=0'))].join('\n').replace(',DY_TURNS=',';globalThis.DY_TURNS=').replace(/^const /gm,'globalThis.');
const open=()=>{const c=fixture();c.run(core);return c};
const J=(c,s)=>JSON.parse(c.run(`JSON.stringify(${s})`));
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
/* 依招式與對錯打一場，回傳每題傷害與剩餘血量 */
const play=(c,id,seq)=>J(c,`(()=>{let s={n:0,run:0,brk:false,hp:DY_FOES.${id}.hp};return ${JSON.stringify(seq)}.map(([k,ok])=>{s=dyStep("${id}",s,k,ok);return s.hp})})()`);
ok('五隻妖怪的規則和說明文字相符',()=>{const c=open();
  assert.deepEqual(play(c,'huangfeng',[['e',1],['e',1],['e',0],['e',1]]),[55,22,22,0]);
  assert.deepEqual(play(c,'baigu',[['e',1],['h',1],['e',1],['e',1]]),[67,49,11,0]);
  assert.deepEqual(play(c,'honghai',[['e',0],['h',1],['e',0],['e',1],['e',1]]),[80,35,40,15,0]);
  assert.deepEqual(play(c,'niumo',[['h',1],['h',0],['h',1]]),[65,65,0]);
  assert.deepEqual(play(c,'liuer',[['h',1],['e',1],['e',1],['e',0],['e',1]]),[55,30,5,5,0]);
  assert.equal(J(c,'DY_FOES.liuer.retry'),true);
  for(const id of J(c,'DY_IDS'))assert.equal(play(c,id,Array(5).fill(['e',1])).at(-1),0,id+'：全部答對易題也要打得倒')});
ok('每天（台北時間 0:00）換一隻，五天輪完一圈',()=>{const c=open();
  const at=s=>J(c,`dyToday(Date.parse("${s}"))`);
  assert.deepEqual(at('2026-12-16T15:59:59Z'),{...at('2026-12-16T00:00:00Z')});assert.equal(at('2026-12-16T16:00:00Z').d,17);
  assert.notEqual(at('2026-12-16T15:59:59Z').foe,at('2026-12-16T16:00:00Z').foe);
  assert.equal(new Set([1,2,3,4,5].map(d=>at(`2026-12-0${d}T04:00:00Z`).foe)).size,5);assert.equal(at('2026-12-31T16:00:00Z').m,'2027-01')});
ok('到 5、勝 8；到升級勝只補 3；再練不重複給',()=>{const c=open();c.run('save.dan=0');
  assert.deepEqual(J(c,'dyRecord("2026-12",16,false)'),{first:true,up:false,dan:5,tix:0,stamp:1});
  assert.equal(J(c,'dyRecord("2026-12",16,false)').dan,0);assert.equal(J(c,'save.daily.d[16]'),1);
  const up=J(c,'dyRecord("2026-12",16,true)');assert.equal(up.up,true);assert.equal(up.dan,3);
  for(const w of ['true','false'])assert.equal(J(c,`dyRecord("2026-12",16,${w})`).dan,0);
  assert.equal(J(c,'save.daily.d[16]'),2);assert.equal(J(c,'save.dan'),8)});
ok('集章獎勵照表發一次，整月共 25 妖丹與 5 支籤',()=>{const c=open();c.run('save.dan=0;save.gacha.tix=0');const got=[];
  for(let d=1;d<=31;d++){const r=J(c,`dyRecord("2026-12",${d},false)`);if(r.mile)got.push([d,r.mile[1]]);assert.equal(r.dan,5)}
  assert.deepEqual(got,J(c,'DY_MILES.map(x=>[x[0],x[1]])'));
  assert.equal(J(c,'save.dan'),31*5+25);assert.equal(J(c,'save.gacha.tix'),5);
  assert.equal(J(c,'dyTickets(save.daily)'),0)});
ok('換月換新日曆，不倒扣妖丹，籤可以再領',()=>{const c=open();c.run('save.dan=0;save.gacha.tix=0');
  for(const d of [30,31])c.run(`dyRecord("2026-12",${d},true)`);assert.equal(J(c,'save.dan'),16);
  for(const d of [1,2])c.run(`dyRecord("2027-01",${d},false)`);
  assert.deepEqual(J(c,'save.daily'),{m:'2027-01',d:{1:1,2:1}});assert.equal(J(c,'save.dan'),26);assert.equal(J(c,'save.gacha.tix'),2)});
ok('存檔壞掉或舊存檔沒有這一欄，都能補成空日曆',()=>{const c=open();
  for(const v of ['undefined','null','[]','{m:3,d:5}'])assert.deepEqual(J(c,`dyFix(${v})`),{m:'',d:{}});
  assert.deepEqual(J(c,'dyFix({m:"2026-12",d:{0:1,32:1,3:9,4:"2",5:1}})'),{m:'2026-12',d:{5:1}})});
/* 兩台裝置從同一份進度出發，各自玩，再合併 */
const two=(start,a,b)=>{const c=open();c.run('save.dan=0;save.gacha.tix=0');start.forEach(x=>c.run(`dyRecord(${x})`));
  c.run('globalThis.t_base=progressBase(save);globalThis.t_raw=copyProgress(save)');a.forEach(x=>c.run(`dyRecord(${x})`));
  c.run('globalThis.t_a=copyProgress(save);for(const k in save)delete save[k];Object.assign(save,copyProgress(t_raw))');b.forEach(x=>c.run(`dyRecord(${x})`));
  c.run('globalThis.t_m=mergeSave(t_a,save,t_base)');return {dan:J(c,'t_m.dan'),daily:J(c,'t_m.daily'),tix:J(c,'t_m.gacha.tix'),
    late:J(c,'(()=>{for(const k in save)delete save[k];Object.assign(save,copyProgress(t_m));return dyTickets(save.daily)})()')}};
const D=(d,w,m='2026-12')=>`"${m}",${d},${w}`;
ok('兩台裝置同一天都打：只算一次，取「勝」',()=>{
  const r=two([],[D(16,true)],[D(16,false)]);assert.equal(r.dan,8);assert.deepEqual(r.daily.d,{16:2});
  assert.equal(two([D(16,false)],[D(16,true)],[D(16,true)]).dan,8)});
ok('兩台裝置同時領到集章妖丹與籤：只發一份',()=>{
  const r=two([1,2,3,4].map(d=>D(d,true)),[D(5,true)],[D(5,true)]);assert.equal(r.dan,50);assert.equal(r.tix+r.late,1);
  const t=two([D(1,true)],[D(2,true)],[D(2,true)]);assert.equal(t.tix+t.late,1)});
ok('分開玩、合起來才達標：補發集章妖丹與籤',()=>{
  const r=two([1,2,3].map(d=>D(d,true)),[D(4,true)],[D(5,true)]);assert.equal(r.dan,50);
  const t=two([],[D(1,true)],[D(2,true)]);assert.equal(t.tix,0);assert.equal(t.late,1)});
ok('一台已換月：留新日曆，兩邊賺的妖丹都保留',()=>{
  const r=two([D(30,true)],[D(31,true)],[D(1,true,'2027-01')]);assert.deepEqual(r.daily,{m:'2027-01',d:{1:2}});assert.equal(r.dan,24)});
ok('教學與規則頁的數字由程式帶入，畫面元件齊全',()=>{
  assert.match(g,/daily:\{g:"feat",t:"今日一難",d:`[^`]*\$\{DY_GAIN\.done\} 妖丹[^`]*\$\{DY_GAIN\.win\} 妖丹/);assert.match(g,/\{t:"今日一難",art:/);assert.match(dy,/coach\("daily"\)/);
  const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));for(const m of dy.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.has(m[1]),m[1]);
  const c=open();for(const id of J(c,'DY_IDS')){const f=J(c,'DY_FOES.'+id);assert.ok(J(c,`!!BOSS.${id}`));
    for(const p of [`bg-${f.bg}`,`px-${id}`,`atk-${id}`])assert.ok(fs.existsSync(`public/art/${p}.webp`),p)}
  assert.equal(J(c,'TUT.daily.d').length<=125,true)});
console.log(pass+' 項今日一難測試通過');
