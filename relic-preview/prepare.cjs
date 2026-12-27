const fs=require('fs'),clips={"staff":"music-1.3s-bd01f84ba9ab.wav","bronze":"music-2.5s-17f9a629b22a.wav","sand":"music-1.5s-1532421182fe.wav","ice":"music-1.4s-20b54f3a0d82.wav","bolt":"music-1.5s-68504553b3ea.wav","water":"music-1.7s-bcc17992b6da.wav","fire":"music-5s-fcdbabee68c5.wav","pull":"music-1.1s-57e99cde264b.wav","slam":"music-1.7s-fa1762b1b28f.wav","cards":"music-0.7s-a6f4c1472c61.wav"}
process.chdir(__dirname)
let samples={}
for(const [k,f] of Object.entries(clips)){
let b=fs.readFileSync('../outputs/relic-originals/'+f)
if(b.readUInt32LE(24)!==48000||b.readUInt16LE(22)!==2||b.readUInt16LE(34)!==16)throw Error(k)
let a=new Float32Array((b.length-44)/8),peak=0
for(let j=0;j<a.length;j++){
let x=44+8*j
a[j]=(b.readInt16LE(x)+b.readInt16LE(x+2)+b.readInt16LE(x+4)+b.readInt16LE(x+6))/131072
peak=Math.max(peak,Math.abs(a[j]))
}
let offset=k==='fire'?0:Math.max(0,a.findIndex(x=>Math.abs(x)>.065*peak)-240)
console.log(k,peak.toFixed(3),offset/24000,a.findIndex(x=>Math.abs(x)>.9*peak)/24000)
if(k==='fire'){
 let n=3600
 for(let j=0;j<n;j++)a[a.length-n+j]=a[a.length-n+j]*(1-j/n)+a[j]*j/n
 a=a.slice(n)
}
a=a.slice(offset)
let out=new Int16Array(a.length)
for(let j=0;j<a.length;j++)out[j]=Math.round(30000*a[j]/peak*(k==='fire'?1:Math.min(1,j/40,(a.length-j)/500)))
samples[k]=Buffer.from(out.buffer).toString('base64')
}
fs.writeFileSync('samples.json',JSON.stringify(samples))
