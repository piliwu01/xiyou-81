// 音軌格式為「素材、起點秒數、音高倍率、音量、左右位置、最長秒數」。
const strikes=[
 [['pull',0,2,.28,.6,.2],['staff',.14,.84,.83,-.36],['slam',.19,1.14,.68,-.32]],
 [['cards',0,1.4,.45,.5],['staff',.13,1.36,.55,-.55],['pull',.11,1.8,.52,.56,.28],['staff',.34,1.15,.41,.62],['staff',.56,1.31,.31,-.58]],
 [0,.17,.29,.38].map((t,j)=>['staff',t,1+j*.16,.42+j*.06,j%2?.4:-.4,.26]),
 [['staff',.05,.63,.65,.36],['bronze',.14,1.42,.43,.25,.8],['slam',.28,1.22,.7,-.5]],
 [['bronze',.02,1,.82,.38,1.4],['ice',.23,1.7,.22,-.2,.5]],
 [['pull',0,1.36,.72,-.55],['sand',.14,.86,.42,-.2,.43],['pull',.26,1.75,.55,.54]],
 [['sand',0,1.2,.85,-.25,1],['staff',.37,.72,.39,-.55,.4]],
 [['slam',.09,.92,.95,-.35],['ice',.16,.81,.52,-.46,.72]],
 [['bronze',0,.8,.75,0,1.35],['water',.27,1.35,.34,.45,.77]],
 [['ice',0,1.28,.75,.35],['ice',.19,.78,.6,-.42,.78]],
 [['bolt',0,1.68,.66,-.45,.48],['ice',.03,2.1,.34,.45,.21],...Array.from({length:9},(_,j)=>['bolt',.06+j*.023,2.4+j%3*.42,.28,j%2?.68:-.68,.069]),['slam',.21,1.1,.85,-.32,.97],['slam',.39,.7,.49,.33,.94]],
 [['water',0,1.09,.9,.3],['bronze',.16,2.5,.2,-.28,.68]]
]
const finale=[
 ['slam','staff','bolt'],['cards','staff','staff'],['bolt','staff','slam'],
 ['staff','slam','bronze'],['bronze','ice','bronze'],['sand','pull','slam'],
 ['sand','sand','staff'],['slam','ice','slam'],['bronze','water','bronze'],
 ['water','ice','ice'],['bolt','bolt','slam'],['water','water','bronze']]
function score(i,aw){
 if(!aw)return strikes[i]
 if(i===10)return [['pull',0,.86,.46,0,1],['bolt',.28,.67,.55,.4,.7],...[.72,1.31,2.14].flatMap((at,j)=>strikes[i].map(([k,t,p,v,x,d])=>[k,t+at,p*(1.23-j*.16),v*(.68+j*.14),j%2?-x:x,Math.min(d,3-at-t)]))]
 const [rise,mid,end]=finale[i], layers=[['pull',0,.78,.43,.2,1.14],[rise,.22,.79,.56,.32,1.14]]
 for(const [k,t,p,v,x,d] of strikes[i])layers.push([k,.81+t,p,v*.84,x,d])
 let count=[2,6,5,3,2,3,4,3,2,4,5,3][i]
 for(let j=0;j<count;j++)layers.push([mid,1.24+j*.85/count,.88+j*.11,.54,j%2?.72:-.72,.55])
 return layers.concat([[end,2.16,.81,.95,-.18,.84],[rise,2.26,1.32,.37,.36,.73]])
}
const cues={
 forge:[['staff',0,1.3,.65,-.24],['staff',.25,.89,.7,.2],['bronze',.51,1.7,.48,0,1.2]],
 switch:[['pull',0,2,.34,.32,.3],['staff',.09,1.68,.32,-.2,.4]],
 rune:[['water',0,1.66,.68,.35],['bronze',.09,2.7,.27,-.2]],
 flip:[0,.11,.22].map((t,j)=>['cards',t,1.1+j*.16,.72,j*.48-.48,.32]),
 rare:[['pull',0,1.5,.58,0,.53],['bronze',.29,1.45,.5,0,1]],
 miss:[['slam',.08,1.42,.46,.47,.38]],break:[['ice',.22,1.55,.51,-.55,.58]],
 win:[['slam',.44,.74,.66,-.4,1.25],['sand',.68,1.18,.35,-.5,1]],
 answer:[['cards',0,1.72,.23,.3,.16]],counter:[['slam',.57,1.56,.33,.45,.31]]
}
let ctx,master,hearth,bed,volumes={},playing=new Set(),idleAudio=0,away=false
db.sfx??=72;db.amb??=22
function sample(k){
 if(volumes[k])return volumes[k]
 const pcm=new Int16Array(unpack64(SAMPLES[k]).buffer)
 const buf=ctx.createBuffer(1,pcm.length,24000),a=buf.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=pcm[i]/32768
 return volumes[k]=buf
}
function wakeAudio(){
 clearTimeout(idleAudio)
 if(ctx?.state==='suspended'||ctx?.state==='interrupted')ctx.resume().catch(()=>{})
}
function restAudio(){
 clearTimeout(idleAudio)
 if(ctx&&!playing.size&&!hearth&&ctx.state!=='closed'&&typeof ctx.startRendering!=='function'){
 ctx.suspend().catch(()=>{})
 }
}
function deferRest(){
 clearTimeout(idleAudio)
 if(!hearth&&!playing.size)idleAudio=setTimeout(restAudio,850)
}
function initSound(){
 if(db.mute||away||document.hidden||(!db.sfx&&!db.amb))return false
 if(!ctx){
 const C=window.AudioContext||window.webkitAudioContext
 if(!C)return false
 try{ctx=new C()}catch{return false}
 master=ctx.createGain();bed=ctx.createGain()
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-10;limiter.ratio.value=6;limiter.attack.value=.003
 master.connect(limiter);bed.connect(limiter);limiter.connect(ctx.destination)
 }
 wakeAudio();gains()
 return true
}
function gains(){
 if(!ctx||typeof ctx.startRendering==='function')return
 const on=!db.mute&&!document.hidden&&!away
 const fire=on&&db.amb&&$('.home')&&(!dlg.open||$('.mixer'))
 master.gain.setTargetAtTime(on?db.sfx/100:0,ctx.currentTime,.012)
 bed.gain.setTargetAtTime(fire?db.amb/160:0,ctx.currentTime,.075)
 if(fire&&!hearth){
 wakeAudio();hearth=ctx.createBufferSource();hearth.buffer=sample('fire')
 hearth.loop=true;hearth.connect(bed);hearth.start()
 }else if(!fire&&hearth){
 hearth.stop();hearth.disconnect();hearth=null
 }
 if(!on||!db.sfx)silence()
 if(!on)restAudio();else deferRest()
}
function silence(){
 for(const src of playing){src.stop();src.releaseVoice()}
 deferRest()
}

