const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
const p=await b.newPage();
p.on('pageerror',e=>console.log(e.message));
p.on('requestfailed',r=>console.log(r.url().split('?')[0],r.failure()));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
await p.goto('http://localhost:8000');
for(const src of ['@tensorflow/tfjs@4.22.0/dist/tf.min.js','@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js'])await p.addScriptTag({url:'https://cdn.jsdelivr.net/npm/'+src});
console.log(await p.evaluate(async()=>{
await tf.ready();
const d=await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet,{modelType:poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,enableTracking:true,enableSmoothing:true});
const t=document.createElement('canvas'); t.width=640;t.height=480;
const result=await d.estimatePoses(t,{},performance.now());
return [tf.getBackend(),result.length];
}));
}finally{await b.close()}
})()