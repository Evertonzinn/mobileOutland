// M03.01-03: presentation-only optimizations and native haptic feedback.
let mobileStatusRows=null,mobileMapAt=-Infinity,mobileRainAt=-Infinity,mobileWeatherDirty=false;
let mobileMapCount=0,mobileRainCount=0,mobileHapticCount=0;
function mobileUpdateStats(){
 const root=document.getElementById('stats');
 if(!mobileStatusRows){
   const fragment=document.createDocumentFragment();
   mobileStatusRows=[['♥','hp'],['ϟ','st'],['●','food'],['◉','water']].map(([symbol,key])=>{
     const row=document.createElement('div');row.className='stat';
     const icon=document.createElement('span');icon.textContent=symbol;
     const track=document.createElement('div');track.className='track';
     const bar=document.createElement('i');bar.className=key;track.append(bar);
     const label=document.createElement('span');row.append(icon,track,label);fragment.append(row);
     return {key,bar,label,previous:-1};
   });
   root.replaceChildren(fragment);
 }
 for(const item of mobileStatusRows){
   const n=Math.ceil(clamp(player[item.key],0,100));
   if(n!==item.previous){item.previous=n;item.bar.style.width=n+'%';item.label.textContent=String(n);}
 }
}
function* mobileMapEntities(){
 const minX=Math.floor((player.x-95)/CS),maxX=Math.floor((player.x+95)/CS);
 const minZ=Math.floor((player.z-95)/CS),maxZ=Math.floor((player.z+95)/CS);
 for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
   const chunk=chunks.get(key(x,z));if(chunk)yield* chunk.entities;
 }
}
function mobileRefreshMap(t){
 const economy=mobilePreferences.get().power==='economy';
 const interval=economy||quality==='potato'?250:quality==='mobile'?200:125;
 if(t-mobileMapAt>=interval){mobileMapAt=t;minimap();mobileMapCount++;}
}
function mobileRainDue(t,active){
 if(!active){
   if(!mobileWeatherDirty)return false;
   mobileWeatherDirty=false;mobileRainAt=-Infinity;return true;
 }
 const interval=mobilePreferences.get().power==='economy'||quality==='potato'?66:quality==='mobile'?50:0;
 if(mobileWeatherDirty&&t-mobileRainAt<interval)return false;
 mobileWeatherDirty=true;mobileRainAt=t;mobileRainCount++;return true;
}
function mobileFeedback(kind){
 if(mode!=='play'||document.hidden||window.__outlandMobileBackground||!mobilePreferences.get().haptics)return;
 if(kind!=='hit'&&kind!=='hurt'&&kind!=='gather'&&kind!=='dodge')return;
 try{if(window.OutlandAndroid){OutlandAndroid.haptic(kind);mobileHapticCount++;}}catch{}
}
function mobileVisualStats(){
 return {mapUpdates:mobileMapCount,rainUpdates:mobileRainCount,hapticRequests:mobileHapticCount,statRows:mobileStatusRows?.length||0};
}

let mobileFXErrors=0;
function mobileSafeBurst(...args){try{environmentFX.burst(...args);}catch(e){if(++mobileFXErrors===1)console.warn('Mobile cosmetic burst unavailable',e);}}
