// Regression: run against the actual adapted module, no GL context required.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({
 quality:'mobile',mode:'play',power:'balanced',player:{x:0,y:1,z:0,grounded:true},
 weatherIntensity:0,clock:12,mounted:false,TAU:Math.PI*2,
 rng:()=>()=>.5, height:()=>1, ground:()=>1,riverWet:()=>false,bridgeAt:()=>false,
 cryptInside:()=>false,chunks:new Map(),key:()=>'',CS:16,TORCHES:[],built:[],
 RIVER:{fall:1000},riverX:()=>1000,riverLevel:()=>1,
 dist:()=>0, mobilePreferences:{get:()=>({power:ctx.power}),power:()=>ctx.power},
 OutlandPerformance:{environmentFXPresets:{mobile:{limit:48,emitters:3,ambient:.55},potato:{limit:24,emitters:2,ambient:.35}}}
});
vm.runInContext(fs.readFileSync(process.argv[2],'utf8')+'\nthis.fx=environmentFX;',ctx);
const fx=ctx.fx;
fx.burst('gather',0,1,0,'wood');assert.equal(fx.stats().active,4);
for(let i=0;i<30;i++)fx.burst('build',0,1,0);
assert.ok(fx.stats().active<=42);
fx.reset();assert.equal(fx.stats().active,0);assert.equal(fx.stats().bursts,0);
ctx.power='economy';fx.burst('land',0,1,0);assert.equal(fx.stats().active,0);
ctx.power='balanced';ctx.quality='potato';fx.burst('build',0,1,0);assert.equal(fx.stats().active,0);
ctx.quality='mobile';fx.burst('gather',NaN,1,0,'wood');fx.burst('build',30,1,0);assert.equal(fx.stats().active,0);
ctx.mode='pause';fx.burst('build',0,1,0);assert.equal(fx.stats().active,0);
ctx.mode='play';ctx.weatherIntensity=.8;fx.update(.05,0);assert.ok(fx.stats().active>=1);
fx.reset();ctx.power='economy';fx.update(.05,0);assert.equal(fx.stats().active,0);
console.log('mobile environmental FX regression OK');
