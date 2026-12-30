// 4 對 4 勝率試算：node shadow-preview/sim.cjs [場數]
const C=require('./core.js'),N=+process.argv[2]||4000,R=Math.random
const P={'較弱':[.55,.45,.3],'一般':[.75,.62,.48],'較強':[.9,.8,.68]}
const low=S=>C.live(S.foe).slice().sort((a,b)=>a.hp-b.hp)[0].id
const PLAN={
 只出招:S=>({cmd:'skill',boost:0,t:C.lead(S.foe).id}),
 會用能量:S=>({cmd:S.me.energy>=3?'ult':'skill',boost:0,t:low(S)}),
 愛蓄力:S=>({cmd:'skill',boost:Math.min(2,S.me.energy),t:low(S)}),
 常防禦:S=>({cmd:S.me.energy>=3?'ult':S.round%2?'def':'skill',boost:0,t:low(S)}),
 亂按:S=>({cmd:S.me.energy>=3&&R()<.5?'ult':R()<.2?'def':'skill',boost:Math.floor(R()*(Math.min(2,S.me.energy)+1)),t:C.live(S.foe)[Math.floor(R()*C.live(S.foe).length)].id})}
function play(a,b,p,plan,tier){
 const S=C.start(a,b)
 while(!C.over(S))for(const w of ['me','foe']){
  if(C.over(S))break;C.begin(S,w)
  const m=w==='me'?plan(S):C.shadow(S,tier),bo=m.cmd==='skill'?m.boost:0,ok=w==='me'?R()<p['emh'.indexOf(C.level(m.cmd,bo))]:m.ok,L=C.lead(S[w])
  C.act(S,w,m.cmd,bo,ok,w==='me'?m.t:C.aimOf(S,tier))
  for(const u of S[w].us)if(u!==L&&u.hp>0&&!C.over(S))C.assist(S,u,w==='me'?m.t:C.aimOf(S,tier))
  if(w==='foe')C.end(S)
 }
 return [C.result(S),Math.min(S.round,C.ROUNDS)]
}
const L=['wk','bj','ss','bl'],T=Object.keys(C.U),any=a=>a[Math.floor(R()*a.length)],mix=a=>a.slice().sort(()=>R()-.5)
const team=l=>{l=l||any(L);return [l,...mix(T.filter(k=>k!==l)).slice(0,3)]}
const rate=f=>{let w=0,r=0;for(let i=0;i<N;i++){const [x,n]=f();if(x==='win')w++;r+=n}return `${(100*w/N).toFixed(0)}%(${(r/N).toFixed(1)}回)`}
for(const n in P)for(const m of ['只出招','會用能量','愛蓄力','常防禦','亂按'])console.log(n,m,Object.keys(C.TIER).map(t=>C.TIER[t].n+rate(()=>play(team(),team(),P[n],PLAN[m],t))).join('　'))
console.log('一般・相當・會用能量，主角：',L.map(l=>C.U[l].s+rate(()=>play(team(l),team(),P['一般'],PLAN['會用能量'],'even'))).join('　'))
console.log('隊伍必含：',T.map(k=>C.U[k].s+rate(()=>{const l=any(L.filter(x=>x!==k));return play([l,k,...mix(T.filter(x=>x!==k&&x!==l)).slice(0,2)],team(),P['一般'],PLAN['會用能量'],'even')})).join('　'))
