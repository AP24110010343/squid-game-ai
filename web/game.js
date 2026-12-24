'use strict';
const $=id=>document.getElementById(id);
const cam=$('cam'),canvas=$('overlay'),ctx=canvas.getContext('2d');
const colors=['#64ffbc','#ffd265','#60d9ff','#ff94eb','#e4ff5c','#c2a8ff'];
const bones=[[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[13,15],[12,14],[14,16]];
const fmt=n=>String(n).padStart(3,'0');
let epoch=0,phase='home',stream,detector,modelPromise,modelBusy=false;
let players=[],going=false,startAt,last,flipAt,flippedAt,frame;
let lastInfer=0,lastDraw=0,nextNumber=1;
function script(src,ready){
 if(ready())return Promise.resolve();
 return new Promise((resolve,reject)=>{
 const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';
 s.onload=()=>ready()?resolve():reject(Error('Library missing'));s.onerror=()=>reject(Error('Library unavailable'));
 document.head.append(s);
 });
}
async function library(path,ready){
 try {await script('https://cdn.jsdelivr.net/npm/'+path,ready)}
 catch {await script('https://unpkg.com/'+path,ready)}
}
async function loadModel(){
 await library('@tensorflow/tfjs@4.22.0/dist/tf.min.js',()=>window.tf);
 await library('@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js',()=>window.poseDetection);
 await tf.ready();
 const options={modelType:poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,multiPoseMaxDimension:256,
 enableTracking:true,enableSmoothing:true,minPoseScore:.25,trackerType:poseDetection.TrackerType.BoundingBox};
 const create=()=>poseDetection.createDetector(poseDetection.SupportedModels.MoveNet,options);
 try{return await create()}
 catch(error){
   console.warn('MoveNet initialization failed. Retrying…');
   await new Promise(resolve=>setTimeout(resolve,1200));
   return create();
 }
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
 epoch++;cancelAnimationFrame(frame);stopCamera();
}
function exit(){
 closeSession();players=[];phase='home';$('homeTime').append($('timing'));$('timing').hidden=false;$('arena').hidden=true;$('home').hidden=false;window.scrollTo(0,0);
}
const roundOptions={
 30:{seconds:30,goal:100,pace:1},
 60:{seconds:60,goal:200,pace:1.10},
 90:{seconds:90,goal:300,pace:1.18},
 120:{seconds:120,goal:400,pace:1.25}
};
let round=roundOptions[30];
function clock(seconds){
 const t=Math.ceil(seconds);
 $('clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
 $('clock').classList.toggle('urgent',t<=5);
 $('timeline').style.transform='scaleX('+seconds/round.seconds+')';
}
function setTime(seconds){
 if(!roundOptions[seconds]||!['home','loading','lobby','error','ended'].includes(phase))return;
 round=roundOptions[seconds];
 for(const b of $('durations').children)b.setAttribute('aria-pressed',String(Number(b.dataset.time)===seconds));
 $('distance').textContent=round.goal+' m';
 clock(seconds);
}
for(const b of $('durations').children)b.onclick=()=>setTime(Number(b.dataset.time));
function signalDuration(green,remaining){
 const pace=.80+(round.pace-.80)*remaining/round.seconds;
 return pace*(green?2500+Math.random()*1300:1350+Math.random()*1000);
}
const playerLabel=n=>n+(n===1?' player':' players');
function refreshLobby(now){
 if(phase!=='lobby')return;
 const current=players.filter(p=>now-p.seen<550);
 if(current.length!==players.length){
   players=current;
   draw(now);
   render(now);
 }
}
function controls(){
 $('timing').hidden=['count','play','ended'].includes(phase);
 const lobby=phase==='lobby',ended=phase==='ended',failed=phase==='error';
 $('begin').hidden=!(lobby||ended||failed);
 const text=ended?'Play again':failed?'Retry':players.length?'Continue with '+playerLabel(players.length):'Waiting for players';
 if($('begin').textContent!==text)$('begin').textContent=text;
 $('begin').disabled=lobby&&!players.length;
 $('reset').hidden=!['count','play'].includes(phase);
}
function fail(text){
 closeSession();phase='error';show('PAUSED');$('hint').textContent=text;$('live').textContent='Offline';players=[];render();controls();
}
async function openArena(){
 closeSession();const id=epoch;players=[];nextNumber=1;lastInfer=lastDraw=0;
 $('home').hidden=true;$('arena').hidden=false;$('outcome').hidden=true;$('arenaTime').append($('timing'));clock(round.seconds);
 $('mode').textContent='RED LIGHT / GREEN LIGHT';
 $('privacy').textContent='Your camera feed stays on this device. Nothing is recorded.';
 window.scrollTo(0,0);phase='loading';$('scene').className='scene';controls();render();

 show('LOADING');$('signal').classList.add('loading');$('live').textContent='ARENA';$('hint').textContent='Connecting to the camera…';
 try{
 if(!modelPromise)modelPromise=loadModel().catch(e=>{modelPromise=null;throw e});
 detector=await modelPromise;
 }catch(e){if(id===epoch)fail('Couldn’t load tracking. Check your connection and retry.');return}
 if(id!==epoch)return;
 show('CAMERA ACCESS');$('signal').classList.add('loading');$('hint').textContent='Allow camera access. Step back until your shoulders and hips are visible.';
 try{
 const incoming=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:600}}});
 if(id!==epoch){incoming.getTracks().forEach(t=>t.stop());return}
 stream=incoming;cam.srcObject=incoming;cam.hidden=false;await cam.play();
 if(id!==epoch)return;
 canvas.width=cam.videoWidth;canvas.height=cam.videoHeight;
 stream.getVideoTracks()[0].onended=()=>{if(id===epoch)fail('Camera disconnected. Reconnect and retry.')};
 }catch(e){if(id===epoch)fail('Allow camera access in your browser, then retry.');return}
 phase='lobby';render();show('');$('live').textContent='● LIVE';$('hint').textContent='Scanning for players…';controls();frame=requestAnimationFrame(tick);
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
function fire(p,now){
 const {k,scale}=p.pose;
 const face=k.slice(0,5).filter(pt=>pt.score>.35);
 const mean=axis=>face.reduce((sum,pt)=>sum+pt[axis],0)/face.length;
 const hx=face.length?mean('x'):(k[5].x+k[6].x)/2;
 const hy=face.length?mean('y'):(k[5].y+k[6].y)/2-.36*scale;
 const x=Math.max(0,Math.min(canvas.width,canvas.width-hx));
 const y=Math.max(0,Math.min(canvas.height,hy));
 p.hit={x,y,t:now,sx:x>canvas.width/2?0:canvas.width};
}
function laser(hit,now){
 const {x,y,sx,t}=hit,age=now-t,s=Math.max(.65,canvas.width/900);
 if(age<0||age>=720)return;
 ctx.save();ctx.translate(x,y);ctx.lineCap='round';
 if(!reduceMotion.matches){
 const travel=Math.min(1,age/85);
 ctx.globalAlpha=Math.min(1,Math.max(0,(360-age)/150));
 ctx.shadowColor='#ff0054';ctx.shadowBlur=18*s;
 for(const [weight,c] of [[18,'#ff00445c'],[7,'#ff004f'],[2.4,'#fff7e6']]){
 ctx.strokeStyle=c;ctx.lineWidth=weight*s;
 ctx.beginPath();ctx.moveTo(sx-x,-y);ctx.lineTo((sx-x)*(1-travel),-y*(1-travel));ctx.stroke();
 }
 ctx.shadowBlur=0;
 if(age>=85){
 const f=(age-85)/635;
 ctx.globalAlpha=(1-f)**1.5;
 const r=(32+75*f)*s;
 const glow=ctx.createRadialGradient(0,0,0,0,0,r);
 glow.addColorStop(0,'#fff');glow.addColorStop(.25,'#ff1046');glow.addColorStop(1,'#ff004400');
 ctx.fillStyle=glow;ctx.fillRect(-r,-r,2*r,2*r);
 for(let i=0;i<36;i++){
 const a=i*2.4,l=(i*47%115+42)*s*(1-(1-f)**3);
 ctx.strokeStyle=['#ff3374','#fffad3','#ff9062'][i%3];ctx.lineWidth=(i%3+1)*s;
 ctx.beginPath();ctx.moveTo(Math.cos(a)*l,Math.sin(a)*l+f*f*80*s);
 ctx.lineTo(Math.cos(a)*(l+13*s),Math.sin(a)*(l+13*s)+f*f*80*s);ctx.stroke();
 }
 }
 }
 ctx.globalAlpha=Math.min(1,(720-age)/180);ctx.strokeStyle='#ff3864';ctx.lineWidth=3*s;
 ctx.beginPath();ctx.arc(0,0,25*s,0,Math.PI*2);ctx.stroke();
 for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(-10*s,d*10*s);ctx.lineTo(10*s,-10*d*s);ctx.stroke()}
 ctx.restore();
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
 if(p.strikes>=2){
   p.out=true;fire(p,now);
   
   $('hint').textContent='Player '+fmt(p.n)+' eliminated';
 }
 }
}
function accept(poses,now){
 const boxes=poses.map(describe).filter(Boolean).slice(0,6),used=new Set();
 if(phase==='lobby')players=players.filter(p=>now-p.seen<550);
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
 if(phase==='lobby')render(now);
 draw(now);
}
async function infer(id){
 modelBusy=true;
 try{
 const t=performance.now(),poses=await detector.estimatePoses(cam,{},t);
 if(id!==epoch)return;
 const now=performance.now();
 lastInfer=now;
 if(phase!=='play'||t>=flippedAt)accept(poses,now);
 }catch(e){if(id===epoch)fail('Tracking stopped. Reconnect your camera.')}
 finally{modelBusy=false}
}
function draw(now){
 const w=canvas.width,h=canvas.height,s=Math.max(1,w/750);ctx.clearRect(0,0,w,h);
 for(const p of players){
 if(now-p.seen>(phase==='lobby'?550:350)||!p.pose)continue;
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
 for(const p of players)if(p.hit)laser(p.hit,now);
}
function render(now=performance.now()){
 const lobby=phase==='lobby';
 const title=lobby?playerLabel(players.length)+' detected':'Players';
 if($('listTitle').textContent!==title)$('listTitle').textContent=title;
 $('count').textContent=players.length+' / 6';
 if(lobby){
   const hint=players.length?'Check that everyone has a number.':'Step back until your shoulders and hips are in frame.';
   if($('hint').textContent!==hint)$('hint').textContent=hint;
   controls();
 }
 $('roster').innerHTML=players.map(p=>{
 const color=p.out?'#ff4276':colors[(p.n-1)%6];
 const label=lobby?'READY':p.out?'OUT':now-p.seen>420&&phase!=='ended'?'LOST':Math.floor(p.d)+' m';
 if(p.out)return '<div class="player eliminated"><div class="line"><b>P '+fmt(p.n)+'</b><span>OUT · '+Math.floor(p.d)+' m</span></div></div>';
 return '<div class="player"><div class="line"><b style="color:'+color+'">P '+fmt(p.n)+'</b><span>'+label+'</span></div><div class="track"><div style="background:'+color+';width:'+(100*p.d/round.goal)+'%"></div></div></div>';
 }).join('')||(lobby?'':'Waiting for players');
}
function start(){
 if(['ended','error'].includes(phase))return openArena();
 if(phase!=='lobby')return;
 const now=performance.now();
 const before=players.length;
 refreshLobby(now);
 if(before!==players.length)return;
 if(!players.length){controls();return}
 phase='count';$('live').textContent='● LIVE  /  '+round.goal+' M';render(now);startAt=now+3000;last=now;flipAt=startAt;going=false;
 $('hint').textContent='March or wave on green. Freeze on red. Stay visible.';
 controls();
}
function finish(title,detail){
 closeSession();phase='ended';
 const won=title==='FINISH';
 $('scene').className='scene result '+(won?'victory':title==='OUT'?'defeat':'timeout');
 show(won?'VICTORY':title==='OUT'?'ELIMINATED':title,won?'#5de7be':'#ff6690');$('outcome').textContent=detail;$('outcome').hidden=false;
 $('live').textContent='ROUND OVER';$('hint').textContent=round.goal+' m race · '+playerLabel(players.length);controls();render();
}
function tick(now){
 if(!['count','play','lobby'].includes(phase))return;
 refreshLobby(now);
 if(!modelBusy&&cam.readyState>=2&&now-lastInfer>=30)infer(epoch);
 if(phase==='count'){
 if(now<startAt)show(String(Math.ceil((startAt-now)/1000)));
 else phase='play';
 }
 if(phase==='play'){
 if(players.some(p=>p.hit)){
   for(const p of players)if(p.hit&&now-p.hit.t>=720)p.hit=null;
   draw(now);
   if(players.every(p=>p.out)&&players.some(p=>p.hit)){
     render(now);frame=requestAnimationFrame(tick);return;
   }
 }
 if(players.every(p=>p.out))return finish('OUT',players.length===1?Math.floor(players[0].d)+' m of '+round.goal+' m':'All players out');
 const remaining=Math.max(0,(startAt+round.seconds*1000-now)/1000);
 clock(remaining);
 if(!remaining)return finish('TIME UP','No one reached '+round.goal+' m');
 if(now>=flipAt){
 going=!going;flippedAt=now;flipAt=now+signalDuration(going,remaining);
 show(going?'GO':'FREEZE',going?'#5de7be':'#ff4276',true);
 for(const p of players){p.red=p.anchor=null;p.strikes=p.motion=0}
 }
 for(const p of players){
 if(p.out)continue;
 const moving=now<p.motion&&now-p.seen<420;
 if(going&&moving)p.d=Math.min(round.goal,p.d+Math.max(0,Math.min(100,now-last))*.009);
 if(p.d>=round.goal)return finish('FINISH','Player '+fmt(p.n)+' wins · '+(round.seconds-remaining).toFixed(1)+' s');
 }
 }
 last=now;if(phase!=='lobby'&&now-lastDraw>90){render(now);lastDraw=now}
 frame=requestAnimationFrame(tick);
}
$('rules').onclick=()=>$('guide').showModal();
$('enter').onclick=()=>openArena();
$('exit').onclick=exit;$('reset').onclick=()=>openArena();$('begin').onclick=start;
window.addEventListener('keydown',e=>{
 if($('guide').open)return;
 if(e.code==='Escape'&&phase!=='home')exit();
});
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


// A single, replayable entrance for the three marks and wordmark.
const brand=$('brand'),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let logoAnimations=[];
function stopLogo(){
 logoAnimations.forEach(animation=>animation.cancel());
 logoAnimations=[];
 brand.classList.remove('sweep');
}
function playLogo(){
 if(reduceMotion.matches||!brand.animate||logoAnimations.some(a=>a.playState==='running'))return;
 stopLogo();
 const marks=brand.querySelectorAll('svg > *');
 marks.forEach((mark,i)=>{
   const length=mark.getTotalLength();
   const origin=['translateX(-12px) rotate(-90deg)','translateY(-9px) rotate(-120deg)','translateX(11px) rotate(90deg)'][i];
   logoAnimations.push(mark.animate([
     {opacity:0,transform:origin+' scale(.55)',strokeDasharray:String(length),strokeDashoffset:length},
     {opacity:1,transform:'scale(1.12)',strokeDasharray:String(length),strokeDashoffset:0,offset:.74},
     {opacity:1,transform:'scale(1)',strokeDasharray:String(length),strokeDashoffset:0}
   ],{duration:380,delay:i*65,easing:'cubic-bezier(.16,.72,.24,1)',fill:'backwards'}));
 });
 logoAnimations.push(brand.querySelector('span').animate([
   {clipPath:'inset(0 100% 0 0)',transform:'translateX(-8px)'},
   {clipPath:'inset(0 0 0 0)',transform:'translateX(0)'}
 ],{duration:350,delay:190,fill:'backwards',easing:'cubic-bezier(.2,.85,.25,1)'}));
 void brand.offsetWidth;
 brand.classList.add('sweep');
}
brand.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')playLogo()});
brand.addEventListener('click',playLogo);
reduceMotion.addEventListener('change',stopLogo);
playLogo();
