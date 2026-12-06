# 自動對戰測試頁產生器（範本）：從 index.html 產生 zz-sim.html，在瀏覽器裡用機器人大量對戰。
# 用法：python sim_harness.py <專案資料夾>      然後開 http://localhost:<port>/zz-sim.html?fast=1
# 在頁面執行：await __sim([關卡id,...], 答對率, 場數, 守護神key)  → {out:{id:[勝場, 平均回合]}, errs:[...]}
#   主角：window.__main="bj"（預設 wk）；指定靈台方寸能力：window.__on=[...]
# 注意：這是《取經八十一難》的版本，變數名（STAGES、BOSS、makeTrial、startBattle、lastResult、save.sf…）
#       與插入點 ANCHOR 要依新專案調整。測完刪除 zz-sim.html。
import os, sys
os.chdir(sys.argv[1] if len(sys.argv) > 1 else '.')
s = open('index.html', encoding='utf-8').read()
SAVE_KEY, BANK_KEY = 'xiyou-ch1-v1', 'xiyou-bank-v1'
STAGE_N, VOL_N = 32, 8
head = r'''<script>
(()=>{
const q=[];for(const d of["基本","進階","挑戰"])for(let i=0;i<40;i++)q.push({題目:"測試"+d+i,答案:"a",錯誤選項:["b","c","d"],難度:d});
localStorage.setItem('%BANK%',JSON.stringify({mode:"replace",at:Date.now(),data:{題目:q}}));
const c={};for(let i=1;i<=%SN%;i++)c[i]=3;for(let v=1;v<=%VN%;v++)c["t"+v]=3;
const old=JSON.parse(localStorage.getItem('%SAVE%')||'{}');
localStorage.setItem('%SAVE%',JSON.stringify({cleared:c,caught:{},tut:{skip:1,sfskip:1,featskip:1},sf:old.sf||{eq:"",dao:{},on:[]}}));
const rST=window.setTimeout.bind(window),rCT=window.clearTimeout.bind(window);window.__rST=rST;
let vnow=0,seq=0,pumping=false;const Q=[];const mc=new MessageChannel();
const sched=()=>{if(!pumping&&Q.length){pumping=true;mc.port1.postMessage(0)}};
mc.port2.onmessage=()=>{pumping=false;if(!Q.length)return;let bi=0;for(let i=1;i<Q.length;i++)if(Q[i].t<Q[bi].t||(Q[i].t===Q[bi].t&&Q[i].s<Q[bi].s))bi=i;const it=Q.splice(bi,1)[0];if(it.t>vnow)vnow=it.t;try{it.fn(...it.a)}catch(e){console.error(e)}sched()};
window.__virt=true;
window.setTimeout=(fn,ms=0,...a)=>{if(!window.__virt||typeof fn!=="function")return rST(fn,ms,...a);const s=++seq;Q.push({fn,t:vnow+(+ms||0),s,a});sched();return -s};
window.clearTimeout=id=>{if(id<0){const i=Q.findIndex(x=>x.s===-id);if(i>=0)Q.splice(i,1)}else rCT(id)};
window.requestAnimationFrame=cb=>window.setTimeout(()=>cb(performance.now()),16); /* 隱藏面板 rAF 不跑 */
})();
</script>'''.replace('%BANK%', BANK_KEY).replace('%SAVE%', SAVE_KEY).replace('%SN%', str(STAGE_N)).replace('%VN%', str(VOL_N))
s = s.replace('<head>', '<head>' + head, 1)
ANCHOR = 'const openMap=()=>{setRet("map");'   # 任一行唯一、位於頂層、在 startBattle 等定義之後的程式
assert s.count(ANCHOR) == 1, '找不到插入點，請更新 ANCHOR'
s = s.replace(ANCHOR, '''
window.__start=i=>{document.querySelectorAll('.on').forEach(e=>{if(e.id!=='game')e.classList.remove('on')});Object.keys(BOSS).forEach(k=>save.caught[k]=1);
  stage=typeof i==="string"?makeTrial(+i.slice(1)):STAGES.find(x=>x.id===i);pickMain=window.__main||"wk";pickAllies=["wk","bj","ss","bl"].filter(x=>x!==pickMain);lastResult=null;startBattle()};
window.__res=()=>lastResult&&{r:lastResult.r,round};
window.__setsf=k=>{save.sf.eq=k;save.sf.dao[k]=60;save.sf.on=window.__on||(k?[k+"-0",k+"-1",k+"-2"]:[]);persist()};
''' + ANCHOR)
s = s.replace('</body>', r'''<script>
window.__sim=async(ids,P,N,sf="")=>{
  const mc2=new MessageChannel(),qq=[];mc2.port2.onmessage=()=>{const r=qq.shift();r&&r()};const w=()=>new Promise(r=>{qq.push(r);mc2.port1.postMessage(0)});
  const $=id=>document.getElementById(id),out={},errs=[];window.addEventListener('error',e=>errs.push(e.message));
  __setsf(sf);
  for(const id of ids){let win=0,rs=0;
    for(let n=0;n<N;n++){__start(id);const t0=performance.now();
      while(!__res()){
        if(performance.now()-t0>60000){errs.push('timeout '+id);break}
        if($('qov').classList.contains('on')&&!$('q-o').querySelector('.opt:disabled')){
          const tag=$('q-tag').textContent,p=P+(/易|基本/.test(tag)?.15:/難|挑戰/.test(tag)?-.15:0),ok=Math.random()<p;
          [...$('q-o').querySelectorAll('.opt')].find(x=>ok?x.textContent.slice(1,2)==='a':x.textContent.slice(1,2)!=='a').click();
        }else if($('menu').classList.contains('on')){
          const m=$('menu'),g=k=>{const b=m.querySelector('[data-cmd='+k+']');return b&&!b.disabled?b:null};
          if(m.querySelector('[data-cmd=back]'))m.querySelector('[data-cmd=back]').click();
          else{const b=g('ult')||g('sf')||g('spc')||g('rev')||g('gourd')||g('skill')||g('atk');if(b)b.click()}
        }
        await w()}
      const r=__res();if(r&&r.r==='win'){win++;rs+=r.round}}
    out[id]=[win,win?Math.round(rs/win):0]}
  return {out,errs:errs.slice(0,5)}};
</script></body>''')
open('zz-sim.html', 'w', encoding='utf-8').write(s)
print('已產生 zz-sim.html（網址要加 ?fast=1）')
