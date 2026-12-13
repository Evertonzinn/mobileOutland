// M04.01 — categorized crafting UI. The core remains authoritative for inventory and placement.
const mobileCraft=(()=>{
 const groups=[
  ['food','Alimentos',['bread','cooked']],
  ['weapons','Armas e munição',['sword','bow','arrow']],
  ['gear','Equipamentos',['axe','shield','leatherArmor']],
  ['survival','Sobrevivência',['bandage','campfire']],
  ['house','Casas e fundações',['woodFoundation','stoneFoundation','woodFloor','stoneFloor','houseWoodWall','houseStoneWall','houseDoor','houseWindow','houseRoof','shelter']],
  ['defense','Fortificações',['wall','stoneWall','fence','gate','watchTower']],
  ['production','Produção e armazenamento',['seed','farm','woodpost','stonepost','storage']]
 ];
 const categoryById=new Map(groups.flatMap(([key,,ids])=>ids.map(id=>[id,key])));
 const unique=new Set(['axe','sword','shield','bow','leatherArmor','wardenArmor']);
 let category='all',query='',onlyReady=false;
 const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function group(id){return categoryById.get(id)||'other';}
 function reason(r){
   if(unique.has(r.id)&&count(r.id))return 'Já fabricado';
   if(count(r.id)+(r.qty||1)>=100000)return 'Limite da bolsa';
   if(!can(r.req))return 'Materiais insuficientes';
   if(['bread','cooked'].includes(r.id)&&!canCook())return 'Requer fogueira a menos de 4 m, sem obstáculo';
   return '';
 }
 function select(cat,q,ready){
   const order=new Map(groups.flatMap(([,,ids])=>ids).map((id,i)=>[id,i]));
   return RECIPES.filter(r=>(cat==='all'||group(r.id)===cat)&&(!ready||!reason(r))&&normalize(ITEMS[r.id].name+' '+r.id).includes(normalize(q))).sort((a,b)=>(order.get(a.id)??999)-(order.get(b.id)??999));
 }
 function panel(p,head){
   const all=RECIPES.length,available=RECIPES.filter(r=>!reason(r)).length;
   const categories=[['all','Todas'],...groups.map(([key,label])=>[key,label])];
   if(RECIPES.some(r=>group(r.id)==='other'))categories.push(['other','Outras']);
   p.innerHTML=head('Criar e construir')+'<p class="craft-summary">'+available+' de '+all+' receitas disponíveis com seus recursos e condições atuais.</p>'+
    '<div class="craft-filter"><label class="craft-search">Buscar receita<input id="craft-search" type="search" maxlength="80" placeholder="Ex.: parede, espada, pão"></label><label class="craft-ready"><input id="craft-ready" type="checkbox"> Só fabricáveis</label></div>'+
    '<div class="craft-tabs" role="group" aria-label="Categorias">'+categories.map(([key,label])=>'<button type="button" data-category="'+key+'" aria-pressed="false">'+label+' <small>'+RECIPES.filter(r=>key==='all'||group(r.id)===key).length+'</small></button>').join('')+'</div>'+
    '<p class="craft-help">Fabrique com os recursos da bolsa. Para estruturas prontas, use Posicionar; confirme no terreno. Alimentos cozidos exigem fogueira próxima.</p><div class="craft-results" aria-live="polite"></div>';
   const search=p.querySelector('#craft-search'),ready=p.querySelector('#craft-ready'),result=p.querySelector('.craft-results');
   search.value=query;ready.checked=onlyReady;
   function draw(){
     for(const btn of p.querySelectorAll('[data-category]'))btn.setAttribute('aria-pressed',String(btn.dataset.category===category));
     const rows=select(category,query,onlyReady);
     if(!rows.length){result.innerHTML='<p class="craft-empty">Nenhuma receita neste filtro. Tente outra categoria ou limpe a busca.</p>';return;}
     result.innerHTML=rows.map(r=>{
       const item=ITEMS[r.id],blocked=reason(r),structure=BUILD_TYPES.includes(r.id),owned=count(r.id);
       const costs=Object.entries(r.req).map(([id,n])=>'<span class="craft-cost '+(count(id)>=n?'enough':'missing')+'">'+ITEMS[id].icon+' '+ITEMS[id].name+' '+count(id)+'/'+n+'</span>').join('');
       const place=structure&&owned>0?'<button type="button" class="craft-place" data-place="'+r.id+'" '+(mounted?'disabled':'')+'>Posicionar ('+owned+')</button>':'';
       return '<article class="craft-card"><div class="craft-title"><span class="craft-icon" aria-hidden="true">'+mobileItemIcons.icon(r.id)+'</span><div><b>'+item.name+(r.qty?' × '+r.qty:'')+'</b><small>Na bolsa: '+owned+'</small></div></div><div class="craft-costs">'+costs+'</div><div class="craft-status '+(blocked?'blocked':'ready')+'">'+(blocked||'Pronto para fabricar')+'</div><div class="craft-actions"><button type="button" class="craft-make" data-craft="'+r.id+'" '+(blocked?'disabled':'')+'>Fabricar</button>'+place+'</div></article>';
     }).join('');
   }
   for(const b of p.querySelectorAll('[data-category]'))b.onclick=()=>{category=b.dataset.category;draw();};
   search.oninput=()=>{query=search.value.slice(0,80);draw();};
   ready.onchange=()=>{onlyReady=ready.checked;draw();};
   result.onclick=e=>{
     const b=e.target.closest('button');if(!b||b.disabled||!result.contains(b)||mode!=='craft')return;
     const id=b.dataset.craft||b.dataset.place,r=RECIPES.find(r=>r.id===id);if(!r)return;
     if(b.dataset.craft&&!reason(r)){const top=p.scrollTop;craft(id);p.scrollTop=top;}
     else if(b.dataset.place&&BUILD_TYPES.includes(id)&&count(id)>0&&!mounted){closePanel();use(id);}
   };
   draw();
 }
 return {panel,group,reason,select};
})();
