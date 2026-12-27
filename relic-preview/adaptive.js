// 僅建立正在使用的原圖網址。舊場景保留到新畫面接手，避免誤撤銷共用圖片。
function unpack64(str){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(str)
 const raw=atob(str),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return bytes
}
const pictures=new Map()
let sceneNo=0,lastScene=''
const A=new Proxy(RAW,{get(raw,k){
 if(typeof k!=='string'||!Object.hasOwn(raw,k))return raw[k]
 let entry=pictures.get(k)
 if(!entry){
 const bytes=unpack64(raw[k].split(',')[1])
 entry={url:URL.createObjectURL(new Blob([bytes],{type:'image/webp'})),size:bytes.length}
 pictures.set(k,entry)
 }
 entry.used=sceneNo
 return entry.url
}})
function collectPictures(){
 const visible=new Set(Array.from(document.images,img=>img.src))
 for(const [k,entry] of pictures)if(entry.used<sceneNo&&!visible.has(entry.url)){
 URL.revokeObjectURL(entry.url);pictures.delete(k)
 }
}
function beginScene(k){
 const scene=k==='hall'?k+s.h:k+'-'+r.h+'-'+r.e
 if(scene!==lastScene){
 lastScene=scene;sceneNo++
 // 等完整畫面建立後才釋放，避免舊畫面仍在讀取或計時器在高負載下延後。
 if(!dlg.open)dlg.replaceChildren()
 queueMicrotask(collectPictures)
 }
 for(const anim of app.getAnimations?.({subtree:true})||[])anim.cancel()
 clearTimeout(poseTimer)
}
let poseTimer=0
// 只在轉場與出招後短時間觀察幀間隔，不常駐輪詢。
const touchStart=navigator.maxTouchPoints>1||matchMedia('(pointer:coarse)').matches
const pace={level:touchStart?1:0,good:0,last:0,until:0,id:0,slow:0,count:0}
function setPace(n){
 pace.level=n
 document.documentElement.dataset.pace=String(n)
}
setPace(pace.level)
function observeFrame(ms){
 pace.count++
 if(ms>42)pace.slow++
 if(pace.count<20)return
 if(pace.slow>=5){
 pace.good=0;setPace(Math.min(2,pace.level+1))
 }else if(pace.slow<=1){
 if(++pace.good>=4){pace.good=0;setPace(Math.max(0,pace.level-1))}
 }else pace.good=0
 pace.count=pace.slow=0
}
function checkPace(t){
 pace.id=0
 if(document.hidden||t>=pace.until){pace.last=0;return}
 if(pace.last)observeFrame(t-pace.last)
 pace.last=t;pace.id=requestAnimationFrame(checkPace)
}
function samplePace(duration=1250){
 if(document.hidden)return
 pace.until=Math.max(pace.until,performance.now()+duration)
 if(!pace.id)pace.id=requestAnimationFrame(checkPace)
}
function pauseSampling(){
 cancelAnimationFrame(pace.id)
 pace.id=pace.last=pace.until=pace.good=pace.count=pace.slow=0
}
function paceLabel(){return ['流暢','錯開特效','優先穩定'][pace.level]}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pauseSampling();collectPictures();save()}
 else samplePace()
})
window.addEventListener('pagehide',()=>{pauseSampling();save()})
window.addEventListener('pageshow',()=>samplePace())
