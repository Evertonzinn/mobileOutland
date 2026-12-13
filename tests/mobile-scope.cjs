// Exercise the actual adapted runtime prefix with the same lexical scope.
// No WebGL or browser required; this is NOT a full engine boot test.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2],'utf8');
const marker='const meter=OutlandPerformance.meter(gl),presets=OutlandPerformance.presets;';
const idx=source.indexOf(marker);
assert.ok(idx>0&&idx===source.lastIndexOf(marker),'runtime marker');
const prefix=source.slice(0,idx);
const opening=prefix.indexOf('try{\n');
for(const declaration of ['const mobilePreferences=','function mobileUpdateStats(','const mobileControlLayout=','const mobileAudio=','function mobileDiagnosticReport(','const mobileItemIcons=','const mobileCraft=','const mobileInventory=','function mobilePropertyPanel(']){
 const i=prefix.indexOf(declaration);assert.ok(opening>=0&&i>opening,'mobile module must be inside core try: '+declaration);
}
const elements=new Map(),storage=new Map(),classes=new Set();
function element(){
 return {style:{removeProperty(k){delete this[k]}},dataset:{},children:[],classList:{
 add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)
 },append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children},
 addEventListener(){},getContext(){return {}},textContent:''};
}
function get(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);}
const listeners=new Map();
const doc={body:element(),querySelector:get,getElementById:get,createElement:element,createDocumentFragment:element,hidden:false,
 addEventListener(type,handler){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(handler);}
};
const sandbox={document:doc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,MutationObserver:class{observe(){}},addEventListener(){}};
sandbox.window=sandbox;
const catalogStart=source.indexOf('const ITEMS=');
const catalogEnd=source.indexOf(";const SAVE=",catalogStart);
assert.ok(catalogStart>idx&&catalogEnd>catalogStart,'actual core recipe catalogue');
const catalog=source.slice(catalogStart,catalogEnd+1);
const buildTypes=source.match(/const BUILD_TYPES=\[[^\]]+\]/)?.[0];
assert.ok(buildTypes,'actual build types');
const stub=catalog+';'+buildTypes+';'+`
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const player={hp:77.2,st:50,food:105,water:-2,x:0,z:0};
const CS=32,key=(x,z)=>x+','+z,chunks=new Map([['0,0',{entities:[{id:'near'}]}]]);
const presets={mobile:{target:30}};let quality='mobile',resolutionScale=1,mode='play';
const frameGovernor={reset(){}};
let mapCalls=0;function minimap(){mapCalls++;}function resize(){}function clearInput(){}
mobileUpdateStats();
if(mobileStatusRows.map(r=>r.label.textContent).join(',')!=='78,50,100,0')throw Error('HUD values');
mobileUpdateStats();
if([...mobileMapEntities()].map(e=>e.id).join(',')!=='near')throw Error('map scope');
mobileRefreshMap(1000);mobileRefreshMap(1050);
if(mapCalls!==1)throw Error('minimap pacing');
mobilePreferences.set({power:'economy'});
mobileApplyPreferences();
if(resolutionScale!==.82||mobileTarget()!==30)throw Error('settings scope');
mobileControlLayout.init();
mobilePreferences.set({effects:0,ambient:100});
if(mobilePreferences.get().effects!==0||mobilePreferences.get().ambient!==100)throw Error('audio preferences');
mobilePreferences.set({effects:-1,ambient:101});
if(mobilePreferences.get().effects!==0||mobilePreferences.get().ambient!==100)throw Error('invalid volume');
mobileAudio.quiet();mobileAudio.tick(1000);mobileAudio.cue('hit');
if(mobileAudio.stats().voices!==0)throw Error('audio must not initialize before gesture');
let stock={},nearFire=false;
function count(id){return stock[id]||0;}
function can(req){return Object.entries(req).every(([id,n])=>count(id)>=n);}
function canCook(){return nearFire;}
if(RECIPES.some(r=>mobileCraft.group(r.id)==='other'))throw Error('uncategorized recipe');
if(mobileCraft.select('all','',false).length!==RECIPES.length)throw Error('recipe loss');
if(mobileCraft.select('food','pao',false).map(r=>r.id).join(',')!=='bread')throw Error('accent insensitive search');
stock={wheat:2};
const bread=RECIPES.find(r=>r.id==='bread');
if(!mobileCraft.reason(bread))throw Error('fire requirement');
nearFire=true;
if(mobileCraft.reason(bread)||mobileCraft.select('food','',true).length!==1)throw Error('ready filter');
stock={sword:1,wood:10,stone:10,fiber:10};
if(!mobileCraft.reason(RECIPES.find(r=>r.id==='sword')))throw Error('unique equipment rule');
if(mobileInventory.select('all','',false).length!==Object.keys(ITEMS).length)throw Error('inventory catalogue lost');
if(mobileInventory.group('houseRoof')!=='build'||mobileInventory.group('sword')!=='combat')throw Error('inventory categories');
if(mobileInventory.select('food','pao',false).join(',')!=='bread')throw Error('inventory search');
if(mobileInventory.getSlots().join(',')!=='wood,stone,berry,water,axe,bow')throw Error('default slots');
if(!mobileInventory.assign(0,'bow')||mobileInventory.getSlots().join(',')!=='bow,stone,berry,water,axe,wood')throw Error('slot swap');
if(mobileInventory.assign(0,'gold')||mobileInventory.assign(7,'wood')||mobileInventory.assign(0,'unknown'))throw Error('slot validation');
if(!mobileInventory.assign(1,'sword')||mobileInventory.getSlots()[1]!=='sword')throw Error('slot assignment');
if(!mobileInventory.reset()||mobileInventory.getSlots()[0]!=='wood')throw Error('slot reset');
if(stock.sword!==1||stock.wood!==10)throw Error('preferences changed stock');
if(Object.keys(ITEMS).some(id=>!mobileItemIcons.has(id)))throw Error('missing item icon');
if(new Set(Object.keys(ITEMS).map(id=>mobileItemIcons.icon(id))).size!==Object.keys(ITEMS).length)throw Error('duplicate icon');
if(mobileItemIcons.icon('__proto__')!=='')throw Error('unknown icon');
const byQty=mobileInventory.sorted('all','',true,'quantity');
if(byQty.some((id,i)=>i>0&&count(id)>count(byQty[i-1])))throw Error('quantity sort');
if(mobileInventory.sorted('all','pao',false,'name').join(',')!=='bread')throw Error('sorted search');
const environmentFX={burst(){throw Error('mock cosmetic failure');}};
mobileSafeBurst('build',0,0,0);if(mobileFXErrors!==1)throw Error('cosmetic isolation');
window.scopePassed=true;
}catch(e){throw e}})();`;
vm.runInNewContext(prefix+stub,sandbox,{timeout:3000});
assert.equal(sandbox.scopePassed,true);
assert.equal(listeners.get('pointerdown')?.length,1,'audio gesture listener registered');
console.log('PASS: mobile lexical scope, HUD, minimap, preferences, layout and audio gesture registration (mocked DOM)');
