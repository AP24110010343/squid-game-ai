'use strict';
const $=id=>document.getElementById(id);
const cam=$('cam'),canvas=$('overlay'),ctx=canvas.getContext('2d');
const colors=['#64ffbc','#ffd265','#60d9ff','#ff94eb','#e4ff5c','#c2a8ff'];
const bones=[[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[13,15],[12,14],[14,16]];
const fmt=n=>String(n).padStart(3,'0');
let epoch=0,phase='home',solo=false,stream,detector,modelPromise,modelBusy=false;
let players=[],going=false,held=false,pressed=false,startAt,last,flipAt,flippedAt,frame;
let lastInfer=0,rate=0,lastDraw=0,nextNumber=1;
function script(src,ready){
 if(ready())return Promise.resolve();
 return new Promise((resolve,reject)=>{
 const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';
 s.onload=()=>ready()?resolve():reject(Error('Library missing'));s.onerror=()=>reject(Error('Library unavailable'));
 document.head.append(s);
 });
}
async function loadModel(){
 await script('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',()=>window.tf);
 await script('https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js',()=>window.poseDetection);
 await tf.ready();
 const options={modelType:poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,multiPoseMaxDimension:256,
 enableTracking:true,enableSmoothing:true,minPoseScore:.25,trackerType:poseDetection.TrackerType.BoundingBox};
 return poseDetection.createDetector(poseDetection.SupportedModels.MoveNet,options);
}
function show(text,color='#fff',edge=false){
 $('signal').hidden=!text;$('signal').className=edge?'edge':'';
 $('signal').textContent=text;$('signal').style.color=color;
}
function stopCamera(){
 if(stream)stream.getTracks().forEach(track=>track.stop());
 stream=null;cam.srcObject=null;cam.hidden=true;ctx.clearRect(0,0,canvas.width,canvas.height);
}
function closeSession(){
 epoch++;cancelAnimationFrame(frame);stopCamera();held=pressed=false;
}
function exit(){
 closeSession();phase='home';$('arena').hidden=true;$('home').hidden=false;window.scrollTo(0,0);
}
function controls(){
 const lobby=phase==='lobby',ended=phase==='ended',failed=phase==='error';
 $('begin').hidden=!(lobby||ended||failed);
 $('begin').textContent=ended?'Play again':failed?'Retry camera':'Start round';
 $('begin').disabled=lobby&&!players.length;
 $('pad').hidden=!solo||!['count','play'].includes(phase);
 $('fallback').hidden=solo||!['lobby','loading','error'].includes(phase);
 $('reset').hidden=!['count','play'].includes(phase);
}
function fail(text){
 closeSession();phase='error';show('PAUSED');$('hint').textContent=text;$('live').textContent='Offline';$('fps').textContent='';players=[];render();controls();
}
async function openArena(practice){
 closeSession();const id=epoch;solo=practice;players=[];nextNumber=1;rate=lastInfer=lastDraw=0;
 $('home').hidden=true;$('arena').hidden=false;$('outcome').hidden=true;$('clock').textContent='00:30';
 $('mode').textContent=solo?'SOLO PRACTICE':'MULTIPLAYER ARENA';$('fps').textContent='';
 $('privacy').textContent=solo?'Keyboard or touch · No camera required.':'MoveNet MultiPose Lightning · Camera frames are processed on this device. No audio or video is recorded. Leave the arena to stop the camera.';
 window.scrollTo(0,0);phase='loading';controls();render();
 if(solo){
 players=[newPlayer(0,performance.now())];phase='lobby';$('live').textContent='PRACTICE';
 show('READY');$('hint').textContent='Hold Space or the move button on green. Release on red.';render();controls();return;
 }
 show('LOADING');$('live').textContent='MOVENET';$('hint').textContent='Loading the pose model. Camera permission comes next.';
 try{
 if(!modelPromise)modelPromise=loadModel().catch(e=>{modelPromise=null;throw e});
 detector=await modelPromise;
 }catch(e){if(id===epoch)fail('MoveNet could not load. Check your connection and retry, or practice without a camera.');return}
 if(id!==epoch)return;
 show('CAMERA');$('hint').textContent='Allow camera access. Step back until your shoulders and hips are visible.';
 try{
 const incoming=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:600}}});
 if(id!==epoch){incoming.getTracks().forEach(t=>t.stop());return}
 stream=incoming;cam.srcObject=incoming;cam.hidden=false;await cam.play();
 if(id!==epoch)return;
 canvas.width=cam.videoWidth;canvas.height=cam.videoHeight;
 stream.getVideoTracks()[0].onended=()=>{if(id===epoch)fail('Camera disconnected. Reconnect and retry.')};
 }catch(e){if(id===epoch)fail('No camera feed. Allow webcam access or select Practice instead.');return}
 phase='lobby';show('');$('live').textContent='● LIVE';$('hint').textContent='Scanning for players…';controls();frame=requestAnimationFrame(tick);
}
function newPlayer(id,now){
 return {id,n:nextNumber++,seen:now,d:0,out:false,anchor:null,red:null,motion:0,strikes:0};
}
function describe(pose){
 const k=pose.keypoints,visible=k.filter(p=>p.score>.28);
 if(visible.length<5||![5,6,11,12].every(i=>k[i].score>.23))return null;
 const x=visible.map(p=>p.x),y=visible.map(p=>p.y);
 const cx=(k[5].x+k[6].x+k[11].x+k[12].x)/4,cy=(k[5].y+k[6].y+k[11].y+k[12].y)/4;
 const scale=Math.max(20,Math.hypot(k[5].x-k[11].x,k[5].y-k[11].y),Math.hypot(k[6].x-k[12].x,k[6].y-k[12].y));
 return {id:pose.id,k,cx,cy,scale,left:Math.min(...x),right:Math.max(...x),top:Math.min(...y),bottom:Math.max(...y)};
}
function shifted(a,b){
 const moves=[];
 for(let i=5;i<17;i++){
 const u=a.k[i],v=b.k[i];
 if(u.score>.32&&v.score>.32)moves.push(Math.hypot(u.x-v.x,u.y-v.y)/Math.max(a.scale,b.scale));
 }
 moves.sort((x,y)=>y-x);
 return moves.length>=4&&(moves[1]>.115||moves[0]>.25);
}
function update(p,pose,now){
 if(now-p.seen>420){p.anchor=p.red=null;p.strikes=0;p.motion=0}
 p.id=pose.id;p.seen=now;p.pose=pose;
 if(phase!=='play'||p.out)return;
 if(going){
 if(!p.anchor||now-p.anchorAt>=140){
 if(p.anchor&&shifted(p.anchor,pose))p.motion=now+280;
 p.anchor=pose;p.anchorAt=now;
 }
 }else if(now-flippedAt<550||!p.red){p.red=pose;p.strikes=0}
 else{
 p.strikes=shifted(p.red,pose)?p.strikes+1:0;
 if(p.strikes>=2)p.out=true;
 }
}
function accept(poses,now){
 const boxes=poses.map(describe).filter(Boolean).slice(0,6),used=new Set();
 if(phase==='lobby')players=players.filter(p=>now-p.seen<760);
 for(const box of boxes){
 let p=players.find(q=>!used.has(q)&&q.id===box.id&&box.id!=null);
 if(!p){
 let best=.85;
 for(const q of players){
 if(used.has(q)||boxes.some(b=>b.id!=null&&b.id===q.id))continue;
 const dist=Math.hypot(q.pose.cx-box.cx,q.pose.cy-box.cy)/q.pose.scale;
 if(dist<best){p=q;best=dist}
 }
 }
 if(!p&&phase==='lobby'&&players.length<6){p=newPlayer(box.id,now);players.push(p)}
 if(p){used.add(p);update(p,box,now)}
 }
 if(phase==='lobby'){
 $('hint').textContent=players.length?'Check each player has one number. Start when everyone is visible.':'Step back so both shoulders and hips are visible. Stand apart in good light.';
 controls();$('begin').disabled=!used.size;
 }
 draw(now);
}
async function infer(id){
 modelBusy=true;
 try{
 const t=performance.now(),poses=await detector.estimatePoses(cam,{},t);
 if(id!==epoch)return;
 const now=performance.now();
 if(lastInfer){const fps=1000/Math.max(1,now-lastInfer);rate=rate?.83*rate+.17*fps:fps;$('fps').textContent=Math.round(rate)+' POSES/S'}
 lastInfer=now;
 if(phase!=='play'||t>=flippedAt)accept(poses,now);
 }catch(e){if(id===epoch)fail('Pose detection stopped. Retry or choose solo practice.')}
 finally{modelBusy=false}
}
function draw(now){
 const w=canvas.width,h=canvas.height,s=Math.max(1,w/750);ctx.clearRect(0,0,w,h);
 for(const p of players){
 if(now-p.seen>350||!p.pose)continue;
 const b=p.pose,k=b.k,c=p.out?'#ff4276':colors[(p.n-1)%6];
 const x=Math.max(1,w-b.right-15*s),y=Math.max(24*s,b.top-25*s),width=Math.min(w-x,b.right-b.left+30*s);
 ctx.lineWidth=2*s;ctx.strokeStyle=c;ctx.fillStyle=c;
 ctx.strokeRect(x,y,width,Math.min(h,b.bottom+16*s)-y);
 ctx.fillRect(x,y-23*s,82*s,23*s);ctx.font='bold '+14*s+'px monospace';ctx.fillStyle='#001919';
 ctx.fillText((p.out?'OUT ':'P ')+fmt(p.n),x+7*s,y-6*s);
 ctx.fillStyle=c;
 for(const [a,d] of bones){
 if(k[a].score<.32||k[d].score<.32)continue;
 ctx.beginPath();ctx.moveTo(w-k[a].x,k[a].y);ctx.lineTo(w-k[d].x,k[d].y);ctx.stroke();
 }
 for(const point of k.slice(5))if(point.score>.32){ctx.beginPath();ctx.arc(w-point.x,point.y,3.5*s,0,Math.PI*2);ctx.fill()}
 }
}
function render(now=performance.now()){
 $('count').textContent=players.length+' / '+(solo?1:6);
 $('roster').innerHTML=players.map(p=>{
 const color=p.out?'#ff4276':colors[(p.n-1)%6];
 const label=p.out?'OUT':!solo&&now-p.seen>420&&phase!=='ended'?'LOST':Math.floor(p.d)+' m';
 return '<div class="player"><div class="line"><b style="color:'+color+'">P '+fmt(p.n)+'</b><span>'+label+'</span></div><div class="track"><div style="background:'+color+';width:'+p.d+'%"></div></div></div>';
 }).join('')||'Waiting for players';
}
function start(){
 if(['ended','error'].includes(phase))return openArena(solo);
 if(phase!=='lobby')return;
 const now=performance.now();
 if(!solo)players=players.filter(p=>now-p.seen<420);
 if(!players.length){controls();return}
 phase='count';startAt=now+3000;last=now;flipAt=startAt;going=false;
 $('hint').textContent=solo?'Hold Space or the button when you see GO.':'March or wave on green. Freeze on red. Stay visible.';
 controls();if(solo)frame=requestAnimationFrame(tick);
}
function finish(title,detail){
 closeSession();phase='ended';show(title,title==='FINISH'?'#5de7be':'#ff6690');$('outcome').textContent=detail;$('outcome').hidden=false;
 $('live').textContent='ROUND OVER';$('fps').textContent='';$('hint').textContent='Play again to restart or leave to return to the lobby.';controls();render();
}
function tick(now){
 if(!['count','play','lobby'].includes(phase))return;
 if(!solo&&!modelBusy&&cam.readyState>=2&&now-lastInfer>=30)infer(epoch);
 if(phase==='count'){
 if(now<startAt)show(String(Math.ceil((startAt-now)/1000)));
 else phase='play';
 }
 if(phase==='play'){
 const remaining=Math.max(0,30-(now-startAt)/1000);
 $('clock').textContent='00:'+String(Math.ceil(remaining)).padStart(2,'0');
 if(!remaining)return finish('TIME UP','No one reached 100 m');
 if(now>=flipAt){
 going=!going;flippedAt=now;flipAt=now+(going?2500+Math.random()*1300:1350+Math.random()*1000);
 show(going?'GO':'FREEZE',going?'#5de7be':'#ff4276',!solo);
 for(const p of players){p.red=p.anchor=null;p.strikes=p.motion=0}
 }
 for(const p of players){
 if(p.out)continue;
 const moving=solo?held||pressed:now<p.motion&&now-p.seen<420;
 if(solo&&!going&&now-flippedAt>550&&moving)p.out=true;
 if(going&&moving)p.d=Math.min(100,p.d+Math.max(0,Math.min(100,now-last))*.009);
 if(p.d>=100)return finish('FINISH','Player '+fmt(p.n)+' wins · '+(30-remaining).toFixed(1)+' s');
 }
 if(players.every(p=>p.out))return finish('OUT','Movement detected on red');
 }
 last=now;if(now-lastDraw>90){render(now);lastDraw=now}
 frame=requestAnimationFrame(tick);
}
$('rules').onclick=()=>$('guide').showModal();
$('enter').onclick=()=>openArena(false);$('solo').onclick=$('fallback').onclick=()=>openArena(true);
$('exit').onclick=exit;$('reset').onclick=()=>openArena(solo);$('begin').onclick=start;
$('pad').onpointerdown=e=>{e.preventDefault();$('pad').setPointerCapture(e.pointerId);pressed=true};
for(const evt of ['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(evt,()=>pressed=false);
window.addEventListener('keydown',e=>{
 if($('guide').open)return;
 if(e.code==='Escape'&&phase!=='home')exit();
 if(e.code==='Space'&&solo&&['count','play'].includes(phase)){e.preventDefault();held=true}
});
window.addEventListener('keyup',e=>{if(e.code==='Space')held=false});
window.addEventListener('blur',()=>held=pressed=false);
window.addEventListener('pagehide',exit);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase!=='home')exit()});

// Keep natural letter proportions at any viewport width, including when fonts load late.
const title=document.querySelector('h1');
function sizeTitle(){
 if(!title.clientWidth)return;
 const line=$('measure');
 const width=line.getBoundingClientRect().width;
 if(!width)return;
 const size=parseFloat(getComputedStyle(title).fontSize);
 title.style.fontSize=Math.min(142,Math.floor(size*title.clientWidth/width*.98))+'px';
}
new ResizeObserver(sizeTitle).observe(title.parentElement);
document.fonts.ready.then(sizeTitle);
sizeTitle();
