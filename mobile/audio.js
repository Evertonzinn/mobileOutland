// M03.05: local synthesized sound. No game RNG, network or decoded external assets.
const mobileAudio=(()=>{
 let ctx=null,noise=null,master=null,ambient=null,fx=null,layers=[],voices=0,failed=false,steps=0,px=null,pz=null,clockNext=0,creatureNext=0,events=0,errors=0,backgroundQuiet=false,lastSurface='step',region='vale',variant=0;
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
     for(const [type,freq] of [['lowpass',420],['bandpass',1450],['lowpass',780],['bandpass',480],['bandpass',2400],['lowpass',180]]){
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
 function unlock(event){
   if(document.hidden||window.__outlandMobileBackground)return;
   try{
     init();backgroundQuiet=false;if(!ctx)return;
     const ui=mode!=='play'&&!!event?.target?.closest?.('button');
     if(ctx.state==='suspended')ctx.resume().then(()=>{if(ui)cue('ui');}).catch(()=>{});
     else if(ui)cue('ui');
     volumes();
   }catch{errors++;}
 }
 // Only genuine gestures initialize/resume audio; no autoplay requirement.
 document.addEventListener('pointerdown',unlock,{passive:true});
 function quiet(background=true){
   px=pz=null;steps=0;clockNext=0;
   if(background&&backgroundQuiet)return;
   try{
     if(ctx){for(const g of layers)g.gain.setTargetAtTime(0,ctx.currentTime,.03);
       if(background&&ctx.state==='running')ctx.suspend().catch(()=>{});}
     if(background)backgroundQuiet=true;
   }catch{errors++;}
 }
 const specs={
   swing:[340,90,.11,.10,'noise'],hit:[220,65,.12,.17,'noise'],hurt:[105,38,.19,.17,'triangle'],
   sword:[1700,340,.16,.12,'noise'],axe:[550,75,.15,.17,'noise'],shield:[920,150,.20,.16,'triangle'],
   hoof:[98,40,.12,.12,'triangle'],wood:[280,75,.14,.14,'noise'],stone:[1600,340,.12,.15,'noise'],
   leaf:[1700,700,.10,.09,'noise'],step:[180,65,.08,.055,'noise'],wet:[1900,520,.13,.09,'noise'],
   creature:[190,78,.26,.07,'triangle'],
   grass:[1350,440,.105,.055,'noise'], dirt:[340,105,.09,.065,'noise'], gravel:[2600,560,.10,.068,'noise'],
   plank:[480,105,.095,.075,'noise'], snow:[2100,650,.13,.06,'noise'],
   door:[390,85,.24,.10,'noise'], build:[310,75,.18,.13,'noise'], craft:[1100,240,.13,.08,'noise'],
   equip:[1250,280,.12,.065,'noise'], eat:[900,260,.16,.065,'noise'], drink:[680,145,.19,.06,'noise'],
   bandage:[1500,480,.13,.055,'noise'], land:[220,60,.14,.09,'noise'], ui:[780,470,.065,.035,'sine']
 };
 const menuCues=new Set(['ui','craft','equip','eat','drink','bandage']);
 function cue(kind,pan=0){
   if(!ctx||ctx.state!=='running'||(mode!=='play'&&!menuCues.has(kind))||document.hidden||window.__outlandMobileBackground||voices>=limit||!mobilePreferences.get().effects)return;
   const s=specs[kind]||specs.swing,[start,end,duration,volume,type]=s,t=ctx.currentTime;
   let n=null,gain=null,filter=null,panner=null,counted=false,cleaned=false;
   function cleanup(){if(cleaned)return;cleaned=true;if(counted)voices=Math.max(0,voices-1);for(const node of [n,filter,gain,panner])if(node)try{node.disconnect();}catch{}}
   try{
     n=type==='noise'?ctx.createBufferSource():ctx.createOscillator();gain=ctx.createGain();
     filter=ctx.createBiquadFilter();filter.type='lowpass';
     const v=kind==='ui'?1:.91+((variant++%7)/6)*.18;
     filter.frequency.setValueAtTime(start*v,t);filter.frequency.exponentialRampToValueAtTime(end*v,t+duration);
     if(type==='noise')n.buffer=noise;
     else{n.type=type;n.frequency.setValueAtTime(start*v,t);n.frequency.exponentialRampToValueAtTime(end*v,t+duration);}
     gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
     n.connect(filter).connect(gain);
     if(ctx.createStereoPanner){panner=ctx.createStereoPanner();panner.pan.value=cl(pan,-.8,.8);gain.connect(panner).connect(fx);}else gain.connect(fx);
     n.onended=cleanup;
     if(type==='noise')n.start(t,(variant%11)*.11);else n.start(t);
     counted=true;voices++;n.stop(t+duration+.01);events++;
   }catch{errors++;if(n)try{n.stop();}catch{}cleanup();}
 }
 function combat(kind){
   let k=kind;
   if(kind==='swing'||kind==='hit'){
     const w=weaponId();if(w==='axe')k='axe';else if(w==='sword')k='sword';
   }
   cue(k);
 }
 // Classify only at an audible footstep; no collision or terrain mutations.
 function surface(x,z){
   const h=height(x,z);
   if(bridgeAt(x,z))return 'plank';
   if(cryptInside(x,z))return 'gravel';
   if(h<.25||riverWet(x,z))return 'wet';
   if(ground(x,z)-h>.15)return 'step'; // raised platform, material not guaranteed
   if(h>20)return 'snow';
   if(h>13)return 'gravel';
   if(h<.55||Math.abs(x-(.3*z+5+5*Math.sin(z*.045)))<2.5&&z<30&&z>-100||z>1&&z<67&&Math.abs(x-(1.07*z+3.2*Math.sin(z*.12)))<2.2||Math.hypot(x-74,z-67)<10)return 'dirt';
   return 'grass';
 }
 function tick(t){try{updateSound(t);}catch{errors++;}}
 function updateSound(t){
   if(!ctx||ctx.state!=='running'||mode!=='play')return;
   if(px!==null){const distance=Math.hypot(player.x-px,player.z-pz);if(player.grounded&&!mounted&&distance<2){steps+=distance;if(steps>=.85){steps%=.85;lastSurface=surface(player.x,player.z);cue(lastSurface,variant%2?.13:-.13);}}else steps=0;}
   px=player.x;pz=player.z;
   if(t<clockNext)return;clockNext=t+400;volumes();
   const insideCrypt=cryptInside(player.x,player.z),inside=insideCrypt||environmentFX.covered(),outside=!inside,rain=outside?weatherIntensity:0;
   region=insideCrypt?'cripta':inside?'interior':player.z<-100?'terras-altas':player.x<-90?'floresta':player.x>90?'campos':'vale';
   const water=outside?Math.max(0,1-Math.min(Math.max(0,Math.hypot(player.x-LAKE.x,player.z-LAKE.z)-35),Math.abs(player.x-riverX(player.z)))/18):0;
   let fire=0;for(const e of built)if(e.type==='campfire')fire=Math.max(fire,Math.max(0,1-dist(e,player)/12));
   const night=clock>=19||clock<6,forest=region==='floresta',highland=region==='terras-altas';
   const gains=[outside?.018+rain*.045+(highland?.017:0):0,rain*.075,water*.042,fire*.05,outside?(forest?.016:.006)*(night?.35:1)*(1-rain):0,inside?(insideCrypt?.013:.006)+weatherIntensity*.012:0];
   for(let i=0;i<layers.length;i++)layers[i].gain.setTargetAtTime(gains[i],ctx.currentTime,.22);
   if(t>=creatureNext){creatureNext=t+6500;const e=enemies.find(e=>e.hp>0&&animalKind(e)&&dist(e,player)<12);if(e)cue('creature',Math.sin(Math.atan2(e.x-player.x,e.z-player.z)-yaw)*.7);}
 }
 return {cue,combat,tick,quiet,volumes,surface,stats:()=>({available:!failed,state:ctx?.state||'locked',voices,limit,events,errors,surface:lastSurface,region,layers:layers.length})};
})();
