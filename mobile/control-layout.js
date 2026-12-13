// M03.04: independent, normalized touch layout; no gameplay events in editor.
const mobileControlLayout=(()=>{
 const storage='outland.mobile.layout.v1';
 const ids=['joystick','interact','attack','heavyAttack','jump','sprint','dodge','block','mount'];
 const names=['Movimento','Interagir','Atacar','Pesado','Pular','Correr','Esquiva','Defender','Montar'];
 let saved=null,editor=null,drag=null,draft=null,preview=null,g=null,ready=false,applied=false;
 const node=id=>document.getElementById(id);
 const copy=p=>Object.fromEntries(ids.map(id=>[id,[...p[id]]]));
 function validData(d){return d&&d.v===1&&d.positions&&ids.every(id=>Array.isArray(d.positions[id])&&d.positions[id].length===2&&d.positions[id].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1));}
 try{const d=JSON.parse(localStorage.getItem(storage)||'null');if(validData(d))saved=copy(d.positions);}catch{}
 function rect(el){const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};}
 function overlap(a,b){return a.x<b.x+b.w+2&&a.x+a.w+2>b.x&&a.y<b.y+b.h+2&&a.y+a.h+2>b.y;}
 function clear(){
   document.body.classList.remove('mobile-custom-layout');
   for(const id of ids){node(id).style.removeProperty('left');node(id).style.removeProperty('top');}
   applied=false;
 }
 function measure(){
   const w=innerWidth,h=innerHeight,controls={},positions={};
   for(const id of ids){
     const r=rect(node(id));if(r.w<1||r.h<1||w<1||h<1)return null;
     controls[id]={w:r.w,h:r.h};positions[id]=[(r.x+r.w/2)/w,(r.y+r.h/2)/h];
   }
   const reserved=[...document.querySelectorAll('#hud .top>div,#hud .righttools,#hud .hotbar,#hud .location')].map(rect).filter(r=>r.w>0&&r.h>0);
   const probe=document.createElement('div');probe.className='mobile-safe-probe';document.body.append(probe);
   const r=rect(probe);probe.remove();
   return {w,h,controls,positions,reserved,safe:{x:r.x,y:Math.max(r.y,48),right:r.x+r.w,bottom:r.y+r.h}};
 }
 function box(id,p,m){const {w,h}=m.controls[id];return {x:p[0]*m.w-w/2,y:p[1]*m.h-h/2,w,h};}
 function limit(id,p,m){
   const {w,h}=m.controls[id],s=m.safe;
   return [Math.max((s.x+w/2)/m.w,Math.min((s.right-w/2)/m.w,p[0])),Math.max((s.y+h/2)/m.h,Math.min((s.bottom-h/2)/m.h,p[1]))];
 }
 function conflict(id,p,m){
   const a=box(id,p[id],m),s=m.safe;
   return a.x<s.x-.5||a.y<s.y-.5||a.x+a.w>s.right+.5||a.y+a.h>s.bottom+.5||m.reserved.some(b=>overlap(a,b))||ids.some(other=>other!==id&&overlap(a,box(other,p[other],m)));
 }
 function valid(p,m){return !!m&&ids.every(id=>!conflict(id,p,m));}
 function apply(){
   if(!ready||editor)return false;
   clear();if(!saved||document.body.classList.contains('placing'))return false;
   const m=measure();if(!valid(saved,m))return false;
   document.body.classList.add('mobile-custom-layout');
   for(const id of ids){const r=box(id,saved[id],m);Object.assign(node(id).style,{left:r.x+'px',top:r.y+'px'});}
   applied=true;return true;
 }
 function draw(){
   for(const id of ids){const r=box(id,draft[id],g),el=preview[id];Object.assign(el.style,{left:r.x+'px',top:r.y+'px'});el.classList.toggle('layout-conflict',conflict(id,draft,g));}
   const ok=valid(draft,g);editor.querySelector('[data-save]').disabled=!ok;
   editor.querySelector('[data-message]').textContent=ok?'Arraste os controles e salve.':'Ajuste os controles destacados para evitar sobreposições.';
 }
 function close(){
   if(!editor)return false;
   editor.remove();editor=drag=draft=preview=g=null;apply();return true;
 }
 function save(){
   if(!valid(draft,g))return;
   const next=copy(draft);
   try{localStorage.setItem(storage,JSON.stringify({v:1,positions:next}));}
   catch{editor.querySelector('[data-message]').textContent='Não foi possível salvar o layout.';return;}
   saved=next;close();
 }
 function reset(){
   try{localStorage.removeItem(storage);}catch{editor.querySelector('[data-message]').textContent='Não foi possível restaurar o padrão.';return;}
   saved=null;close();
 }
 function open(){
   if(editor||mode!=='mobileSettings')return;
   clearInput();clear();g=measure();
   if(!g){alert('Use a orientação horizontal para editar.');return;}
   draft=copy(saved&&valid(saved,g)?saved:g.positions);
   editor=document.createElement('section');editor.className='mobile-layout-editor';editor.setAttribute('role','dialog');editor.setAttribute('aria-label','Editor de controles');
   editor.innerHTML='<div class="layout-toolbar"><b>Editar controles</b><button data-cancel>Cancelar</button><button data-reset>Padrão</button><button data-save>Salvar</button></div><p data-message aria-live="polite"></p>';
   document.body.append(editor);
   for(const r of g.reserved){const el=document.createElement('div');el.className='layout-reserved';Object.assign(el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});editor.append(el);}
   preview={};
   for(let i=0;i<ids.length;i++){
     const id=ids[i],el=document.createElement('button'),dim=g.controls[id];
     el.type='button';el.className='layout-drag';el.textContent=names[i];el.setAttribute('aria-label','Mover '+names[i]);
     if(id==='attack')el.classList.add('layout-attack');
     Object.assign(el.style,{width:dim.w+'px',height:dim.h+'px'});editor.append(el);preview[id]=el;
     el.addEventListener('pointerdown',e=>{
       if(drag||e.button!==0)return;
       e.preventDefault();e.stopPropagation();el.setPointerCapture(e.pointerId);
       drag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,origin:[...draft[id]]};
     });
     el.addEventListener('pointermove',e=>{
       if(!drag||drag.pointer!==e.pointerId||drag.id!==id)return;
       e.preventDefault();draft[id]=limit(id,[drag.origin[0]+(e.clientX-drag.x)/g.w,drag.origin[1]+(e.clientY-drag.y)/g.h],g);draw();
     });
     for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,e=>{if(drag&&drag.pointer===e.pointerId&&drag.id===id)drag=null;});
   }
   editor.querySelector('[data-cancel]').onclick=close;editor.querySelector('[data-reset]').onclick=reset;editor.querySelector('[data-save]').onclick=save;draw();
 }
 function init(){
   ready=true;apply();
   window.addEventListener('resize',()=>{if(editor)close();else apply();});
   let placing=document.body.classList.contains('placing'),size=document.body.dataset.controlSize;
   new MutationObserver(()=>{
     const next=document.body.classList.contains('placing'),nextSize=document.body.dataset.controlSize;
     if(next===placing&&nextSize===size)return;
     placing=next;size=nextSize;if(!editor)apply();
   }).observe(document.body,{attributes:true,attributeFilter:['class','data-control-size']});
 }
 return {init,open,close,apply,stats:()=>({custom:!!saved,applied,editing:!!editor})};
})();
