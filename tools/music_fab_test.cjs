// 右下角音樂圓鈕測試：node tools/music_fab_test.cjs
// 2026-12-06 使用者選方案 B：大廳、開頭以外的每個畫面，右下角固定一顆音樂圓鈕（開／小聲／關）。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),h=fs.readFileSync('src/body.html','utf8'),css=fs.readFileSync('src/extra.css','utf8');
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
ok('畫面上有一顆 data-bgm="round" 的圓鈕，有無障礙名稱',()=>{
  assert.equal((h.match(/id="musfab"/g)||[]).length,1);assert.match(h,/<button id="musfab" data-bgm="round" type="button" aria-label="[^"]+"/)});
ok('三個音樂鈕共用同一個切換（點了都跑 bgmCycle），圓鈕只換狀態字並更新無障礙名稱',()=>{
  assert.match(g,/document\.querySelectorAll\("\[data-bgm\]"\)\.forEach\(b=>b\.onclick=e=>\{e\.stopPropagation\(\);bgmCycle\(\)\}\)/);
  assert.match(g,/if\(b\.dataset\.bgm==="round"\)\{b\.lastElementChild\.textContent=t;b\.setAttribute\("aria-label","切換音樂，目前："\+t\)\}else b\.textContent="♪ 音樂："\+t/);
  assert.equal((h.match(/data-bgm/g)||[]).length,3)});
ok('同一畫面不重複：大廳、開頭畫面藏起圓鈕',()=>{assert.match(css,/body:has\(#titlescr\.on\) #musfab,body:has\(#lobby\.on\) #musfab\{display:none\}/)});
ok('圓鈕固定在右下角，層級在面板之上、說明框之下（44 < 45）',()=>{
  assert.match(css,/#musfab\{position:fixed;right:12px;bottom:12px;z-index:44;/);assert.match(css,/#coach\{z-index:45\}/)});
ok('留出右下角：編隊、天賦一律；手機與直立平板的彈出畫面、籤筒、鎮妖塔底部留 58px',()=>{
  assert.match(css,/body #party\{padding-bottom:58px\}/);assert.match(css,/body #talentov\{padding-bottom:58px\}body #talentov \.talent-panel\{max-height:100%\}/);
  const i=css.indexOf('@media(max-width:900px){',css.indexOf('#musfab'));assert.ok(i>0,'找不到 900px 留白');const m=css.slice(i);
  for(const r of [/body \.ov:not\(#coach\):not\(#buffov\):not\(#qov\):not\(#story\)\{padding-bottom:58px\}/,/body #lab \.panel\{max-height:100%\}/,/body #help \.panel\.hp\{height:100%\}/,/body \.gcbox,body \.twbox\{padding-bottom:58px\}/])assert.match(m,r)});
ok('魔王倒下等點擊時，點音樂鈕只切音樂、不跳過台詞',()=>{
  assert.match(g,/if\(e\.type==="click"&&e\.target\.closest&&e\.target\.closest\("\[data-bgm\]"\)\)return;/)});
console.log(pass+' 項音樂圓鈕測試通過');