function mix(list){
 if(db.mute||!db.sfx||document.hidden||!initSound())return
 const now=ctx.currentTime+.012
 for(let [k,t,rate,v,x,d=1.6] of list){
 const src=ctx.createBufferSource(),pan=ctx.createStereoPanner(),env=ctx.createGain()
 src.buffer=sample(k);src.playbackRate.value=rate;pan.pan.value=x
 const start=now+t,len=Math.min(d,src.buffer.duration/rate)
 env.gain.setValueAtTime(v,start);env.gain.setValueAtTime(v,start+len*.70);env.gain.linearRampToValueAtTime(0,start+len)
 src.connect(env);env.connect(pan);pan.connect(master)
 src.start(start);src.stop(start+len);playing.add(src)
 src.onended=src.releaseVoice=()=>{
 if(!playing.delete(src))return
 src.onended=src.releaseVoice=null
 src.disconnect();env.disconnect();pan.disconnect()
 deferRest()
 }
 }
}
function sound(kind){mix(cues[kind])}
function listen(i,awake){
 silence();mix(score(i,awake))
 $('#nowPlaying').textContent=(db.mute||!db.sfx?'目前靜音・':'')+heroes[Math.floor(i/3)]+'・'+paths[i][awake?2:1]
}
function muteSound(){
 db.mute=!db.mute;if(db.mute)silence();else initSound()
 gains();save();document.querySelectorAll('.mute').forEach(x=>x.textContent=db.mute?'取消靜音':'靜音')
}
function tune(k,value){db[k]=Number(value);if(value>0)db.mute=false;initSound();gains();save();$('#'+k+'Val').textContent=value+'%';$('.mute').textContent=db.mute?'取消靜音':'靜音'}
function studio(h=s.h){
 pop('兜率宮・神兵試聽',`<div class="mixer">
 ${[['sfx','出招音量'],['amb','爐火音量']].map(([k,n])=>`<label>${n}<input type="range" min="0" max="100" value="${db[k]}" oninput="tune('${k}',this.value)"><output id="${k}Val">${db[k]}%</output></label>`).join('')}
 <div class="row">${btn(db.mute?'取消靜音':'靜音','muteSound()','mute')}${btn('停止試聽',"silence();document.querySelector('#nowPlaying').textContent='已停止'")}</div>
 <div class="row">${heroes.map((n,j)=>btn(n,'silence();studio('+j+')',j===h?'on':'')).join('')}</div>
 ${[0,1,2].map(j=>{let i=h*3+j;return `<div class="track">${arm(i)}<div><b>${paths[i][1]}</b><small>${paths[i][2]}</small></div>${btn('出招','listen('+i+',false)')}${btn('覺醒','listen('+i+',true)','on')}</div>`}).join('')}
 <div id="nowPlaying" aria-live="polite">試聽不會變更裝備</div></div>`)
}
document.addEventListener('click',()=>{if(!db.mute)initSound()},{capture:true})
document.addEventListener('visibilitychange',gains)
window.addEventListener('pagehide',()=>{away=true;gains()})
window.addEventListener('pageshow',()=>{away=false;gains()})
dlg.addEventListener('close',()=>{if(!dlg.open){if($('.mixer'))silence();dlg.replaceChildren()}gains()})
new MutationObserver(gains).observe(dlg,{attributes:true,attributeFilter:['open']})
