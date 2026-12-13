// M03.07: no save payload, identifiers or telemetry in diagnostic export.
function mobileDiagnosticReport(){
 let native=null;try{if(window.OutlandAndroid)native=JSON.parse(OutlandAndroid.diagnosticInfo());}catch{}
 const m=meter.stats,ft=frameGovernor.stats();
 return {version:'0.21.0-alpha-mobile.12',engine:'G03.10',createdAt:new Date().toISOString(),
  quality,scale:resolutionScale,target:mobileTarget(),fps:m.fps,frameTime:ft,
  resolution:[width,heightPx],drawCalls:m.drawCalls,triangles:m.triangles,bufferBytes:m.bufferBytes,
  heapBytes:performance.memory?.usedJSHeapSize??null,activeChunks:[...chunks.values()].filter(c=>c.loaded).length,
  streaming:{...streamStats},particles:{...environmentFX.stats(),cosmeticErrors:mobileFXErrors},audio:mobileAudio.stats(),native};
}
function mobileExportDiagnostics(){
 try{if(window.OutlandAndroid){OutlandAndroid.exportJson('outland-diagnostics.json',JSON.stringify(mobileDiagnosticReport(),null,2));return;}}catch{}
 alert('Exportação de diagnóstico indisponível.');
}
let mobileLoadingDismissed=false;
function mobileReady(){if(mobileLoadingDismissed)return;const el=document.getElementById('mobile-loading');if(el){el.hidden=true;mobileLoadingDismissed=true;}}
