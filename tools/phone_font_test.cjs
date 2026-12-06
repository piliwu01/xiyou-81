// 手機戰鬥字級測試：node tools/phone_font_test.cjs
// 2026-12-06 手機可讀性總檢查：手機戰鬥畫面的招式提示、血量、屬性小方塊只有 9～11 px；使用者選方案 B（重排加大）。
// 只檢查樣式檔：手機直拿限寬 699 px 以下（iPad 直拿 700 px 以上維持平板設定）、手機橫拿限高 600 px 以下。
const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('src/battle-responsive.css','utf8');
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const i=css.indexOf('/* 手機字級加大（方案 B');assert.ok(i>0,'找不到方案 B 區塊');const blk=css.slice(i);
const sec=q=>{const a=blk.indexOf(q);assert.ok(a>=0,q+' 找不到');let d=0,j=blk.indexOf('{',a);for(let k=j;k<blk.length;k++){if(blk[k]==='{')d++;else if(blk[k]==='}'&&--d===0)return blk.slice(j,k)}};
const px=(s,sel)=>{const m=s.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\{[^}]*font-size:(\\d+)px'));assert.ok(m,sel+' 沒有字級');return +m[1]};
const P=sec('@media (max-width:699px) and (orientation:portrait)'),L=sec('@media (orientation:landscape) and (max-height:600px)');
ok('直拿只到 699 px（不影響 iPad 直拿）',()=>{assert.doesNotMatch(blk,/max-width:1100px/)});
ok('直拿：招式提示 13 px、血量 13 px、屬性小方塊 12 px、唐僧泡泡 12 px',()=>{
  assert.equal(px(P,'#game #menu .mi em'),13);assert.equal(px(P,'#game .hpx'),13);assert.equal(px(P,'#game #tags .hpt .chip'),12);assert.equal(px(P,'#game .tsface q'),12)});
ok('橫拿：招式提示至少 11 px、血量與屬性小方塊 12 px、隊友名字 13 px',()=>{
  assert.ok(px(L,'#game #menu .mi em')>=11);assert.equal(px(L,'#game .hpx'),12);assert.equal(px(L,'#game #tags .hpt .chip'),12);assert.equal(px(L,'#game #plist .pr .n'),13)});
ok('招式提示放在名稱下方，但「道具・戰術」「戰術」「返回」維持同一行',()=>{
  assert.match(blk,/\.mi\[data-cmd\]:not\(\[data-cmd=more\]\):not\(\[data-cmd=tac\]\):not\(\[data-cmd=back\]\)\{[^}]*flex-direction:column/)});
ok('劇情與選角時橫拿戰場仍佔滿（寫在加寬右欄之後）',()=>{
  const a=blk.indexOf('grid-template-columns:minmax(0,1fr) clamp(290px'),b=blk.lastIndexOf('body:has(#story.on) #game');assert.ok(a>0&&b>a)});
console.log(pass+' 項手機戰鬥字級測試通過');
