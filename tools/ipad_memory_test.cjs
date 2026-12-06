// iPad 記憶體測試：node tools/ipad_memory_test.cjs
// 2026-12-06 使用者 iPad 又跳出「此網站反覆發生問題」。正式站一開網頁就下載 207 張動作圖（約 20 MB、解碼後約 250 MB）。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),css=fs.readFileSync('src/extra.css','utf8');
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
ok('開網頁時不再下載全部動作圖：頂層只標記缺圖，不 new Image',()=>{
  assert.match(g,/Object\.entries\(FRAME_POSES\)\.forEach\(\(\[fr,poses\]\)=>\["wind","atk","fol"\]\.forEach\(k=>\{if\(!poses\.includes\(k\)\)frBad\.add\(k\+fr\)\}\)\);/);
  assert.doesNotMatch(g,/Object\.entries\(FRAME_POSES\)[^\n]*new Image/)});
ok('開戰時只預載這一場上場角色的動作圖',()=>{
  assert.match(g,/const preFrames=units=>units\.forEach\(u=>\{const fr=u&&u\.fr;if\(!fr\|\|!FRAME_POSES\[fr\]\)return;/);
  assert.match(g,/preFrames\(\[\.\.\.party,\.\.\.foes\]\);/)});
ok('待機圖量完比例就放掉圖片，不一直佔記憶體',()=>{assert.match(g,/base\.ratio=image\.naturalWidth\/image\.naturalHeight;base\.image=null;/)});
ok('觸控裝置的覺醒金光只用一層光暈',()=>{assert.match(css,/@media \(hover:none\) and \(pointer:coarse\)\{\.u\.awk:not\(\.flash\):not\(\.swing\):not\(\.broken\) \.spr img\{filter:drop-shadow\(0 0 6px rgba\(255,206,84,\.95\)\)\}\}/)});
console.log(pass+' 項 iPad 記憶體測試通過');
