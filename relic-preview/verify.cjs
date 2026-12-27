const {chromium}=require('playwright'),sharp=require('sharp'),assert=require('node:assert/strict')
;(async()=>{let b=await chromium.launch({channel:'msedge'})
try{
let p=await b.newPage({viewport:{width:1366,height:768}}),errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto(require('url').pathToFileURL(require('path').resolve('神兵覺醒.html')).href)
const shot=async f=>{await p.waitForTimeout(600);const buf=await p.screenshot();await sharp(buf).resize(780).png().toFile('../outputs/relic-'+f+'.png');if(f==='final')require('fs').writeFileSync('../outputs/神兵覺醒預覽.png',buf)}
await shot('final');await p.getByText('▶ 預覽').click();await shot('awake')
await p.emulateMedia({reducedMotion:'reduce'})
console.log(await p.evaluate(()=>{
const check=(v,t)=>{if(!v)throw Error(t)}
const reset=()=>{dlg.close();r=null;db.users[0]=s=fresh();home()}
function play(n=40){
for(let i=0;i<n;i++){
if(r.phase==='fight'){answer(1);next()}
else if(r.phase==='cards')choose(r.options[0])
else if(r.phase==='event'){r.newFloor=true;r.eventDone=true;offer(3)}
else return
}
}
let out=[]
for(let i=0;i<12;i++){
reset();s.h=Math.floor(i/3);s.p[s.h]=i%3;start(false);play()
check(r.phase==='won','path '+i);out.push([i,r.hit,r.aw])
}
for(let i=0;i<5;i++){
reset();s.h=3;s.p[3]=2;start(true);r.rule=i
for(let j=1;j<=10;j++){play(75);check(r.phase==='won'&&r.f===j,'floor '+i+' '+j+' '+r.phase);advance()}
check(s.skins.includes(i),'skin')
}
reset();start(false);answer(1);check(s.energy===1,'save energy');r=null;home();start(true);check(r.energy===1,'carry')
r.energy=11;answer(1);check(r.aw===1&&s.energy===0,'pity')
reset();s.trial=false;s.m=[50,20,5];for(let i=0;i<4;i++)forge();check(level()===4,'forge');dlg.close()
start(false);answer(2);let q=r.q;next();while(r.phase==='fight'){answer(2);next()}
check(r.phase==='lost','loss');r=null;home();review();let a=s.m[1];fix(1);check(s.m[1]===a+1&&!s.wrong.includes(q),'fix')
reset();start(false);for(let i=0;i<5;i++){r.c=[i*2];r.options=[i*2+1];r.phase='cards';choose(i*2+1);check(combo(i),'combo')}
check(s.book.length===5,'book')
reset();for(let j=0;j<4;j++){s.h=j;for(let i=0;i<3;i++){s.p[j]=i;home();cinema(route(),-1)}}
book();socket();help();profiles();temple();rank();home()
return out
}))
assert.deepEqual(errors,[])
}finally{await b.close()}})()
