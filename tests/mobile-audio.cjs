// Exercise the real audio module against a minimal Web Audio mock.
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync(process.argv[2],'utf8');
const body=`
 let mode='play',h=2,bridge=false,wet=false,crypt=false,raised=false,listener;
 const document={hidden:false,addEventListener:(type,fn)=>{if(type==='pointerdown')listener=fn;}};
 const mobilePreferences={get:()=>({effects:65,ambient:35})};
 const height=()=>h,ground=()=>h+(raised?.5:0),bridgeAt=()=>bridge,riverWet=()=>wet,cryptInside=()=>crypt;
 const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 const node=()=>({gain:param(),frequency:param(),pan:param(),connect(n){return n;},disconnect(){},start(){},stop(){}});
 class AC{constructor(){this.state='running';this.currentTime=1;this.sampleRate=8000;this.destination=node();}createGain(){return node();}createBuffer(){return {getChannelData:()=>new Float32Array(16000)};}createBufferSource(){return node();}createBiquadFilter(){return node();}createOscillator(){return node();}createStereoPanner(){return node();}suspend(){this.state='suspended';return Promise.resolve();}resume(){this.state='running';return Promise.resolve();}}
 const window={AudioContext:AC};
`;
const result=new Function('assert',body+source+`
 let checks=0;function check(a,b){assert.equal(a,b);checks++;}
 check(mobileAudio.stats().state,'locked');mobileAudio.cue('hit');check(mobileAudio.stats().events,0);
 check(mobileAudio.surface(50,0),'grass');h=21;check(mobileAudio.surface(50,0),'snow');h=15;check(mobileAudio.surface(50,0),'gravel');h=.4;check(mobileAudio.surface(50,0),'dirt');
 wet=true;check(mobileAudio.surface(50,0),'wet');bridge=true;check(mobileAudio.surface(50,0),'plank');bridge=wet=false;crypt=true;check(mobileAudio.surface(50,0),'gravel');crypt=false;h=2;raised=true;check(mobileAudio.surface(50,0),'step');
 listener({});check(mobileAudio.stats().layers,6);mode='inventory';mobileAudio.quiet(false);check(mobileAudio.stats().state,'running');
 mobileAudio.cue('craft');check(mobileAudio.stats().events,1);mobileAudio.cue('hit');check(mobileAudio.stats().events,1);
 mode='play';for(let i=0;i<20;i++)mobileAudio.cue('land');check(mobileAudio.stats().voices,8);
 mobileAudio.quiet();check(mobileAudio.stats().state,'suspended');return checks;
`)(assert);
console.log('PASS: mobile audio mock checks: '+result);
