// 戰場站位踩地測試：node tools/stage_ground_test.cjs
// 2026-12-16 使用者：「不是全螢幕時，角色離地或站在半空中」→ 背景鋪滿並對齊底部，地面不會被裁掉。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),css=fs.readFileSync('src/battle-responsive.css','utf8'),html=fs.readFileSync('public/index.html','utf8');
const GROUND=.32; /* 28 張戰場背景目視最窄的是祭賽國（約 32%），其餘約 35% 以上 */
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const rule='#stage{background-size:cover;background-position:center bottom;background-repeat:no-repeat}';
ok('戰場背景鋪滿、對齊底部、不重複貼',()=>{assert.ok(css.includes(rule),'src 缺規則');assert.ok(html.includes(rule),'public/index.html 沒有重建')});
ok('所有地面站位都在背景的地面範圍內',()=>{
  const names=['SLOT_D','SLOT_M','FPOS_D','FPOS_M','FPOS2_D','FPOS2_M','FDUO_D','FDUO_M','PPOS_D','PPOS_M','PPOS2_D','PPOS2_M','CPOS_D','CPOS_M'];
  for(const n of names){const m=g.match(new RegExp('(?:const |,)'+n+'=(\\[[^\\]]*\\]|\\{[^}]*\\})'));assert.ok(m,n+' 找不到');
    for(const p of [].concat(Function('return '+m[1])()))for(const [w,h] of [[1920,1080],[1920,940],[1366,625],[1280,560],[2560,900],[1024,768],[390,273],[768,430]]){
      const imgH=Math.max(h,w*9/16),ground=GROUND*imgH/h*100;assert.ok(p.b<ground,`${n} 離底 ${p.b}%，${w}×${h} 的地面只到 ${ground.toFixed(1)}%`)}}});
console.log(pass+' 項戰場站位踩地測試通過');
