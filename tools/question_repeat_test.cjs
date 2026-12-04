// 題目不重複測試：node tools/question_repeat_test.cjs
// 2026-12-04 使用者：題庫 100 題之前不重複。用實際遊戲的 draw()／pickFresh() 驗證。
const fs=require('node:fs'),assert=require('node:assert/strict');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc='));
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const J=(c,e)=>JSON.parse(c.run('JSON.stringify('+e+')'));
let pass=0;const test=(name,fn)=>{fn();pass++;console.log('通過：'+name)};
const bank=(c,e,m,h,tag='')=>c.run(`stage=null;save.qh=[];EASY=[];MED=[];HARD=[];
  for(const [list,n,k] of [[EASY,${e},'易'],[MED,${m},'中'],[HARD,${h},'難']])for(let i=0;i<n;i++)list.push({q:k+'題'+i+'${tag}',a:['對','錯1','錯2','錯3'],t:'',x:''})`);
const drawMany=(c,n,kinds)=>J(c,`Array.from({length:${n}},(_,i)=>draw(${JSON.stringify(kinds)}[Math.floor(Math.random()*${kinds.length})]).q)`);
const minGap=list=>{const last=new Map();let g=Infinity;list.forEach((q,i)=>{if(last.has(q))g=Math.min(g,i-last.get(q));last.set(q,i)});return g};
test('同一難度 300 題：連抽 300 題完全不重複',()=>{const c=fixture();bank(c,0,300,0);const a=drawMany(c,300,['m']);assert.equal(new Set(a).size,300)});
test('三種難度各 120 題、混著抽 600 題：同一題再出現至少隔 100 題',()=>{const c=fixture();bank(c,120,120,120);
  const a=drawMany(c,600,['e','m','h']);assert.ok(minGap(a)>=100,'最短間隔 '+minGap(a))});
test('題庫只有 30 題：做完 30 題才重複，之後同一題至少隔 22 題',()=>{const c=fixture();bank(c,0,30,0);const a=drawMany(c,120,['m']);
  assert.equal(new Set(a.slice(0,30)).size,30);assert.ok(minGap(a)>=22,'最短間隔 '+minGap(a))});
test('真亂數：同難度 150 題抽 1000 題，同一題至少隔 100 題、而且每輪順序不同',()=>{const c=fixture();c.Math.random=Math.random;bank(c,0,150,0);const a=drawMany(c,1000,['m']);
  assert.ok(minGap(a)>=100,'最短間隔 '+minGap(a));assert.equal(new Set(a.slice(0,150)).size,150);assert.notDeepEqual(a.slice(150,300),a.slice(0,150))});
test('真亂數：題庫 400 題，先全部輪過一次才重複',()=>{const c=fixture();c.Math.random=Math.random;bank(c,0,400,0);const a=drawMany(c,400,['m']);assert.equal(new Set(a).size,400)});
test('記錄存在存檔、最多 500 筆',()=>{const c=fixture();bank(c,0,700,0);drawMany(c,650,['m']);assert.equal(J(c,'save.qh.length'),500)});
test('重新整理（題目重新載入）後仍避開上次的 100 題',()=>{const c=fixture();bank(c,0,200,0);const a=drawMany(c,100,['m']);
  c.run(`MED=[];for(let i=0;i<200;i++)MED.push({q:'中題'+i,a:['對','錯1','錯2','錯3'],t:'',x:''})`);const b=drawMany(c,100,['m']);
  assert.equal(new Set([...a,...b]).size,200)});
test('指定難度沒有題目時照舊向其他難度借題',()=>{const c=fixture();bank(c,50,0,0);const a=drawMany(c,40,['h']);assert.equal(new Set(a).size,40);assert.ok(a.every(q=>q.startsWith('易')))});
test('舊存檔的 qh 不是陣列也不會出錯',()=>{const c=fixture();bank(c,0,20,0);c.run('save.qh="壞掉"');assert.equal(drawMany(c,5,['m']).length,5);assert.equal(J(c,'Array.isArray(save.qh)'),true)});
console.log(pass+' 項題目不重複測試通過');
