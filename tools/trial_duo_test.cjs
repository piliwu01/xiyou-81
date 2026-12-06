// 卷末試煉雙魔王同大小、中頭目大小測試：node tools/trial_duo_test.cjs
// 2026-12-06 使用者：卷末試煉兩隻魔王地位相等，大小要一樣。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8');let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const D=new Function(g.match(/const FDUO_D=[^;]+;/)[0].replace('const ','var ')+';return [FDUO_D,FDUO_M]')();
ok('電腦、手機兩個站位框一樣大、一前一後上下錯開（落差 8～15%），左右不重疊',()=>{for(const [a,b] of D){assert.equal(a.h,b.h);assert.equal(a.w,b.w);assert.ok(b.b-a.b>=8&&b.b-a.b<=15,'上下錯開');assert.ok(a.l+a.w/2<=b.l-b.w/2+1,'重疊');assert.ok(a.l-a.w/2>=0&&b.l+b.w/2<=53,'出界或靠近我方')}});
ok('沒有小妖的雙魔王才用並排站位；兩隻都取較矮那隻的高度',()=>{assert.match(g,/const duo=\(\)=>!!\(stage&&stage\.boss2&&!pnum\(\)\)/);
  assert.match(g,/if\(u\.boss&&duo\(\)\)foes\.forEach\(o=>\{if\(o!==u&&o\.boss&&o\.pos\)h=Math\.min\(h,hOf\(o\.pos,idleSpriteRatio\(o\)\)\)\}\)/)});
ok('開戰時兩隻魔王都放在並排站位',()=>{assert.match(g,/pos:duo\(\)\?dpos\(\)\[0\]:fpos\(\)\[0\]\}/);assert.match(g,/pos:pnum\(\)\?ppos\(\)\[0\]:dpos\(\)\[1\]\}/);assert.match(g,/f\.boss&&du\?dpos\(\)\[Math\.min\(bossN\+\+,1\)\]/)});
// 2026-12-06 加：中頭目／搭檔不能太小（站位框加寬），也不比主魔王高
ok('中頭目與搭檔的主站位框夠寬（電腦 ≥ 18%、手機 ≥ 20%），寬圖不會被擠成很矮',()=>{
  const G=k=>new Function(g.match(new RegExp('const '+k+'=[^;]+;'))[0].replace(/const /g,'var ')+';return '+k)();
  const c=new Function(g.match(/const CPOS_D=[^;]+;/)[0].replace(/const /g,'var ')+';return [CPOS_D,CPOS_M]')();
  const p=new Function(g.match(/const PPOS_D=[^;]+;/)[0].replace(/const /g,'var ')+';return [PPOS_D,PPOS_M]')();
  const p2=new Function(g.match(/const PPOS2_D=[^;]+;/)[0].replace(/const /g,'var ')+';return [PPOS2_D,PPOS2_M]')();
  for(const q of [c[0][0],p[0][0],p2[0][0],p2[0][1]])assert.ok(q.w>=18,JSON.stringify(q));
  for(const q of [c[1][0],p[1][0],p2[1][0],p2[1][1]])assert.ok(q.w>=20,JSON.stringify(q))});
ok('中頭目／搭檔最多主魔王高度的 90%',()=>{assert.match(g,/if\(u\.partner\)\{const mb=foes\.find\(o=>o\.boss&&!o\.partner&&o\.pos\);if\(mb\)h=Math\.min\(h,hOf\(mb\.pos,idleSpriteRatio\(mb\)\)\*\.9\)\}/)});
// 2026-12-06 加：收服的寬圖妖怪當隊友不再被擠小（我方站位框寬度）
ok('我方站位框：同排間距內盡量寬（電腦前三格 19%、最右格 17%；手機 19%／最右 17%），高度不變',()=>{
  const [D,M]=new Function(g.match(/const SLOT_D=[^;]+;/)[0].replace(/const /g,'var ')+';'+g.match(/const SLOT_M=[^;]+;/)[0].replace(/const /g,'var ')+';return [SLOT_D,SLOT_M]')();
  assert.deepEqual(D.map(q=>q.w),[19,19,19,17]);assert.deepEqual(M.map(q=>q.w),[19,19,19,17]);
  assert.deepEqual(D.map(q=>q.h),[25,22,25,22]);assert.deepEqual(M.map(q=>q.h),[25,22,25,22]);
  for(const S of [D,M]){assert.ok(S[3].l+S[3].w/2<=100,'最右格出界');for(const [a,b] of [[0,2],[1,3]])assert.ok(S[b].l-S[a].l>=(S[a].w+S[b].w)/2-1,'同排框重疊')}});
console.log(pass+' 項角色大小測試通過');
