/* 遮字（2026-12-31）：按 F12 不能直接讀到題庫答案、羈絆、隱藏成就與燈謎。只防翻看，不是加密。
   同一個函式再跑一次就還原。每個字固定對換，傳輸壓縮的效果不變。build.py 的 veil() 要和這裡一致。 */
const veil=s=>{
  const a=new Uint16Array(s.length);
  for(let i=0;i<a.length;i++){const c=s.charCodeAt(i);
    a[i]=c>=0x4e00&&c<0xa000?0x4e00+(c-0x4e00+10496)%20992:c>32&&c<127?33+(c-33+47)%94:c}
  let out="";
  for(let i=0;i<a.length;i+=8192)out+=String.fromCharCode.apply(null,a.subarray(i,i+8192));
  return out};

export { veil };
