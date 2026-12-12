const audio=$('audio'),play=$('#play'),seek=$('input'),bins=new Uint8Array(256)
let index=id,analyser,repeat=false,mix=false,turn=0,tilt=0,drag=false,punch=0,energy=0,clock=0,stamp=0
function connect(){
 unlock()
 if(!analyser){analyser=ctx.createAnalyser();analyser.fftSize=512;analyser.smoothingTimeConstant=.72
 ctx.createMediaElementSource(audio).connect(analyser).connect(ctx.destination)}
}
function sync(){play.textContent=audio.paused?'▶':'Ⅱ';play.setAttribute('aria-label',audio.paused?'Play':'Pause')}
function start(){connect();audio.play().catch(e=>{if(e.name!=='AbortError')$('#hint').textContent='Tap play to resume'})}
let objectURL,loadId=0
function select(i,run=true){
 loadId++
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
 index=(i+songs.length)%songs.length
 const [title,key]=songs[index];$('h1').textContent=title;audio.src='./tracks/'+key+'.mp3'
 $('#source').href='https://archive.org/details/josh-woodward-'+key
 document.querySelectorAll('#list button').forEach((b,j)=>b.classList.toggle('selected',j===index))
 seek.value=0;$('#duration').textContent='–:––';$('label span').textContent='0:00'
 if(run){start();punch=1;ping(370,.14,0,740);ping(740,.16,.07)}
}
songs.forEach(([name],j)=>{let b=document.createElement('button');b.textContent='0'+(j+1)+'   '+name;b.onclick=()=>{$('dialog').close();select(j)};$('#list').append(b)})
$('#queue').onclick=()=>$('dialog').showModal();$('#close').onclick=()=>$('dialog').close()
$('#shuffle').onclick=e=>{mix=!mix;e.currentTarget.classList.toggle('on',mix)}
$('#repeat').onclick=e=>{repeat=!repeat;e.currentTarget.classList.toggle('on',repeat)}
play.onclick=()=>{if(audio.paused)start();else audio.pause()}
$('#next').onclick=()=>select(index+(mix?1+Math.floor(Math.random()*4):1))
$('#prev').onclick=()=>select(index-1)
audio.onended=()=>repeat?start():$('#next').click()
audio.onplay=audio.onpause=sync
audio.onerror=()=>$('#hint').textContent='Track unavailable · Try Next'
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
audio.onloadedmetadata=()=>$('#duration').textContent=fmt(audio.duration)
audio.ontimeupdate=()=>{if(audio.duration)seek.value=audio.currentTime/audio.duration*1000;$('label span').textContent=fmt(audio.currentTime)}
let requested=0,pending=false
seek.oninput=()=>{
 if(!audio.duration)return
 requested=audio.duration*seek.value/1000
 if(audio.seekable.length&&audio.seekable.end(0)>=requested){audio.currentTime=requested;return}
 if(pending)return
 const current=loadId
 pending=true
 fetch(audio.src).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(blob=>{
  if(current!==loadId)return
  const resume=!audio.paused
  objectURL=URL.createObjectURL(blob)
  audio.src=objectURL
  audio.addEventListener('loadedmetadata',()=>{if(current===loadId){audio.currentTime=requested;if(resume)start()}},{once:true})
 }).catch(()=>{if(current===loadId)$('#hint').textContent='Unable to seek · Retry'}).finally(()=>pending=false)
}
select(index,false)
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=true;connect();punch=1;ping([392,494,587,740,880][Math.min(4,Math.floor(e.offsetX/W*5))],.46);if(audio.paused)start()}
canvas.onpointermove=e=>{if(drag){turn+=e.movementX*.009;tilt=clamp(tilt+e.movementY*.008,-.75,.75)}}
canvas.onpointerup=canvas.onpointercancel=()=>drag=false
const white=0xfffaff,rose=0xff447f,mint=0x39eacb,night=0x19162c
const color=(h,l=.6)=>new T.Color().setHSL(h%1,.87,l).getHex()
let animate
function band(i){return bins[i%180]/255}
const particles=new T.BufferGeometry(),coords=new Float32Array(900)
for(let j=0;j<900;j+=3){coords[j]=Math.random()*22-11;coords[j+1]=Math.random()*22-11;coords[j+2]=-Math.random()*9-1}
particles.setAttribute('position',new T.BufferAttribute(coords,3))
let glitter=new T.Points(particles,new T.PointsMaterial({size:.045,color:accent}));scene.add(glitter)
if(id===0){
 let plate=group();plate.position.x=-.45
 add(disc,0x241739,0,0,0,3.35,.32,3.35,plate,.6)
 for(let j=0;j<17;j++)add(torus,j%3?0x564071:0xb981e9,0,.18,0,1.42+j*.109,1.42+j*.109,.42,plate,.42).rotation.x=pi/2
 add(disc,rose,0,.23,0,1.35,.1,1.35,plate)
 for(let j=0;j<7;j++){let a=j*tau/7;add(ball,accent,.64*sin(a),.31,.64*cos(a),.28,.08,.43,plate).rotation.y=a}
 add(disc,0xffd255,0,.33,0,.29,.22,.29,plate,.45)
 add(disc,0xc5b8ee,3.25,.33,-2.2,.43,.86,.43,rig,.5)
 add(box,white,2.53,.85,-.55,.16,.17,3.8,rig,.5).rotation.y=-.43
 add(box,rose,1.7,.83,1.18,.44,.32,.79).rotation.y=-.43
 const bars=Array.from({length:72},(_,i)=>{let a=i*tau/72;let m=add(box,color(.73+i/240),3.68*sin(a)-.45,0,3.68*cos(a),.14,.22,.12);m.rotation.y=a;return m})
 animate=dt=>{rig.rotation.x=1.04+tilt*.48;rig.rotation.z=turn*.45-.22;plate.rotation.y-=dt*(audio.paused?.13:1.5);bars.forEach((m,i)=>m.scale.y=.14+band(i+1)**2*1.9)}
}else if(id===1){
 const towers=[],stripes=[]
 add(ball,0xfe747b,0,2,-9,3.4,3.4,.24,rig,-1)
 for(let s of [-1,1])for(let i=0;i<28;i++){let z=4-i*1.14,x=s*(2.38+Math.random()*1.3),g=group();g.position.set(x,-2.6,z)
 add(box,0x221d58,0,.5,0,1,1,1,g)
 for(let j=1;j<6;j++)add(box,j%2?mint:rose,0,j/6,0,1.02,.032,1.02,g,-1)
 towers.push(g)}
 add(box,0x181631,0,-2.73,-11,12,.24,35)
 for(let i=0;i<35;i++)stripes.push(add(box,accent,0,-2.58,-i,5,.025,.036,rig,-1))
 for(let x of [-2,-1,0,1,2])add(box,rose,x,-2.57,-11,.04,.025,34,rig,-1)
 animate=dt=>{rig.rotation.y=sin(turn)*.23;rig.rotation.z=tilt*.16;towers.forEach((g,i)=>g.scale.y=1+2.5*band(i+3)+sin(i*62)*.81);for(let m of stripes){m.position.z+=dt*(2+energy*11);if(m.position.z>5)m.position.z-=35}}
}else if(id===2){
 const swarm=[]
 for(let j=0;j<3;j++){let g=group();g.position.set([0,-3,3][j],[1.45,-.55,1.2][j],[0,-2,-3][j]);g.scale.setScalar(j?.54:1)
 add(new T.SphereGeometry(2,42,18,0,tau,0,pi*.52),[0x9070ff,rose,mint][j],0,0,0,1,.88,1,g)
 for(let s of [-1,1]){add(ball,night,s*.61,.64,1.77,.14,.2,.13,g);add(ball,white,s*.61,.71,1.88,.055,.06,.05,g)}
 let tails=[]
 for(let i=0;i<10;i++){let a=i*tau/10;add(ball,accent,1.71*sin(a),-.03,1.71*cos(a),.42,.26,.42,g)
 for(let k=0;k<11;k++)tails.push(add(ball,color(.49+.022*k),1.27*sin(a),-.18-k*.29,1.27*cos(a),.105,.19,.105,g))}
 swarm.push([g,tails])}
 animate=()=>{rig.rotation.y=turn;rig.rotation.x=tilt*.34;swarm.forEach(([g,tails],i)=>{g.position.y=[1.45,-.55,1.2][i]+.32*sin(clock*1.7+i);g.scale.y=(i?.54:1)*(.91+energy*.32);tails.forEach((m,j)=>m.position.x=1.27*sin(Math.floor(j/11)*tau/10)+j%11*.054*sin(clock*3+j*.36)+band(j)*.24)})}
}else if(id===3){
 let petals=[]
 for(let j=0;j<4;j++)for(let i=0;i<16;i++){let a=tau*i/16+j*.2,g=group();g.rotation.z=a
 let m=add(ball,[0xfe5674,0xff9c67,0xffd16b,0xff86b5][j],0,1.93-j*.43,j*.25,.46-j*.05,1.76-j*.29,.27,g);petals.push(m)}
 add(ball,goldColor(),0,0,1.1,.59)
 function goldColor(){return 0xffbd2c}
 animate=()=>{rig.rotation.z=turn+clock*.17;rig.rotation.x=.28+tilt;petals.forEach((m,i)=>{m.rotation.x=sin(i+clock)*.2+band(i+1)*.76;m.scale.z=.17+.3*band(i)})}
}else{
 let gates=[]
 for(let j=0;j<36;j++){let g=group();g.position.z=4-j*1.36
 let r=add(new T.TorusGeometry(3,.055,6,6),color(.57+j*.019),0,0,0,1,1,1,g,-1);gates.push(g)
 for(let i=0;i<3;i++)add(box,accent,3*cos(i*tau/3),3*sin(i*tau/3),0,.21,.21,.74,g)}
 animate=dt=>gates.forEach((g,j)=>{g.position.z+=dt*(2.3+energy*15);if(g.position.z>4)g.position.z-=36*1.36
 g.rotation.z=turn+clock*.35+g.position.z*.17;g.position.x=sin(clock+g.position.z*.13+turn)*.94;g.position.y=tilt*2;g.scale.setScalar(.88+band(j)*.35)})
}
function frame(ms){
 let dt=Math.min(.05,(ms-stamp)/1000);stamp=ms;clock+=dt
 if(analyser)analyser.getByteFrequencyData(bins)
 energy+=(.5*band(2)+.32*band(5)+.18*band(10)-energy)*.21
 punch*=.91;glitter.rotation.z=clock*.054
 rig.scale.setScalar(Math.min(1,H/W*1.06)*(1+.09*energy+punch*.08))
 animate(dt);render.render(scene,cam);requestAnimationFrame(frame)
}
frame(0)
