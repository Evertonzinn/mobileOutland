// M04.05–06: group existing authoritative panels without replacing handlers.
let mobilePropertyTab='workers',mobileMarketTab='buy',mobileMarketNpc=null;
function mobilePanelTabs(p,items,current,onSelect,before){
 const nav=document.createElement('div');nav.className='craft-tabs mobile-section-tabs';nav.setAttribute('role','group');
 for(const [id,label] of items){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(id===current));b.onclick=()=>onSelect(id);nav.append(b);}
 if(before)p.insertBefore(nav,before);else p.append(nav);
 return nav;
}
function mobilePropertyPanel(p,head){
 settlementPanel(p,head);
 // Preserve panel head and original recruitment event listeners by moving nodes.
 const first=p.firstElementChild;
 const wrap=(nodes,key)=>{const el=document.createElement('section');el.dataset.propertySection=key;for(const n of nodes)el.append(n);p.append(el);return el;};
 const workers=wrap([...p.children].filter(n=>n!==first),'workers');
 const beforeGuard=new Set(p.children);guardPanel(p);
 const guards=wrap([...p.children].filter(n=>!beforeGuard.has(n)),'guards');
 const beforeDefense=new Set(p.children);defensePanel(p);
 const defense=wrap([...p.children].filter(n=>!beforeDefense.has(n)),'defense');
 const sections={workers,guards,defense};
 const overview=document.createElement('p');overview.className='craft-summary';overview.textContent=built.length+'/500 estruturas · '+settlers.length+'/6 trabalhadores · '+hiredGuards.length+'/4 guardas';
 p.insertBefore(overview,workers);
 const nav=mobilePanelTabs(p,[['workers','Trabalhadores'],['guards','Guardas'],['defense','Defesa']],mobilePropertyTab,id=>{mobilePropertyTab=id;draw();},workers);
 const edit=document.createElement('button');edit.type='button';edit.className='secondary mobile-structures-link';edit.textContent='Editar construções próximas';edit.onclick=()=>showPanel('structures');p.insertBefore(edit,workers);
 function draw(){for(const [id,el] of Object.entries(sections))el.hidden=id!==mobilePropertyTab;[...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(Object.keys(sections)[i]===mobilePropertyTab)));}
 draw();
}
function mobileStructuresPanel(p,head){
 structuresPanel(p,head);
 const link=document.createElement('button');link.type='button';link.className='secondary mobile-structures-link';link.textContent='Administrar propriedade';link.onclick=()=>showPanel('settlement');
 p.insertBefore(link,p.children[1]||null);
}
function mobileMarketPanel(p,npc){
 const cards=[...p.querySelectorAll('[data-market-dir]')];if(!cards.length)return;
 if(mobileMarketNpc!==npc.id){mobileMarketNpc=npc.id;mobileMarketTab='buy';}
 const nav=mobilePanelTabs(p,[['buy','Comprar'],['sell','Vender'],['all','Tudo']],mobileMarketTab,id=>{mobileMarketTab=id;draw();},cards[0]);
 function draw(){for(const c of cards)c.hidden=mobileMarketTab!=='all'&&c.dataset.marketDir!==mobileMarketTab;[...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(['buy','sell','all'][i]===mobileMarketTab)));}
 draw();
}
