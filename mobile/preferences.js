// M02 Android-only preferences. Separate from the upstream v1 save.
const mobilePreferences=(()=>{
 const key='outland.mobile.settings.v1',defaults={size:'normal',opacity:'normal',sensitivity:'normal',preset:'mobile',adaptive:true,power:'balanced',haptics:true,effects:65,ambient:35};
 const allowed={size:['small','normal','large'],opacity:['low','normal','high'],sensitivity:['slow','normal','fast'],preset:['potato','mobile','medium','high','ultra'],power:['economy','balanced','performance']};
 let value={...defaults};
 try{
   const stored=JSON.parse(localStorage.getItem(key)||'null');
   if(stored&&typeof stored==='object'){
     for(const k of Object.keys(allowed))if(allowed[k].includes(stored[k]))value[k]=stored[k];
     if(typeof stored.adaptive==='boolean')value.adaptive=stored.adaptive;
     if(typeof stored.haptics==='boolean')value.haptics=stored.haptics;
     for(const k of ['effects','ambient'])if(Number.isInteger(stored[k])&&stored[k]>=0&&stored[k]<=100)value[k]=stored[k];
   }
 }catch{}
 let safe=false;
 try{safe=!!window.OutlandAndroid&&OutlandAndroid.safeMode();}catch{}
 function persist(){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
 function safeMode(){value={...value,preset:'potato',adaptive:true,power:'economy'};persist();}
 if(safe)safeMode();
 function apply(){
   const d=document.body.dataset;
   d.controlSize=value.size;d.controlOpacity=value.opacity;
 }
 function set(next){
   for(const k of Object.keys(allowed))if(allowed[k].includes(next[k]))value[k]=next[k];
   if(typeof next.adaptive==='boolean')value.adaptive=next.adaptive;
   if(typeof next.haptics==='boolean')value.haptics=next.haptics;
   for(const k of ['effects','ambient'])if(Number.isInteger(next[k])&&next[k]>=0&&next[k]<=100)value[k]=next[k];
   apply();return persist();
 }
 function reset(){value={...defaults};apply();return persist();}
 apply();
 const retry=document.getElementById('mobile-recover');
 if(retry)retry.addEventListener('click',()=>{safeMode();location.reload();});
 return {get:()=>({...value}),power:()=>value.power,set,reset,safeMode};
})();
const mobileSensitivity=()=>({slow:.7,normal:1,fast:1.4})[mobilePreferences.get().sensitivity];
const mobileInitialQuality=()=>mobilePreferences.get().preset;
function mobileSettingsPanel(p){
 const current=mobilePreferences.get();
 const options=(items,selected)=>items.map(([v,label])=>'<option value="'+v+'"'+(selected===v?' selected':'')+'>'+label+'</option>').join('');
 p.innerHTML='<div class="panelhead"><div><div class="eyebrow">OUTLAND · ANDROID</div><h2>Configurações</h2></div><button class="close" id="mobile-settings-back">Voltar</button></div>'+
 '<div class="mobile-settings"><label>Controles<select id="mobile-size">'+options([['small','Compactos'],['normal','Padrão'],['large','Grandes']],current.size)+'</select></label>'+
 '<label>Opacidade<select id="mobile-opacity">'+options([['low','Suave'],['normal','Normal'],['high','Alta']],current.opacity)+'</select></label>'+
 '<label>Sensibilidade da câmera<select id="mobile-sensitivity">'+options([['slow','Baixa'],['normal','Normal'],['fast','Alta']],current.sensitivity)+'</select></label>'+
 '<label>Qualidade inicial<select id="mobile-preset">'+options([['potato','Potato'],['mobile','Mobile (recomendado)'],['medium','Medium'],['high','High'],['ultra','Ultra']],current.preset)+'</select></label>'+
 '<label>Consumo de energia<select id="mobile-power">'+options([['economy','Econômico · até 30 FPS'],['balanced','Equilibrado · até 30 FPS'],['performance','Desempenho · até 60 FPS']],current.power)+'</select></label>'+
 '<label class="mobile-check"><input id="mobile-adaptive" type="checkbox"'+(current.adaptive?' checked':'')+'> Ajustar gráficos automaticamente</label><label class="mobile-check"><input id="mobile-haptics" type="checkbox"'+(current.haptics?' checked':'')+'> Vibração de combate e coleta</label><label>Volume dos efeitos<input id="mobile-effects" type="range" min="0" max="100" value="'+current.effects+'"></label><label>Volume ambiental<input id="mobile-ambient" type="range" min="0" max="100" value="'+current.ambient+'"></label></div>'+
 '<p class="fine">O ajuste automático pode reduzir a qualidade quando o desempenho estiver baixo. High e Ultra exigem GPU compatível. O perfil econômico reduz a resolução máxima. Alterações não modificam a jornada.</p>'+
 '<div class="menuActions"><button class="primary" id="mobile-apply">Aplicar</button><button class="secondary" id="mobile-defaults">Restaurar padrão</button><button class="secondary" id="mobile-layout">Editar posição dos controles</button><button class="secondary" id="mobile-report">Exportar diagnóstico</button></div>';
 const el=id=>document.getElementById(id);
 const goBack=()=>showPanel('pause');
 el('mobile-settings-back').onclick=goBack;
 el('mobile-layout').onclick=()=>mobileControlLayout.open();
 el('mobile-report').onclick=mobileExportDiagnostics;
 el('mobile-apply').onclick=()=>{
   const ok=mobilePreferences.set({size:el('mobile-size').value,opacity:el('mobile-opacity').value,sensitivity:el('mobile-sensitivity').value,preset:el('mobile-preset').value,power:el('mobile-power').value,adaptive:el('mobile-adaptive').checked,haptics:el('mobile-haptics').checked,effects:Number(el('mobile-effects').value),ambient:Number(el('mobile-ambient').value)});
   mobileApplyPreferences();
   if(!ok)alert('Configurações aplicadas, mas não foi possível persistir no aparelho.');
   goBack();
 };
 el('mobile-defaults').onclick=()=>{mobilePreferences.reset();mobileApplyPreferences();renderPanel('mobileSettings');};
}
let mobileNextRender=0,mobileLastRender=0,mobileSlowSince=0,mobileLastMode='',mobileFallbacks=0;
function mobileTarget(){return mobilePreferences.get().power==='performance'?presets[quality].target:30;}
function mobileMaxScale(){return mobilePreferences.get().power==='economy'?.82:1;}
function mobileApplyPreferences(){
 quality=mobilePreferences.get().preset;
 resolutionScale=mobileMaxScale();
 frameGovernor.reset();mobileSlowSince=0;mobileFallbacks=0;mobileNextRender=mobileLastRender=0;
 clearInput();mobileMapAt=-Infinity;resize();mobileControlLayout.apply();mobileAudio.volumes();
}
function mobileAdapt(t,ms){
 const cfg=mobilePreferences.get(),target=mobileTarget(),max=mobileMaxScale();
 if(!cfg.adaptive)return;
 const next=Math.min(max,frameGovernor.sample(ms,target,resolutionScale));
 if(next!==resolutionScale){resolutionScale=next;frameGovernor.changedScale();resize();}
 const stats=frameGovernor.stats(),goal=1000/target;
 if(resolutionScale<=.66&&stats.samples>=20&&stats.p50>goal*1.18&&stats.p95>goal*1.25){
   if(!mobileSlowSince)mobileSlowSince=t;
   if(t-mobileSlowSince>=5500){
     const order=['potato','mobile','medium','high','ultra'],idx=order.indexOf(quality);
     if(idx>0){
       quality=order[idx-1];mobileFallbacks++;resolutionScale=Math.min(.85,max);
       frameGovernor.reset();resize();
       toast('Qualidade reduzida para '+quality.toUpperCase()+' para melhorar a fluidez.');
     }
     mobileSlowSince=0;
   }
 }else mobileSlowSince=0;
}
function mobileRecoverContext(){
 let saved=false;
 try{saved=mode==='main'||mode==='dead'||save(true);}catch{}
 clearInput();
 // One automatic retry per WebView session, and only if no unsaved progress is at risk.
 if(saved){
   try{
     if(sessionStorage.getItem('outland.mobile.gpuRetry')!=='1'){
       sessionStorage.setItem('outland.mobile.gpuRetry','1');
       mobilePreferences.safeMode();
       location.reload();return;
     }
   }catch{}
 }
 document.getElementById('error').style.display='grid';
 document.getElementById('errortext').textContent=saved?'Contexto gráfico perdido. Reinicie no modo seguro.':'Contexto gráfico perdido. Não foi possível salvar o progresso atual; reiniciar recupera o último save.';
}
