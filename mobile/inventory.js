// M04.02–03: inventory filters and independent six-slot preferences.
const mobileInventory=(()=>{
 const defaults=['wood','stone','berry','water','axe','bow'],storage='outland.mobile.hotbar.v1';
 const groups=[['all','Todos'],['food','Comida e bebida'],['combat','Armas e defesa'],['tools','Ferramentas'],['resources','Recursos'],['build','Construções'],['other','Outros']];
 let category='all',ownedOnly=true,query='',slots=null,sort='default';
 const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function group(id){
   if(BUILD_TYPES.includes(id))return 'build';
   if(['berry','water','meat','cooked','bread'].includes(id))return 'food';
   if(['sword','bow','arrow','shield','leatherArmor','wardenArmor'].includes(id))return 'combat';
   if(id==='axe'||id==='bandage')return 'tools';
   if(['wood','stone','fiber','hide','seed','wheat'].includes(id))return 'resources';
   return 'other';
 }
 function validSlots(a){return Array.isArray(a)&&a.length===6&&new Set(a).size===6&&a.every(id=>typeof id==='string'&&Object.hasOwn(ITEMS,id)&&id!=='gold');}
 function getSlots(){
   if(!slots){try{const value=JSON.parse(localStorage.getItem(storage)||'null');if(validSlots(value))slots=value.slice();}catch{}if(!slots)slots=defaults.slice();}
   return slots.slice();
 }
 function assign(index,id){
   if(!Number.isInteger(index)||index<0||index>=6||!Object.hasOwn(ITEMS,id)||id==='gold')return false;
   const next=getSlots(),old=next.indexOf(id);
   if(old>=0)next[old]=next[index];next[index]=id;
   if(!validSlots(next))return false;
   try{localStorage.setItem(storage,JSON.stringify(next));}catch{return false;}
   slots=next;return true;
 }
 function reset(){try{localStorage.removeItem(storage);}catch{return false;}slots=defaults.slice();return true;}
 function select(cat,q,owned){return Object.keys(ITEMS).filter(id=>(cat==='all'||group(id)===cat)&&(!owned||count(id)>0)&&normalize(ITEMS[id].name+' '+id).includes(normalize(q)));}
 function sorted(cat,q,owned,order='default'){
   const ids=select(cat,q,owned),byName=(a,b)=>ITEMS[a].name.localeCompare(ITEMS[b].name,'pt-BR')||a.localeCompare(b);
   if(order==='name')ids.sort(byName);
   else if(order==='quantity')ids.sort((a,b)=>count(b)-count(a)||byName(a,b));
   else if(order==='type')ids.sort((a,b)=>group(a).localeCompare(group(b))||byName(a,b));
   return ids;
 }
 function renderBar(){
   const root=document.getElementById('hotbar');
   root.innerHTML=getSlots().map(id=>'<button class="slot" data-slot="'+id+'" title="'+ITEMS[id].name+'" aria-label="'+ITEMS[id].name+'">'+mobileItemIcons.icon(id)+'<small>0</small></button>').join('');
   root.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(mode==='play'&&count(b.dataset.slot))use(b.dataset.slot);});
   dirty=true;
 }
 function panel(p,head){
   p.innerHTML=head('Bolsa e equipamentos')+'<p class="craft-summary">◉ '+count('gold')+' ouro · Nível '+(1+Math.floor(xp/100))+' · Defesa '+Math.round((1-armorFactor())*100)+'% · Armadura: '+(equippedArmor?ITEMS[equippedArmor].name:'nenhuma')+'</p>'+
    '<div class="craft-filter"><label class="craft-search">Buscar item<input id="inventory-search" type="search" maxlength="80" placeholder="Nome do item"></label><label class="craft-ready"><input type="checkbox" id="inventory-owned"> Só na bolsa</label><label class="craft-search mobile-inv-sort">Ordenar<select id="inventory-sort"><option value="default">Padrão</option><option value="name">Nome</option><option value="quantity">Quantidade</option><option value="type">Tipo</option></select></label></div>'+
    '<div class="craft-tabs" role="group" aria-label="Categorias da bolsa">'+groups.map(([id,label])=>'<button type="button" data-inv-category="'+id+'" aria-pressed="false">'+label+'</button>').join('')+'</div>'+
    '<details class="mobile-quick-editor"><summary>Personalizar acesso rápido (6 espaços)</summary><div class="mobile-quick-slots"></div><button type="button" id="quick-reset">Restaurar barra padrão</button><p class="fine" id="quick-message" aria-live="polite">Selecionar um item já presente troca os dois espaços. Não consome recursos.</p></details>'+
    '<div class="craft-results" id="inventory-results"></div>';
   const input=p.querySelector('#inventory-search'),owned=p.querySelector('#inventory-owned'),result=p.querySelector('#inventory-results'),quick=p.querySelector('.mobile-quick-slots'),message=p.querySelector('#quick-message');
   const order=p.querySelector('#inventory-sort');input.value=query;owned.checked=ownedOnly;order.value=sort;
   function drawQuick(){
     const current=getSlots(),choices=Object.keys(ITEMS).filter(id=>id!=='gold');
     quick.innerHTML=current.map((id,i)=>'<label>Espaço '+(i+1)+'<select data-quick="'+i+'">'+choices.map(k=>'<option value="'+k+'" '+(k===id?'selected':'')+'>'+ITEMS[k].icon+' '+ITEMS[k].name+'</option>').join('')+'</select></label>').join('');
     for(const el of quick.querySelectorAll('[data-quick]'))el.onchange=()=>{const ok=assign(Number(el.dataset.quick),el.value);if(ok)renderBar();drawQuick();message.textContent=ok?'Barra salva.':'Não foi possível salvar a barra.';};
   }
   function draw(){
     for(const b of p.querySelectorAll('[data-inv-category]'))b.setAttribute('aria-pressed',String(b.dataset.invCategory===category));
     const ids=sorted(category,query,ownedOnly,sort);
     result.innerHTML=ids.length?ids.map(id=>{
       const item=ITEMS[id],n=count(id),armor=ARMOR[id],structure=BUILD_TYPES.includes(id);
       const action=structure?'Posicionar':armor?(equippedArmor===id?'Remover':'Equipar'):item.food||item.water||item.hp?'Usar':'Selecionar';
       const recipe=RECIPES.find(r=>r.id===id);const details=[item.food?'Fome +'+item.food:'',item.water?'Água +'+item.water:'',item.hp?'Vida +'+item.hp:'',armor?'Defesa '+Math.round(armor.reduction*100)+'%':'',equippedArmor===id?'Equipada':''].filter(Boolean).join(' · ');
       return '<article class="craft-card"><div class="craft-title"><span class="craft-icon">'+mobileItemIcons.icon(id)+'</span><div><b>'+item.name+'</b><small>'+n+' un.</small></div></div><small class="inventory-detail">'+(details||'')+'</small>'+(recipe?'<details class="mobile-item-recipe"><summary>Receita de fabricação</summary><small>'+Object.entries(recipe.req).map(([k,v])=>ITEMS[k].name+' '+count(k)+'/'+v).join(' · ')+'</small></details>':'')+'<div class="craft-actions"><button type="button" data-use="'+id+'" '+(!n||id==='gold'||structure&&mounted?'disabled':'')+'>'+action+'</button></div></article>';
     }).join(''):'<p class="craft-empty">Nenhum item neste filtro.</p>';
   }
   p.querySelector('#quick-reset').onclick=()=>{const ok=reset();if(ok)renderBar();drawQuick();message.textContent=ok?'Barra padrão restaurada.':'Não foi possível restaurar.';};
   for(const b of p.querySelectorAll('[data-inv-category]'))b.onclick=()=>{category=b.dataset.invCategory;draw();};
   input.oninput=()=>{query=input.value.slice(0,80);draw();};
   owned.onchange=()=>{ownedOnly=owned.checked;draw();};order.onchange=()=>{sort=order.value;draw();};
   result.onclick=e=>{
     const b=e.target.closest('button[data-use]');if(!b||b.disabled||mode!=='inventory')return;
     const id=b.dataset.use;if(!Object.hasOwn(ITEMS,id)||!count(id)||id==='gold'||BUILD_TYPES.includes(id)&&mounted)return;
     const top=p.scrollTop;use(id);if(mode==='inventory')p.scrollTop=top;
   };
   drawQuick();draw();
 }
 return {getSlots,assign,reset,select,sorted,group,renderBar,panel};
})();
