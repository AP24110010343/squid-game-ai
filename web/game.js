'use strict';
const $=id=>document.getElementById(id);
const cam=$('cam'),canvas=document.createElement('canvas');
canvas.width=80;canvas.height=60;
const ctx=canvas.getContext('2d',{willReadFrequently:true});
let camera=false,active=false,pending=false,session=0,stream,previous,motionUntil,lastSample,
    distance,lives,begin,last,change,phase,switched,penalty,held=false,pressed=false,frame;
function mode(useCam){
 camera=useCam;
 $('camera').setAttribute('aria-pressed',String(camera));
 $('manual').setAttribute('aria-pressed',String(!camera));
 $('hint').textContent=camera?'Keep the camera steady. Wave both arms to move, then hold still. Any motion in view counts.':'Hold Space or the move button to run. Release to stop.';
 $('note').textContent=camera?'Camera access starts with the round and stops when it ends. Frames stay on this device.':'No camera needed. Try a round using just your keyboard or touchscreen.';
}
mode(false);
$('camera').onclick=()=>mode(true);
$('manual').onclick=()=>mode(false);
function signal(text,color='#ceff45'){
 $('signal').textContent=text;$('signal').style.color=color;
}
function controls(busy){
 $('camera').disabled=$('manual').disabled=$('start').hidden=busy;
 $('stop').hidden=!busy;$('pad').hidden=!active||camera;
}
function finish(title,note){
 session++;cancelAnimationFrame(frame);active=pending=held=pressed=false;
 if(stream)stream.getTracks().forEach(t=>t.stop());
 stream=null;cam.srcObject=null;cam.hidden=true;previous=null;
 controls(false);signal(title);$('start').textContent='Play again →';$('note').textContent=note;
}
function display(time){
 $('clock').textContent=time.toFixed(1)+' s';$('strikes').textContent=lives+(lives===1?' life':' lives');
 $('score').textContent=Math.floor(distance)+' / 100 m';$('bar').value=distance;
}
function moving(now){
 if(!camera)return held||pressed;
 if(now-lastSample>=65){
 lastSample=now;ctx.drawImage(cam,0,0,80,60);
 const pixels=ctx.getImageData(0,0,80,60).data;
 let count=0;
 if(previous)for(let i=1;i<pixels.length;i+=4)if(Math.abs(pixels[i]-previous[i])>32)count++;
 previous=pixels;
 if(count>145)motionUntil=now+145;
 }
 return now<motionUntil;
}
function tick(now){
 if(!active)return;
 if(camera&&(!stream?.getVideoTracks()[0]?.enabled||stream.getVideoTracks()[0].readyState==='ended'))return finish('STOPPED','Camera disconnected. Try again or use Key / Touch.');
 const dt=Math.min(.1,(now-last)/1000),left=Math.max(0,30-(now-begin)/1000);
 last=now;
 const move=moving(now);
 if(now<begin){signal(String(Math.ceil((begin-now)/1000)));frame=requestAnimationFrame(tick);return}
 if(left<=0){display(0);return finish('TIME UP',Math.floor(distance)+' m reached. Try to move as soon as GO appears.')}
 if(now>=change){
 phase=phase==='go'?'freeze':'go';switched=now;penalty=false;
 change=now+(phase==='go'?2300+Math.random()*1600:1350+Math.random()*1050);
 signal(phase==='go'?'GO':'FREEZE',phase==='go'?'#ceff45':'#ff7864');
 }
 if(move&&phase==='go')distance=Math.min(100,distance+dt*9);
 if(move&&phase==='freeze'&&now-switched>550&&!penalty){
 lives--;penalty=true;signal('−1 LIFE','#ff7864');
 }
 display(left);
 if(!lives)return finish('OUT',Math.floor(distance)+' m reached. Stop within half a second of FREEZE.');
 if(distance>=100)return finish('FINISH!',(30-left).toFixed(1)+' seconds · '+lives+' lives remaining. Can you beat your time?');
 frame=requestAnimationFrame(tick);
}
async function start(){
 if(active||pending)return;
 const id=++session;pending=true;controls(true);distance=0;lives=3;display(30);
 if(camera){
 signal('CAMERA');$('note').textContent='Allow camera access when prompted. No microphone is used.';
 try{
 const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
 if(session!==id){input.getTracks().forEach(t=>t.stop());return}
 stream=input;cam.srcObject=input;cam.hidden=false;await cam.play();
 if(id!==session)return;
 }catch(e){if(id===session)finish('NO CAMERA','Camera unavailable. Check permissions or select Key / Touch.');return}
 }
 pending=false;active=true;controls(true);
 $('note').textContent=camera?'Camera on · Motion is measured locally. End the round to switch it off.':'Hold to run. Release to freeze. You have 0.55 seconds to stop.';
 begin=performance.now()+3000;change=begin;last=begin-3000;phase='ready';motionUntil=lastSample=0;
 frame=requestAnimationFrame(tick);
}
$('start').onclick=start;
function stop(){if(active||pending)finish('STOPPED','Round ended. Choose a mode to restart.')}
$('stop').onclick=stop;
$('pad').onpointerdown=e=>{e.preventDefault();$('pad').setPointerCapture(e.pointerId);pressed=true};
for(const name of ['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(name,()=>pressed=false);
window.addEventListener('keydown',e=>{
 if(e.code==='Escape')stop();
 if(e.code==='Space'&&active&&!camera){e.preventDefault();held=true}
});
window.addEventListener('keyup',e=>{if(e.code==='Space')held=false});
window.addEventListener('blur',()=>held=pressed=false);
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
