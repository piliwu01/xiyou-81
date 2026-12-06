// 編隊版面測試：node tools/party_layout_test.cjs
// 2026-12-06 使用者回報 iPad 編隊的天賦點數被遮住：中段被壓得比右欄矮，右欄（天賦鈕）溢出後被下方提示條蓋住。
const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('src/lobby.css','utf8');
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
ok('編隊中段不能壓縮到比內容矮（flex:1 0 auto），太高時改由整頁捲動',()=>{
  assert.match(css,/\.pt-mid\{display:grid;grid-template-columns:1fr 340px;gap:12px;min-height:0;flex:1 0 auto\}/);
  assert.match(css,/\.pt-wrap\{[^}]*height:100%;overflow:auto;/)});
ok('天賦鈕在右欄（主角格才有）',()=>{const g=fs.readFileSync('src/game.js','utf8');assert.match(g,/if\(ptSlot==='main'\)h\+=`<button class="pt-back tl-entry" data-talents=/)});
console.log(pass+' 項編隊版面測試通過');
