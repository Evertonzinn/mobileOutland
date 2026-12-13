// M03.05: local synthesized sound. No game RNG, network or decoded external assets.
const mobileAudio=(()=>{
 let ctx=null,noise=null,master=null,ambient=null,fx=null,layers=[],voices=0,failed=false,steps=0,px=null,pz=null,clockNext=0,creatureNext=0,events=0;
 const limit=8,cl=(n,a,b)=>Math.max(a,Math.min(b,n));
 function init(){
   if(ctx||failed)return;
   try{
     const AC=window.AudioContext||window.webkitAudioContext;if(!AC){failed=true;return;}
     ctx=new AC();master=ctx.createGain();ambient=ctx.createGain();fx=ctx.createGain();
     master.gain.value=.65;ambient.gain.value=0;fx.gain.value=.5;
     ambient.connect(master);fx.connect(master);master.connect(ctx.destination);
     noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
     const data=noise.getChannelData(0);let state=123456789;
     for(let i=0;i<data.length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;data[i]=(state/4294967296)*2-1;}
     for(const [type,freq] of [['lowpass',420],['bandpass',1450],['lowpass',780],['bandpass',480]]){
       const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
       source.buffer=noise;source.loop=true;filter.type=type;filter.frequency.value=freq;gain.gain.value=0;
       source.connect(filter).connect(gain).connect(ambient);source.start();layers.push(gain);
     }
   }catch(e){failed=true;if(ctx)try{ctx.close().catch(()=>{});}catch{}ctx=null;}
 }
 function volumes(){
   if(!ctx)return;const cfg=mobilePreferences.get();
   fx.gain.setTargetAtTime(cfg.effects/100,ctx.currentTime,.04);
   ambient.gain.setTargetAtTime(cfg.ambient/100,ctx.currentTime,.12);
 }
 function unlock(){
   if(document.hidden||window.__outlandMobileBackground)return;
   init();if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});volumes();
 }
 // Only genuine gestures initialize/resume audio; no autoplay requirement.
 document.addEventListener('pointerdown',unlock,{passive:true});
 function quiet(){
   px=pz=null;steps=0;
   if(ctx){for(const g of layers)g.gain.setTargetAtTime(0,ctx.currentTime,.03);if(ctx.state==='running')ctx.suspend().catch(()=>{});}
 }
 const specs={
   swing:[340,90,.11,.10,'noise'],hit:[220,65,.12,.17,'noise'],hurt:[105,38,.19,.17,'triangle'],
   sword:[1700,340,.16,.12,'noise'],axe:[550,75,.15,.17,'noise'],shield:[920,150,.20,.16,'triangle'],
   hoof:[98,40,.12,.12,'triangle'],wood:[280,75,.14,.14,'noise'],stone:[1600,340,.12,.15,'noise'],
   leaf:[1700,700,.10,.09,'noise'],step:[180,65,.08,.055,'noise'],wet:[1900,520,.13,.09,'noise'],
   creature:[190,78,.26,.07,'triangle']
 };
 function cue(kind,pan=0){
   if(!ctx||ctx.state!=='running'||mode!=='play'||document.hidden||window.__outlandMobileBackground||voices>=limit||!mobilePreferences.get().effects)return;
   const s=specs[kind]||specs.swing,[start,end,duration,volume,type]=s,t=ctx.currentTime;
   try{
     const n=type==='noise'?ctx.createBufferSource():ctx.createOscillator(),gain=ctx.createGain();
     const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.setValueAtTime(start,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration);
     if(type==='noise')n.buffer=noise;
     else{n.type=type;n.frequency.setValueAtTime(start,t);n.frequency.exponentialRampToValueAtTime(end,t+duration);}
     gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
     n.connect(filter).connect(gain);
     let panner=null;if(ctx.createStereoPanner){panner=ctx.createStereoPanner();panner.pan.value=cl(pan,-.8,.8);gain.connect(panner).connect(fx);}else gain.connect(fx);
     n.onended=()=>{voices=Math.max(0,voices-1);n.disconnect();filter.disconnect();gain.disconnect();if(panner)panner.disconnect();};
     n.start(t);voices++;events++;n.stop(t+duration+.01);
   }catch{}
 }
 function combat(kind){
   let k=kind;
   if(kind==='swing'||kind==='hit'){
     const w=weaponId();if(w==='axe')k='axe';else if(w==='sword')k='sword';
   }
   cue(k);
 }
 function tick(t){
   if(!ctx||ctx.state!=='running'||mode!=='play')return;
   if(px!==null){const distance=Math.hypot(player.x-px,player.z-pz);if(player.grounded&&!mounted&&distance<2){steps+=distance;if(steps>.85){steps=0;cue(height(player.x,player.z)<.25||riverWet(player.x,player.z)&&!bridgeAt(player.x,player.z)?'wet':ground(player.x,player.z)-height(player.x,player.z)>.15?'wood':'step');}}else steps=0;}
   px=player.x;pz=player.z;
   if(t<clockNext)return;clockNext=t+400;volumes();
   const outside=!cryptInside(player.x,player.z)&&!environmentFX.covered(),rain=outside?weatherIntensity:0;
   const water=outside?Math.max(0,1-Math.min(Math.max(0,Math.hypot(player.x-LAKE.x,player.z-LAKE.z)-35),Math.abs(player.x-riverX(player.z)))/18):0;
   let fire=0;for(const e of built)if(e.type==='campfire')fire=Math.max(fire,Math.max(0,1-dist(e,player)/12));
   const gains=[outside?.018+rain*.045:0,rain*.075,water*.042,fire*.05];
   for(let i=0;i<layers.length;i++)layers[i].gain.setTargetAtTime(gains[i],ctx.currentTime,.22);
   if(t>=creatureNext){creatureNext=t+6500;const e=enemies.find(e=>e.hp>0&&animalKind(e)&&dist(e,player)<12);if(e)cue('creature',Math.sin(Math.atan2(e.x-player.x,e.z-player.z)-yaw)*.7);}
 }
 return {cue,combat,tick,quiet,volumes,stats:()=>({available:!failed,state:ctx?.state||'locked',voices,limit,events})};
})();
