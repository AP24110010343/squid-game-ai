const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
const p=await b.newPage();
p.on('pageerror',e=>console.log(e.message));
p.on('requestfailed',r=>console.log(r.url().split('?')[0],r.failure()));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
p.on('response',r=>{if(r.status()>=400)console.log('RESULT',r.status(),r.url().split('?')[0])});
await p.goto('http://localhost:8000');
if(await p.locator('#home .actions button').count()!==1)throw Error('Unexpected lobby controls');
await p.evaluate(async()=>{
 for(const name of ['sprint','out','win']){const img=new Image();img.src=name+'.webp';await img.decode();
 if(img.naturalWidth<800)throw Error('Artwork missing');}
 for(const seconds of [30,60,90,120]){
   phase='home';document.querySelector('[data-time="'+seconds+'"]').click();
   const goal=seconds*100/30;
   if($('durations').style.getPropertyValue('--selected')!==String(seconds/30-1))throw Error('Timer highlight');
   if(round.seconds!==seconds||round.goal!==goal||$('distance').textContent!==goal+' m')throw Error('Preset mismatch');
   const t=performance.now();players=[newPlayer(1,t)];
   phase='lobby';start();
   if(! $('timing').hidden||startAt-t<2999)throw Error('Timer not locked');
   setTime(seconds===30?60:30);
   tick(startAt);cancelAnimationFrame(frame);
   const digits=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
   if($('clock').textContent!==digits||!going)throw Error('Clock '+seconds);
   players[0].d=goal/2;render();
   if(document.querySelector('.track div').style.width!=='50%')throw Error('Progress scale');
   tick(startAt+seconds*1000);
   if($('clock').textContent!=='00:00'||$('signal').textContent!=='TIME UP')throw Error('Timeout '+seconds);
   exit();
 }
 setTime(30);
 for(const end of ['victory','defeat']){
   phase='lobby';players=[newPlayer(1,performance.now())];start();
   tick(startAt);cancelAnimationFrame(frame);
   if(end==='victory'){players[0].seen=startAt;players[0].d=99.99;players[0].motion=startAt+120}
   else {
   going=false;flippedAt=startAt-800;
   const pose=x=>describe({id:1,keypoints:Array.from({length:17},(_,i)=>({x:80+i%2*20+x,y:8*i,score:.99}))});
   players[0].seen=startAt;
   update(players[0],pose(0),startAt);update(players[0],pose(30),startAt+10);update(players[0],pose(30),startAt+20);
   if(!players[0].hit||players[0].hit.y!==16||players[0].hit.x!==canvas.width-118)throw Error('Head tracking failed');
   tick(startAt+180);cancelAnimationFrame(frame);
   if(phase!=='play'||!ctx.getImageData(0,0,90,90).data.some(x=>x))throw Error('No laser frame');
 }
   tick(startAt+(end==='defeat'?800:50));
   if(phase!=='ended'||!$('scene').classList.contains(end))throw Error('End screen '+end);
   exit();
 }

});
console.log('Round clocks, countdown, finish distances and artwork passed');
await p.emulateMedia({reducedMotion:'reduce'});
await p.click('#brand');
await p.waitForFunction(()=>!document.getElementById('brand').getAnimations({subtree:true}).length);
await p.emulateMedia({reducedMotion:'no-preference'});
await p.evaluate(()=>{
 const logo=document.getElementById('brand');
 logo.click();
 const strips=[...logo.querySelectorAll('.reel i')];
 const stops=strips.map(s=>s.getAnimations()[0].effect.getComputedTiming().endTime);
 if(stops.length!==3||!(stops[0]<stops[1]&&stops[1]<stops[2]))throw Error('Reel timing');
 if(strips.some(s=>!s.firstElementChild.isEqualNode(s.lastElementChild)))throw Error('Reel alignment');
});
console.log('Logo replay and reduced motion passed');
await p.click('#rules');
await p.click('#guide button');
await p.evaluate(()=>{
 phase='lobby';
 const now=performance.now();
 const pose=id=>({id,keypoints:Array.from({length:17},(_,i)=>({x:100*id+i%2*15,y:i*10,score:.95}))});
 for(const n of [0,1,2,3,6]){
   accept(Array.from({length:n},(_,i)=>pose(i+1)),now);
   const word=n===1?' player':' players';
   if($('listTitle').textContent!==n+word+' detected'||$('begin').disabled!==(n===0))throw Error('Count mismatch '+n);
   if(n&&$('begin').textContent!=='Continue with '+n+word)throw Error('Label mismatch '+n);
 }
 refreshLobby(now+600);
 if(!$('begin').disabled||players.length)throw Error('Departed players still counted');
 for(const n of [1,2,3]){
   phase='lobby';players=[];
   accept(Array.from({length:n},(_,i)=>pose(i+1)),performance.now());
   $('begin').click();
   accept([pose(1),pose(2),pose(3),pose(4)],performance.now());
   if(phase!=='count'||players.length!==n)throw Error('Roster changed '+n);
 }
 exit();
});
console.log("Count, button, departure and roster lock passed");
await p.evaluate(async()=>{
 const pic = new Image();
 pic.src='/people.jpg';
 await pic.decode();
 const frame=document.createElement('canvas');
 frame.width=720;frame.height=800;
 const context=frame.getContext('2d');
 setInterval(()=>context.drawImage(pic,0,0,810,900,0,0,720,800),70);
 navigator.mediaDevices.getUserMedia=async()=>frame.captureStream(12);
});
await p.click('#enter');
try{
 await p.waitForFunction(()=>document.querySelectorAll('.player').length>=2||document.querySelector('#live').textContent==='Offline',null,{timeout:60000});
 if(await p.locator('.player').count()<2)throw Error('Camera test failed');
 console.log('Players detected',await p.locator('#count').innerText());
 await p.click('#arenaTime [data-time="90"]');
 if(await p.locator('#clock').textContent()!=='01:30')throw Error('Duration selection in lobby');
 await p.click('#begin');
 await p.waitForFunction(()=>document.querySelector('#signal').textContent==='GO');
 await p.click('#exit');
 if(!await p.evaluate(()=>document.querySelector('#cam').srcObject===null))throw Error("Stream still attached");
 for(const width of [390,768,1440]){
 await p.setViewportSize({width,height:840});
 await p.evaluate(()=>document.fonts.ready);
await p.waitForFunction(()=>document.querySelector('#measure').getBoundingClientRect().width<=document.querySelector('h1').clientWidth);
if(!await p.evaluate(()=>{
const rect=q=>document.querySelector(q).getBoundingClientRect();
return rect('header').bottom<rect('h1').top && rect('nav').left>rect('.brand').right && rect('.art').top<rect('header').bottom;
}))throw Error('Header positioning '+width);
console.log('Tested viewport',width,await p.locator('h1').evaluate(el=>getComputedStyle(el).fontSize));
if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow '+width);
 }
 console.log("Multiplayer and responsive layout passed");
} catch(e){console.log('RESULT',await p.locator('#hint').innerText(),await p.locator('#count').innerText());throw e}
}finally{await b.close()}
})()
