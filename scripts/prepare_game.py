"""Fetch exact upstream commit, apply Android-only adapter, rebuild offline HTML."""
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCK = json.loads((ROOT / "engine.lock.json").read_text(encoding="utf-8"))

def run(*args, cwd=None):
    subprocess.run(args, cwd=cwd, check=True)

def replace_once(text, before, after):
    if text.count(before) != 1:
        raise RuntimeError("Upstream adapter anchor missing or ambiguous: " + before[:100])
    return text.replace(before, after, 1)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    commit = LOCK["commit"]
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Expected a full immutable Git SHA")
    if LOCK["repository"] != "https://github.com/Evertonzinn/outlandgame.git":
        raise ValueError("Unexpected engine repository")
    with tempfile.TemporaryDirectory(prefix="outland-engine-") as directory:
        engine = Path(directory)
        run("git", "init", "-q", cwd=engine)
        run("git", "remote", "add", "origin", LOCK["repository"], cwd=engine)
        run("git", "-c", "protocol.file.allow=never", "fetch", "--depth=1", "--no-tags", "origin", commit, cwd=engine)
        run("git", "checkout", "--detach", "FETCH_HEAD", cwd=engine)
        actual = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=engine, text=True).strip()
        if actual != commit:
            raise RuntimeError("Unexpected upstream SHA")
        runtime = engine / "game/runtime.js"
        text = runtime.read_text(encoding="utf-8")
        text = replace_once(text, "touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1", "touch=true")
        text = replace_once(text, "quality=touch?'medium':'high';", "quality='mobile';")
        text = replace_once(text, "antialias:true,powerPreference:'high-performance'", "antialias:false,powerPreference:'high-performance'")
        text = replace_once(text, "function exportRaw(){", "function exportRaw(){if(window.OutlandAndroid){OutlandAndroid.exportJson('outland-recovery-raw.json',JSON.stringify({primary:safeRead(SAVE),backup:safeRead(SAVE_BAK)},null,2));return;}")
        text = replace_once(text, "let url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)]", "if(window.OutlandAndroid){OutlandAndroid.exportJson('outland-save.json',JSON.stringify(data,null,2));return;}let url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)]")
        text = replace_once(text, "if(contextLost)return;\n const rawDt=", "if(contextLost)return;\n if(window.__outlandMobileBackground){last=t;requestAnimationFrame(loop);return;}\n const rawDt=")
        anchor = "}catch(e){console.error(e);$('#error').style.display='grid';$('#errortext').textContent=String(e.message||e)}})();"
        adapter = """
window.__outlandMobileLifecycle = function(active){
 window.__outlandMobileBackground=!active;
 clearInput();frameGovernor.reset();last=performance.now();
 if(!active && mode==='play'){save(true);showPanel('pause');}
 if(!active && !['main','dead','play'].includes(mode))save(true);
};
window.__outlandMobileBack = function(){
 if(placement&&mode==='play'){cancelBuild();return true;}
 if(mode==='play'){save(true);showPanel('pause');return true;}
 if(!['main','dead'].includes(mode)){closePanel();return true;}
 return false;
};
"""
        text = replace_once(text, anchor, adapter + anchor)
        text = replace_once(text, "function renderPanel(type){let p=$('#panel');", "function renderPanel(type){let p=$('#panel');p.dataset.view=type;p.scrollTop=0;")
        text = replace_once(text, "mode=type;clearInput();updateActorHUD();$('#overlay').classList.add('show');", "mode=type;document.body.classList.add('mobile-menu-open');clearInput();updateActorHUD();$('#overlay').classList.add('show');")
        text = replace_once(text, "mode='play';$('#overlay').classList.remove('show');dirty=true", "mode='play';document.body.classList.remove('mobile-menu-open');$('#overlay').classList.remove('show');dirty=true")
        text = replace_once(text, "mode='play';$('#overlay').classList.remove('show');saveClock=0;", "mode='play';document.body.classList.remove('mobile-menu-open');$('#overlay').classList.remove('show');saveClock=0;")
        text = replace_once(text, "One World Software · protótipo independente", "One World Software · Android Alpha")
        text = replace_once(text, "Alpha 0.21.0-dev.1 — Stronghold · muralhas de pedra · construção manual · sem downloads adicionais.", "0.21.0-alpha-mobile.13 · Stronghold · jogo offline")
        text = replace_once(text, "Diagnóstico [F3]", "Diagnóstico de desempenho")
        text = replace_once(text, "O progresso é local a este navegador e origem. Limpar os dados do site pode apagar a jornada.", "A jornada está armazenada neste aparelho. Exporte seu save antes de desinstalar ou limpar os dados do aplicativo.")
        text = replace_once(text, "Progresso salvo neste navegador.", "Progresso salvo neste aparelho.")
        text = replace_once(text, "<span class=\"n\">${i+1}</span>", "")
        text = replace_once(text, "<div class=\"eyebrow\">OUTLAND / ${type.toUpperCase()}</div>", "<div class=\"eyebrow\">OUTLAND · ANDROID</div>")
        text = replace_once(text, "<button class=\"close\" id=\"close\">Fechar</button>", "<button class=\"close\" id=\"close\" aria-label=\"Voltar ao jogo\">Voltar</button>")
        text = replace_once(text, "<button class=\"secondary\" id=\"quality\">Gráficos:", "<button class=\"secondary\" id=\"quality\">Qualidade gráfica:")
        text = replace_once(text, "<div class=\"menuActions\"><button class=\"primary\" id=\"newgame\">Nova jornada</button><button class=\"secondary\" id=\"continue\" ${readSave()?'':'disabled'}>Continuar jornada</button></div>", "<div class=\"menuActions\"><button class=\"primary\" id=\"continue\" ${readSave()?'':'disabled'}>Continuar jornada</button><button class=\"secondary\" id=\"newgame\">Nova jornada</button></div>")
        text = replace_once(text, "quality='mobile';", "quality=mobileInitialQuality();")
        text = replace_once(text, "let resolutionScale=1,diagnostics=false,contextLost=false;", "let resolutionScale=mobileMaxScale(),diagnostics=false,contextLost=false;")
        text = replace_once(text, "p.dataset.view=type;p.scrollTop=0;", "p.dataset.view=type;p.scrollTop=0;if(type==='mobileSettings'){mobileSettingsPanel(p);return;}")
        text = replace_once(text, "<button class=\"secondary\" id=\"quality\">Qualidade gráfica: ${quality==='low'?'MOBILE':quality.toUpperCase()}</button>", "<button class=\"secondary\" id=\"quality\">Configurações · ${quality.toUpperCase()}</button>")
        text = replace_once(text, "$('#quality').onclick=()=>{quality=Object.keys(presets)[(Object.keys(presets).indexOf(quality)+1)%5];resolutionScale=1;frameGovernor.reset();resize();renderPanel('pause')}", "$('#quality').onclick=()=>showPanel('mobileSettings')")
        text = replace_once(text, "yaw-=dx*.006;pitch=clamp(pitch+dy*.004,.06,.85)", "const sensitivity=mobileSensitivity();yaw-=dx*.006*sensitivity;pitch=clamp(pitch+dy*.004*sensitivity,.06,.85)")
        text = replace_once(text, "♞ Desmontar [H]", "♞ Desmontar")
        text = replace_once(text, "+' [H]';return}let home=", ";return}let home=")
        text = replace_once(text, "contextLost=true;save(true);$('#error').style.display='grid';$('#errortext').textContent='Contexto gráfico perdido. Recarregue a página.'", "contextLost=true;mobileRecoverContext()")
        text = replace_once(text, "window.__outlandMobileBack = function(){\n", "window.__outlandMobileBack = function(){\n if(mode==='mobileSettings'){showPanel('pause');return true;}\n")
        text = replace_once(text, "clearInput();frameGovernor.reset();last=performance.now();\n if(!active", "clearInput();frameGovernor.reset();last=performance.now();mobileLastRender=mobileNextRender=mobileSlowSince=0;\n if(!active")
        text = replace_once(text, "window.__outland={graphics:", "window.__outland={mobile:()=>({preferences:mobilePreferences.get(),effectiveQuality:quality,targetFPS:mobileTarget(),fallbacks:mobileFallbacks,scale:resolutionScale,visual:mobileVisualStats()}),graphics:")
        text = replace_once(text, "let governorPlaying=false;\nfunction loop(t){\n if(contextLost)return;\n if(window.__outlandMobileBackground){last=t;requestAnimationFrame(loop);return;}\n const rawDt=Math.max(1,t-last),dt=Math.min(.05,rawDt/1000);\n if(rawDt<=250)meter.sample(rawDt);\n meter.begin();last=t;frame++;\n const playing=mode==='play';\n if(playing!==governorPlaying){frameGovernor.reset();governorPlaying=playing;}\n if(playing&&!document.hidden){\n   const next=frameGovernor.sample(rawDt,presets[quality].target,resolutionScale);\n   if(next!==resolutionScale){resolutionScale=next;frameGovernor.changedScale();resize();}\n   update(dt);\n }\n render();hudClock+=dt;\n if(hudClock>.12){hudClock=0;updateHUD();minimap();updateActorHUD();}\n if(diagnostics&&frame%15===0)updateDiagnostics();\n requestAnimationFrame(loop);\n}\ndocument.addEventListener('visibilitychange',()=>{frameGovernor.reset();last=performance.now();});\n", "// Render pacing independent of simulation. No catch-up rendering bursts.\nfunction loop(t){\n if(contextLost)return;\n const rawDt=Math.max(1,t-last),dt=Math.min(.05,rawDt/1000);last=t;\n const playing=mode==='play',background=window.__outlandMobileBackground||document.hidden;\n if(background){mobileLastRender=mobileNextRender=0;requestAnimationFrame(loop);return;}\n if(mode!==mobileLastMode){\n   mobileLastMode=mode;frameGovernor.reset();mobileSlowSince=0;mobileLastRender=mobileNextRender=0;\n }\n if(playing)update(dt);\n const active=mode==='play',interval=1000/(active?mobileTarget():12);\n if(!mobileNextRender||t>=mobileNextRender-1.5){\n   const ms=mobileLastRender?t-mobileLastRender:0;\n   mobileLastRender=t;\n   mobileNextRender=mobileNextRender&&t-mobileNextRender<interval?mobileNextRender+interval:t+interval;\n   // Preserve phase on small scheduling delays, but never catch up after a stall.\n   if(active&&ms>0){\n     if(ms<=250)meter.sample(ms);\n     mobileAdapt(t,ms);\n   }\n   meter.begin();frame++;render();\n   if(active)mobileRefreshMap(t);\n   if(diagnostics&&frame%15===0)updateDiagnostics();\n }\n hudClock+=dt;\n if(hudClock>(active?.12:.25)){hudClock=0;updateHUD();if(active){updateActorHUD();}}\n requestAnimationFrame(loop);\n}\ndocument.addEventListener('visibilitychange',()=>{frameGovernor.reset();last=performance.now();mobileLastRender=mobileNextRender=mobileSlowSince=0;});\n")
        # The core declares its private state inside try{} in strict mode.
        # All mobile functions must close over that same lexical block.
        marker = "try{\nconst meter=OutlandPerformance.meter(gl),presets=OutlandPerformance.presets;"
        modules = "\n".join((ROOT / "mobile" / name).read_text(encoding="utf-8") for name in ("preferences.js", "performance.js", "control-layout.js", "audio.js", "diagnostics.js", "item-icons.js", "craft-menu.js", "inventory.js", "property-menu.js"))
        text = replace_once(text, marker, "try{\n" + modules + "\nconst meter=OutlandPerformance.meter(gl),presets=OutlandPerformance.presets;")
        text = replace_once(text, "$('#stats').innerHTML=[['♥','hp','hp'],['ϟ','st','st'],['●','food','food'],['◉','water','water']].map(([symbol,k,c])=>`<div class=\"stat\"><span>${symbol}</span><div class=\"track\"><i class=\"${c}\" style=\"width:${player[k]}%\"></i></div><span>${Math.ceil(player[k])}</span></div>`).join('');", "mobileUpdateStats();")
        text = replace_once(text, "c.fillStyle='#72906b';for(const e of entities){if(e.dead||Math.abs(e.x-player.x)>95||Math.abs(e.z-player.z)>95)", "c.fillStyle='#72906b';for(const e of mobileMapEntities()){if(e.dead||Math.abs(e.x-player.x)>95||Math.abs(e.z-player.z)>95)")
        text = replace_once(text, "function sound(kind){try{", "function sound(kind){mobileFeedback(kind);try{")
        text = replace_once(text, "toast(`+${n} ${ITEMS[id].name}`);save(true);return true}", "toast(`+${n} ${ITEMS[id].name}`);mobileFeedback('gather');save(true);return true}")
        text = replace_once(text, "dodgeCD=CombatBalance.dodge.cooldown;tapTarget=null;tapPath=null;sound('swing')", "dodgeCD=CombatBalance.dodge.cooldown;tapTarget=null;tapPath=null;mobileFeedback('dodge');sound('swing')")
        text = replace_once(text, " const w=weatherCanvas.width,h=weatherCanvas.height;\n weatherCtx.clearRect(0,0,w,h);\n if(mode!=='play'||weatherIntensity<.04||environmentFX.covered()||cryptInside(player.x,player.z)||Math.abs(player.x-66)<1.85&&Math.abs(player.z-64)<1.8)return;\n const cfg=", " const visibleRain=mode==='play'&&weatherIntensity>=.04&&!environmentFX.covered()&&!cryptInside(player.x,player.z)&&!(Math.abs(player.x-66)<1.85&&Math.abs(player.z-64)<1.8);\n if(!mobileRainDue(performance.now(),visibleRain))return;\n const w=weatherCanvas.width,h=weatherCanvas.height;\n weatherCtx.clearRect(0,0,w,h);\n if(!visibleRain)return;\n const cfg=")
        text = replace_once(text, "window.__outlandMobileBack = function(){\n", "window.__outlandMobileBack = function(){\n if(mobileControlLayout.close())return true;\n")
        text = replace_once(text, "window.__outlandMobileBackground=!active;", "window.__outlandMobileBackground=!active;if(!active)mobileControlLayout.close();")
        text = replace_once(text, "visual:mobileVisualStats()}),graphics:", "visual:mobileVisualStats(),layout:mobileControlLayout.stats()}),graphics:")
        text = replace_once(text, anchor, "mobileControlLayout.init();\n" + anchor)
        text = replace_once(text, "function sound(kind){mobileFeedback(kind);try{soundCtx||=new (window.AudioContext||window.webkitAudioContext)();if(soundCtx.state==='suspended')soundCtx.resume().catch(()=>{});let t=soundCtx.currentTime,o=soundCtx.createOscillator(),g=soundCtx.createGain();o.type=kind==='hit'||kind==='hoof'?'triangle':'sine';o.frequency.setValueAtTime(kind==='hoof'?95:kind==='hit'?145:kind==='hurt'?85:310,t);o.frequency.exponentialRampToValueAtTime(kind==='hoof'?40:kind==='hit'?45:kind==='hurt'?35:95,t+.12);g.gain.setValueAtTime(kind==='hoof'?.035:.065,t);g.gain.exponentialRampToValueAtTime(.001,t+.15);o.connect(g).connect(soundCtx.destination);o.start(t);o.stop(t+.16)}catch{}}", "function sound(kind){mobileFeedback(kind);mobileAudio.combat(kind);}")
        text = replace_once(text, "mobileFeedback('gather');save(true);return true}", "mobileFeedback('gather');mobileAudio.cue(id==='wood'?'wood':id==='stone'?'stone':'leaf');save(true);return true}")
        text = replace_once(text, "if(background){mobileLastRender=mobileNextRender=0;requestAnimationFrame(loop);return;}", "if(background){mobileAudio.quiet();mobileLastRender=mobileNextRender=0;requestAnimationFrame(loop);return;}")
        text = replace_once(text, "mobileLastMode=mode;frameGovernor.reset();", "mobileLastMode=mode;if(mode!=='play')mobileAudio.quiet(false);frameGovernor.reset();")
        text = replace_once(text, "if(playing)update(dt);", "if(playing){update(dt);mobileAudio.tick(t);}")
        text = replace_once(text, "meter.begin();frame++;render();", "meter.begin();frame++;render();mobileReady();")
        text = replace_once(text, "window.__outlandMobileBackground=!active;if(!active)mobileControlLayout.close();", "window.__outlandMobileBackground=!active;if(!active){mobileControlLayout.close();mobileAudio.quiet();}")
        text = replace_once(text, "layout:mobileControlLayout.stats()}),graphics:", "layout:mobileControlLayout.stats(),audio:mobileAudio.stats()}),graphics:")
        text = replace_once(text, "}else if(type==='craft'){p.innerHTML=head('Fabricação')+`<p>Transforme recursos em equipamentos. Para posicionar estruturas, use o item no inventário. Para assar carne ou pão, fique a menos de 4 m de uma fogueira. Plante sementes em um canteiro com Interagir. Use a estrutura no inventário, toque no terreno, gire paredes e cercas e confirme. Grade de 1,25 m para encaixes e cantos.</p>${RECIPES.map(r=>`<div class=\"recipe\"><div><b>${ITEMS[r.id].icon} ${ITEMS[r.id].name}${r.qty?' × '+r.qty:''}</b><small>${Object.entries(r.req).map(([k,n])=>`${ITEMS[k].name} ${count(k)}/${n}`).join(' · ')}</small></div><button data-craft=\"${r.id}\" ${can(r.req)&&!(['axe','sword','shield','bow','leatherArmor','wardenArmor'].includes(r.id)&&count(r.id))&&(!['cooked','bread'].includes(r.id)||canCook())?'':'disabled'}>Fabricar</button></div>`).join('')}`;p.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>craft(b.dataset.craft))", "}else if(type==='craft'){mobileCraft.panel(p,head)")
        text = replace_once(text, "p.querySelectorAll('[data-trade]').forEach(b=>b.onclick=()=>trade(n,b.dataset.trade))}else if(type==='inventory')", "p.querySelectorAll('[data-trade]').forEach(b=>b.onclick=()=>trade(n,b.dataset.trade));mobileMarketPanel(p,n)}else if(type==='inventory')")
        text = replace_once(text, "}else if(type==='inventory'){p.innerHTML=head('Inventário')+`<p>Armadura: ${equippedArmor?ITEMS[equippedArmor].name:'nenhuma'} · Defesa ${Math.round((1-armorFactor())*100)}%</p><p>◉ ${count('gold')} ouro · Nível ${1+Math.floor(xp/100)} · ${xp} XP · toque em um item para usar, equipar ou construir.</p><div class=\"inventory\">${Object.keys(ITEMS).map(id=>`<button class=\"item\" data-use=\"${id}\" ${count(id)?'':'disabled'}><span>${ITEMS[id].icon}</span><b>${ITEMS[id].name}</b><small>${count(id)} un.${ARMOR[id]?' · '+Math.round(ARMOR[id].reduction*100)+'% defesa'+(equippedArmor===id?' · EQUIPADA':''):''}</small></button>`).join('')}</div>`;p.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>use(b.dataset.use)) ", "}else if(type==='inventory'){mobileInventory.panel(p,head)")
        text = replace_once(text, "const barIds=['wood','stone','berry','water','axe','bow'];$('#hotbar').innerHTML=barIds.map((id,i)=>`<button class=\"slot\" data-slot=\"${id}\" title=\"${ITEMS[id].name}\">${ITEMS[id].icon}<small>0</small></button>`).join('');$('#hotbar').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(mode==='play')use(b.dataset.slot)});", "mobileInventory.renderBar();")
        text = replace_once(text, "let id=['wood','stone','berry','water','axe','bow'][Number(e.code.slice(-1))-1]", "let id=mobileInventory.getSlots()[Number(e.code.slice(-1))-1]")
        text = replace_once(text, "if(type==='structures'){structuresPanel(p,head)}else if(type==='settlement'){settlementPanel(p,head);guardPanel(p);defensePanel(p)}", "if(type==='structures'){mobileStructuresPanel(p,head)}else if(type==='settlement'){mobilePropertyPanel(p,head)}")
        text = replace_once(text, "`<div class=\"chaptercard\"><b>${dir==='buy'?'Comprar':'Vender'}</b>", "`<div class=\"chaptercard\" data-market-dir=\"${dir}\"><b>${dir==='buy'?'Comprar':'Vender'}</b>")
        text = replace_once(text, "$('#buildTitle').textContent=ITEMS[p.id].name+' · '+(p.moveId?'Reposicionamento':count(p.id)+' disponíveis');", "$('#buildTitle').textContent=ITEMS[p.id].name+' · '+(p.moveId?'Reposicionamento':count(p.id)+' na bolsa');")
        text = replace_once(text, "'Local válido · toque no chão para mover'", "'Local válido · confirme para construir ou mover'")
        text = replace_once(text, "mobileControlLayout.init();", "mobileControlLayout.init();document.getElementById('buildCatalog').onclick=()=>{if(mode==='play'&&placement)showPanel('craft');};")
        # GFX-M01: Android-only material and water refinement on the locked upstream.
        text = replace_once(text, "gl.uniform1f(U.uWaterQuality,quality==='ultra'?2:quality==='high'?1:0);", "const enhancedMobile=quality==='mobile'&&mobilePreferences.power()!=='economy';gl.uniform1f(U.uWaterQuality,quality==='ultra'?2:quality==='high'||quality==='medium'?1:enhancedMobile?.75:0);")
        text = replace_once(text, "gl.uniform1f(U.uDetail,normalReady?(quality==='ultra'||quality==='high'?2:quality==='medium'?1:0):0);", "gl.uniform1f(U.uDetail,normalReady?(quality==='ultra'||quality==='high'?2:quality==='medium'?1:enhancedMobile?.75:0):0);")
        # GFX-M02: bounded cosmetic environmental events, on the Android adapter only.
        text = replace_once(text, "mobileFeedback('gather');mobileAudio.cue(id==='wood'?'wood':id==='stone'?'stone':'leaf');save(true);return true}", "mobileFeedback('gather');mobileAudio.cue(id==='wood'?'wood':id==='stone'?'stone':'leaf');environmentFX.burst('gather',e.x,ground(e.x,e.z)+.35,e.z,id);save(true);return true}")
        text = replace_once(text, "toast(ITEMS[id].name+' construído.');save(true);", "toast(ITEMS[id].name+' construído.');environmentFX.burst('build',x,ground(x,z)+.12,z);save(true);")
        text = replace_once(text, "player.vy-=18*dt;player.y+=player.vy*dt;", "const fxWasGrounded=player.grounded;player.vy-=18*dt;const fxLandingSpeed=player.vy;player.y+=player.vy*dt;")
        text = replace_once(text, "else player.grounded=false;environmentFX.update(dt,", "else player.grounded=false;if(!fxWasGrounded&&player.grounded&&fxLandingSpeed< -3)environmentFX.burst('land',player.x,player.y+.06,player.z);environmentFX.update(dt,")
        text = replace_once(text, "const {daylight,fog,sunWarm,sunEnergy,lightDir:sunDir,exposure}=lighting,far=presets[quality].far;", "if(quality!=='potato'&&mobilePreferences.power()!=='economy'&&!interior)atmosphere.mist*=1+.15*lighting.sunWarm+.10*lighting.storm;const {daylight,fog,sunWarm,sunEnergy,lightDir:sunDir,exposure}=lighting,far=presets[quality].far;")
        # POLISH-M01: save integrity and cosmetic isolation.
        text = replace_once(text, "toast(i.name+' utilizado.');if(mode==='inventory')", "toast(i.name+' utilizado.');save(true);if(mode==='inventory')")
        text = replace_once(text, "OUTLAND 0.21.0-dev.2 · WebGL 1", "OUTLAND 0.21.0-alpha-mobile.13 · WebGL 1")
        text = replace_once(text, "environmentFX.burst('gather',e.x,ground(e.x,e.z)+.35,e.z,id);", "mobileSafeBurst('gather',e.x,ground(e.x,e.z)+.35,e.z,id);")
        text = replace_once(text, "environmentFX.burst('build',x,ground(x,z)+.12,z);", "mobileSafeBurst('build',x,ground(x,z)+.12,z);")
        text = replace_once(text, "environmentFX.burst('land',player.x,player.y+.06,player.z);", "mobileSafeBurst('land',player.x,player.y+.06,player.z);")
        # AUDIO-M01: successful interactions only; no changes to gameplay.
        text = replace_once(text, "toast(tavernOpen?'Estalagem aberta':'Estalagem fechada');save(true);return true}", "toast(tavernOpen?'Estalagem aberta':'Estalagem fechada');save(true);mobileAudio.cue('door');return true}")
        text = replace_once(text, "toast(b.open?'Portão aberto.':'Portão fechado.');return true}", "toast(b.open?'Portão aberto.':'Portão fechado.');mobileAudio.cue('door');return true}")
        text = replace_once(text, "toast((r.qty||1)+' × '+ITEMS[id].name+' fabricado.');save(true);", "toast((r.qty||1)+' × '+ITEMS[id].name+' fabricado.');save(true);mobileAudio.cue('craft');")
        text = replace_once(text, "toast(equippedArmor?ITEMS[id].name+' equipada.':'Armadura removida.');save(true);", "toast(equippedArmor?ITEMS[id].name+' equipada.':'Armadura removida.');save(true);mobileAudio.cue('equip');")
        text = replace_once(text, "toast('Estrutura reposicionada.');return true}", "toast('Estrutura reposicionada.');mobileAudio.cue('build');return true}")
        text = replace_once(text, "toast(i.name+' utilizado.');save(true);if(mode==='inventory')", "toast(i.name+' utilizado.');save(true);mobileAudio.cue(i.hp?'bandage':i.food?'eat':'drink');if(mode==='inventory')")
        text = replace_once(text, "mobileSafeBurst('build',x,ground(x,z)+.12,z);save(true);", "mobileSafeBurst('build',x,ground(x,z)+.12,z);save(true);mobileAudio.cue('build');")
        text = replace_once(text, "if(!fxWasGrounded&&player.grounded&&fxLandingSpeed< -3)mobileSafeBurst('land',player.x,player.y+.06,player.z);", "if(!fxWasGrounded&&player.grounded&&fxLandingSpeed< -3){mobileSafeBurst('land',player.x,player.y+.06,player.z);mobileAudio.cue('land');}")
        runtime.write_text(text, encoding="utf-8")
        shader_path = engine / "engine/materials/terrain.glsl"
        shader_text = shader_path.read_text(encoding="utf-8")
        shader_text = replace_once(shader_text, "if(uDetail>.5&&vDist<42.){\n     vec3 nm=normalTile(pg,vec2(0.,0.))*weights.x+\n       normalTile(pd,vec2(1.,0.))*weights.y+normalTile(pr,vec2(0.,1.))*weights.z;\n     float strength=dot(weights,vec3(.84,1.10,1.36))*(1.-smoothstep(12.,42.,vDist));\n     n=bump(n,nm,strength*mix(1.,.42,snow),vec3(1.,0.,0.));\n   }", "if(uDetail>.5&&uDetail<.9&&vDist<20.){\n     // One normal sample on the dominant surface. Fade near blends to hide seams.\n     float dominant=max(weights.x,max(weights.y,weights.z));\n     vec3 nm;\n     if(weights.x>=weights.y&&weights.x>=weights.z)nm=normalTile(pg,vec2(0.,0.));\n     else if(weights.y>=weights.z)nm=normalTile(pd,vec2(1.,0.));\n     else nm=normalTile(pr,vec2(0.,1.));\n     float strength=.92*smoothstep(.50,.85,dominant)*(1.-smoothstep(5.,20.,vDist));\n     n=bump(n,nm,strength*mix(1.,.42,snow),vec3(1.,0.,0.));\n   }else if(uDetail>=.9&&vDist<42.){\n     vec3 nm=normalTile(pg,vec2(0.,0.))*weights.x+\n       normalTile(pd,vec2(1.,0.))*weights.y+normalTile(pr,vec2(0.,1.))*weights.z;\n     float strength=dot(weights,vec3(.84,1.10,1.36))*(1.-smoothstep(12.,42.,vDist));\n     n=bump(n,nm,strength*mix(1.,.42,snow),vec3(1.,0.,0.));\n   }")
        shader_path.write_text(shader_text, encoding="utf-8")
        shader_path = engine / "engine/materials/architecture.glsl"
        shader_text = shader_path.read_text(encoding="utf-8")
        shader_text = replace_once(shader_text, "if(uDetail>1.5&&vDist<25.){", "if(uDetail>.5&&vDist<(uDetail>1.5?25.:12.)){")
        shader_text = replace_once(shader_text, "float strength=(timber?.85:stone?1.08:.64)*(1.-smoothstep(7.,25.,vDist));", "float strength=(timber?.85:stone?1.08:.64)*(1.-smoothstep(uDetail>1.5?7.:3.,uDetail>1.5?25.:12.,vDist))*(uDetail>1.5?1.:.72);")
        shader_path.write_text(shader_text, encoding="utf-8")
        shader_path = engine / "engine/materials/water.glsl"
        shader_text = shader_path.read_text(encoding="utf-8")
        shader_text = replace_once(shader_text, "float detail=1.-smoothstep(18.,70.,vDist);", "float detail=1.-smoothstep(uWaterQuality<.9?8.:18.,uWaterQuality<.9?28.:70.,vDist);")
        shader_path.write_text(shader_text, encoding="utf-8")
        shader_path = engine / "engine/shaders/world.frag.glsl"
        shader_text = shader_path.read_text(encoding="utf-8")
        shader_text = replace_once(shader_text, "if(uDetail>1.5&&vDist<12.){vec2 atlasUV=", "if(uDetail>.5&&vDist<(uDetail>1.5?12.:7.)){vec2 atlasUV=")
        shader_text = replace_once(shader_text, "str*(1.-smoothstep(5.,12.,vDist))", "str*(1.-smoothstep(uDetail>1.5?5.:2.,uDetail>1.5?12.:7.,vDist))*(uDetail>1.5?1.:.58)")
        shader_path.write_text(shader_text, encoding="utf-8")
        fx_path = engine / "engine/renderer/environment-fx.js"
        fx_text = fx_path.read_text(encoding="utf-8")
        fx_text = replace_once(fx_text, "let leafSource=null,covered=false,lastDrawn=0;", "let leafSource=null,covered=false,lastDrawn=0,burstCount=0,rainClock=0;")
        fx_text = replace_once(fx_text, "sourceClock=fireClock=ambientClock=stepDistance=mistClock=0;lastDrawn=0;", "sourceClock=fireClock=ambientClock=stepDistance=mistClock=rainClock=0;lastDrawn=burstCount=0;")
        fx_text = replace_once(fx_text, " function roofCover(){", " // Mobile additions reuse the existing fixed pool and cosmetic RNG only.\n function enhanced(){return quality!=='potato'&&mobilePreferences.power()!=='economy';}\n function burst(kind,x,y,z,material){\n   if(failed||mode!=='play'||!enhanced()||!['gather','build','land'].includes(kind))return;\n   if(![x,y,z].every(Number.isFinite)||Math.hypot(x-player.x,z-player.z)>24)return;\n   const wet=kind==='land'&&(height(x,z)<.25||riverWet(x,z)&&!bridgeAt(x,z));\n   const leaf=kind==='gather'&&(material!=='wood'&&material!=='stone');\n   const limit=Math.min(quality==='mobile'?4:6,Math.max(0,budget().limit-active.length-6));\n   for(let i=0;i<limit;i++){\n     const a=range(0,TAU),speed=range(.18,.65),dx=Math.cos(a),dz=Math.sin(a);\n     if(wet)spawn(4,x+dx*.12,y+.05,z+dz*.12,.40,range(.025,.05),dx*speed,range(.55,1.05),dz*speed,.62);\n     else if(leaf)spawn(2,x+dx*.12,y+.15,z+dz*.12,range(.65,1.1),range(.025,.06),dx*speed,range(.10,.38),dz*speed,.75);\n     else if(weatherIntensity<.45)spawn(3,x+dx*.10,y+.05,z+dz*.10,range(.38,.78),range(.065,.14),dx*speed,range(.08,.28),dz*speed,.28);\n   }\n   burstCount++;\n }\n function roofCover(){")
        fx_text = replace_once(fx_text, "   mistClock-=dt;", "   rainClock-=dt;\n   if(rainClock<=0){\n     rainClock=.28;\n     if(enhanced()&&!covered&&weatherIntensity>.24&&active.length<cfg.limit-6){\n       const a=range(0,TAU),r=range(1.5,6.0),x=player.x+Math.cos(a)*r,z=player.z+Math.sin(a)*r;\n       const y=ground(x,z);\n       // Cosmetic droplets on natural ground near the player; cover is approximate.\n       if(Math.abs(y-player.y)<1.6&&Math.abs(y-height(x,z))<.20){\n         spawn(4,x,y+.045,z,.32,range(.018,.035),range(-.16,.16),range(.35,.65),range(-.16,.16),.43*weatherIntensity);\n       }\n     }\n   }\n   mistClock-=dt;")
        fx_text = replace_once(fx_text, "if(!covered&&cfg.limit>=80&&(weatherIntensity>.35||clock>4.7&&clock<8.2)){", "if(!covered&&(cfg.limit>=80||enhanced()&&cfg.limit>=48&&active.length<cfg.limit-6)&&(weatherIntensity>.35||clock>4.7&&clock<8.2)){")
        fx_text = replace_once(fx_text, "return {reset,update,draw:drawBatch,", "return {reset,update,burst,draw:drawBatch,")
        fx_text = replace_once(fx_text, "stats:()=>({active:active.length,", "stats:()=>({bursts:burstCount,active:active.length,")
        fx_path.write_text(fx_text, encoding="utf-8")
        run("node", str(ROOT / "tests/mobile-environment.cjs"), str(fx_path))
        run("node", str(ROOT / "tests/mobile-audio.cjs"), str(ROOT / "mobile/audio.js"))
        run("node", str(ROOT / "tests/mobile-scope.cjs"), str(runtime))
        shell = engine / "game/shell.html"
        html = shell.read_text(encoding="utf-8")
        html = replace_once(html, "OUTLAND / CHAPTER I / 0.20.0", "OUTLAND / MOBILE ALPHA")
        html = replace_once(html, "</style></head>", """
/* Native Android shell: keep controls in the safe landscape content area. */
.touchmode button{touch-action:manipulation}
.touchmode .panel{overscroll-behavior:contain;touch-action:pan-y}
</style></head>""")
        html = replace_once(html, "<body><canvas id=\"game\"", "<body class=\"mobile-menu-open\"><canvas id=\"game\"")
        html = replace_once(html, "▦ Inventário [E]", "▦ <span>Bolsa</span>")
        html = replace_once(html, "⚒ Fabricação [C]", "⚒ <span>Criar</span>")
        html = replace_once(html, "◇ Diário [J]", "◇ <span>Diário</span>")
        html = replace_once(html, "Ⅱ Menu [Esc]", "Ⅱ <span>Pausa</span>")
        html = replace_once(html, "Girar 90 graus (T)", "Girar 90 graus")
        html = replace_once(html, "aria-label=\"Defender ou parry no timing\"", "aria-label=\"Manter pressionado para defender\"")
        html = replace_once(html, "<div id=\"joystick\" class=\"joystick\">", "<div id=\"joystick\" class=\"joystick\" aria-label=\"Controle de movimento\">")
        html = replace_once(html, "<div class=\"actions\"><button", "<div class=\"actions\" aria-label=\"Comandos de jogo\"><button")
        html = replace_once(html, "Se WebGL estiver indisponível, use um navegador compatível. Se houver erro de shader, informe a mensagem acima.", "Se o motor não iniciar, atualize o Android System WebView. Informe a mensagem acima para diagnóstico.")
        html = replace_once(html, "</style></head>", (ROOT / "mobile/ui.css").read_text(encoding="utf-8") + "\n</style></head>")
        html = replace_once(html, '<p id="errortext"></p>', '<p id="errortext"></p><button class="secondary" id="mobile-recover">Reiniciar no modo seguro</button>')
        html = replace_once(html, '<div id="overlay" class="show">', '<div id="mobile-loading" role="status"><div><small>ONE WORLD SOFTWARE</small><h1>OUTLAND</h1><p>Preparando o mundo...</p></div></div><div id="overlay" class="show">')
        html = replace_once(html, '<button id="buildCancel">✕ Cancelar</button>', '<button id="buildCancel">✕ Cancelar</button><button id="buildCatalog">Catálogo</button>')
        shell.write_text(html, encoding="utf-8")
        run("python3", "tools/build.py", cwd=engine)
        run("python3", "tools/build.py", "--check", cwd=engine)
        page = (engine / "index.html").read_text(encoding="utf-8")
        if "/* @include:" in page or "/* @base64:" in page:
            raise RuntimeError("Unexpanded engine source")
        scripts = re.findall(r"<script>(.*?)</script>", page, flags=re.S)
        if len(scripts) != 4:
            raise RuntimeError(f"Unexpected number of script blocks: {len(scripts)}")
        for i, script in enumerate(scripts):
            js = engine / f"mobile-syntax-{i}.js"
            js.write_text(script, encoding="utf-8")
            run("node", "--check", str(js), cwd=engine)
        args.output.mkdir(parents=True, exist_ok=True)
        payload = page.encode("utf-8")
        (args.output / "index.html").write_bytes(payload)
        (args.output / "engine-build.json").write_text(json.dumps({
            "commit": commit, "html_sha256": hashlib.sha256(payload).hexdigest(),
            "mission": LOCK["mission"], "mobile_adapter": 13, "mobile_ui": "M02.01-M02.08", "mobile_polish": "M03.01-M03.08", "mobile_version": "0.21.0-alpha-mobile.13", "mobile_crafting": "M04.01-M04.06", "mobile_graphics": "GFX-M01+ENV-M01+POLISH-M01", "mobile_audio": "AUDIO-M01"
        }, indent=2) + "\n", encoding="utf-8")
        print("Android offline engine:", commit, len(payload), "bytes")

if __name__ == "__main__":
    main()
