// 編隊版面測試：node tools/party_layout_test.cjs
// 2026-12-06 使用者回報 iPad 編隊的天賦點數被遮住：中段被壓得比右欄矮，右欄（天賦鈕）溢出後被下方提示條蓋住。
const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('src/lobby.css','utf8');
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
ok('編隊中段不能壓縮到比內容矮（flex:1 0 auto），太高時改由整頁捲動',()=>{
  assert.match(css,/\.pt-mid\{display:grid;grid-template-columns:1fr 340px;gap:12px;min-height:0;flex:1 0 auto\}/);
  assert.match(css,/\.pt-wrap\{[^}]*height:100%;overflow:auto;/)});
ok('天賦鈕在右欄（主角格才有）',()=>{const g=fs.readFileSync('src/game.js','utf8');assert.match(g,/if\(ptSlot==='main'\)\{const tUsed=[^`]*h\+=`<button class="pt-back tl-entry\$\{tLeft\?" tl-left":""\}" data-talents=/)});
ok('天賦鈕是朱漆牌，還有點數沒配時發光並顯示可配點數',()=>{const g=fs.readFileSync('src/game.js','utf8'),css=fs.readFileSync('src/talents.css','utf8');
  assert.ok(g.includes('<span class="tl-seal">可配 ${tLeft} 點！</span>'));assert.ok(g.includes('tLeft=Math.max(0,tCap-tUsed)'));
  assert.match(css,/#party \.tl-entry\{[^}]*border-image:url\(art\/btn-red\.webp\)/);assert.match(css,/#party \.tl-entry\.tl-left\{animation:tlGlow/);
  assert.ok(!/@keyframes tlGlow\{[^}]*scale/.test(css),'發光不能縮放按鈕')});
ok('陣容提醒在上排標題列（不在底下另佔一條），出戰說明不重複',()=>{const h=fs.readFileSync('src/body.html','utf8'),g=fs.readFileSync('src/game.js','utf8');
  assert.match(h,/<header class="pt-head">[^\n]*<div class="pt-note" id="pt-note"[^>]*><\/div><button class="pt-back" id="pt-back">/);
  assert.equal((h.match(/id="pt-note"/g)||[]).length,1);assert.ok(!g.includes('"這組陣容會用在下一次出戰"'));assert.ok(h.includes('會自動記住，用在下一次出戰'))});
ok('會窩裡反的妖怪隊友，上排格子有紅光與「窩裡反 N%」印章；反叛率 0% 不顯示',()=>{const g=fs.readFileSync('src/game.js','utf8'),css=fs.readFileSync('src/lobby.css','utf8');
  assert.ok(g.includes('ptSlotHtml(id,"隊友 "+(i+1),String(i),false,CH[id]?0:rateOf(id,a.filter(x=>!CH[x]).length,unitOf(id).mst,eq))'));
  assert.ok(g.includes('${rp?`<span class="pt-rsk" aria-hidden="true">⚠ 窩裡反 ${rp}%</span>`:""}'));
  assert.match(css,/\.pt-slot\.pt-risk\{animation:ptRisk/);assert.ok(!/@keyframes ptRisk\{[^}]*scale/.test(css),'紅光不能縮放格子')});
console.log(pass+' 項編隊版面測試通過');
