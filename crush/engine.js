import * as T from './three.module.js'
const $=q=>document.querySelector(q), canvas=$('canvas'), scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.1,130), renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const V=(...a)=>new T.Vector3(...a),pi=Math.PI,rand=Math.random,clamp=T.MathUtils.clamp,accent=$('polyline').getAttribute('stroke')
let W,H,span=10,score=0,chain=0,started=false,ended=false,t=0,last=0,shake=0,down=()=>{},drag=()=>{},up=()=>{},tick=()=>{},held=false
function resize(){W=canvas.clientWidth;H=canvas.clientHeight;renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(W,H,false);camera.aspect=W/H;camera.fov=2*Math.atan(.225/camera.aspect)*180/pi;camera.updateProjectionMatrix()}
resize();onresize=resize
function look(y,z,target=0){camera.position.set(0,y,z);camera.lookAt(0,0,target);camera.updateMatrixWorld()}
look(20,10)
scene.add(new T.HemisphereLight(0xfffaff,0x8174bf,1.8))
for(const [x,y,z,c,k] of [[5,10,4,0xfff1cf,2.6],[-4,3,-5,0x80eeff,3.2]]){const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l)}
const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,22,14),disc=new T.CylinderGeometry(1,1,1,40),ring=new T.TorusGeometry(1,.065,8,40),gem=new T.OctahedronGeometry(),mats=new Map()
function obj(g,c,x=0,y=0,z=0,a=1,b=a,d=a,parent=scene){
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.26,metalness:c===gold?.48:.1}))
 const m=new T.Mesh(g,mats.get(c));parent.add(m);m.position.set(x,y,z);m.scale.set(a,b,d);return m
}
const gold=0xffb000,pink=0xff276d,mint=0x00efbf,ink=0x251957,white=0xfffaff
function group(x,y,z){let g=new T.Group();scene.add(g);g.position.set(x,y,z);return g}
function ground(x,y,z,r,c){let o=obj(ring,c,x,y,z,r);o.rotation.x=pi/2;return o}
function face(x,y,z,c){let g=group(x,y,z);obj(ball,c,0,0,0,.5,.46,.47,g)
 for(let s of [-1,1]){obj(ball,c,s*.26,.4,0,.14,.32,.15,g);obj(ball,ink,s*.18,.12,.42,.055,.095,.05,g);obj(ball,pink,s*.26,0,.41,.075,.04,.04,g)}return g}
function screen(o){let p=o.getWorldPosition(V()).project(camera);return [(1+p.x)*W/2,(1-p.y)*H/2]}
function plane(x,y,h=0){let v=V(2*x/W-1,1-2*y/H,.5).unproject(camera).sub(camera.position);return camera.position.clone().addScaledVector(v,(h-camera.position.y)/v.y)}
$('b').textContent=score
function hud(v,s){$('progress').value=clamp(v,0,1);$('small').textContent=s}
function tip(s){$('footer').textContent=s}
let ac,out,noise,beat=0,next=0,bpm=126,muted=localStorage.getItem('rushMute')==='1'
function sound(){
 if(!ac){ac=new AudioContext();out=ac.createGain();out.gain.value=muted?0:.62;out.connect(ac.createDynamicsCompressor()).connect(ac.destination)
 noise=ac.createBuffer(1,ac.sampleRate*.25,ac.sampleRate);let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=rand()*2-1}
 if(ac.state==='suspended')ac.resume()
}
function note(f,d=.14,v=.2,type='sine',end=f,delay=0){
 if(!ac||muted)return
 let a=ac.currentTime+delay,g=ac.createGain(),o=f?ac.createOscillator():ac.createBufferSource()
 if(f){o.type=type;o.frequency.setValueAtTime(f,a);o.frequency.exponentialRampToValueAtTime(end,a+d)}else o.buffer=noise
 g.gain.setValueAtTime(.001,a);g.gain.linearRampToValueAtTime(v,a+.004);g.gain.exponentialRampToValueAtTime(.001,a+d);o.connect(g).connect(out);o.start(a);o.stop(a+d)
}
function kick(k=1){note(185,.24,.62*k,'sine',43);note(0,.065,.14*k)}
function music(){if(t<next)return;next+=30/bpm
 if(beat%2===0){kick(.48);note([65,87,98,73][Math.floor(beat/8)%4],.29,.21,'triangle')}
 if(beat%4===2)note(0,.12,.09)
 if(beat%2||chain>=5)note(0,.035,.045)
 beat++
}
const audio=$('button');audio.textContent=muted?'×':'♫';audio.onclick=()=>{sound();muted=!muted;localStorage.setItem('rushMute',+muted);out.gain.value=muted?0:.62;audio.textContent=muted?'×':'♫';note(800)}
const bits=[]
function burst(p,c,n=16){
 for(let i=0;i<n&&bits.length<95;i++){let m=obj(i%3?box:gem,i%3?c:white,...p.toArray(),.11,.22,.09)
 bits.push({m,v:V(rand()*12-6,rand()*9+2,rand()*10-5),life:.34+rand()*.32})}
}
function pop(s){let a=$('aside');a.textContent=s;a.getAnimations().forEach(x=>x.cancel());a.animate([{transform:'scale(.65)'},{transform:'scale(1.14)',offset:.18},{transform:'translateY(-22px)',opacity:0}],{duration:680,fill:'forwards'})}
function hit(p,n=1,s='',c=accent,f=0){
 chain++;score+=n*Math.min(chain,8);$('b').textContent=score
 pop(s||('×'+chain));burst(p,c,chain%5?14:36);shake=chain%5?.09:.21
 kick(.85);let a=f||330*2**([0,3,5,7,10,12,15,17][(chain-1)%8]/12)
 note(a,.38,.36,'triangle');note(a*2,.23,.15,'sine',a*2,.032)
 if(!(chain%5)){note(120,.5,.44,'sawtooth',42);note(a*1.5,.4,.23,'triangle',a*1.5,.09)}
 navigator.vibrate?.(12)
}
function miss(s){chain=0;shake=.16;pop(s);note(170,.3,.38,'sawtooth',42)}
let pointer
for(let e of ['pointerdown','pointermove','pointerup','pointercancel'])canvas.addEventListener(e,a=>{
 if(ended||chatting)return
 let x=a.clientX-canvas.getBoundingClientRect().left,y=a.clientY
 if(e==='pointerdown'){if(held)return;pointer=a.pointerId;canvas.setPointerCapture(pointer);sound();held=true;started=true;down(x,y)}
 else if(held&&pointer===a.pointerId){if(e==='pointermove')drag(x,y);else{held=false;up(x,y)}}
})
function loop(now){
 let dt=Math.min(.05,(now-last)/1000);last=now
 if(!ended&&!document.hidden){animateActor(dt);if(!chatting){t+=dt;music();tick(dt)}}
 for(let i=bits.length-1;i>=0;i--){let b=bits[i];b.m.position.addScaledVector(b.v,dt);b.v.y-=25*dt;b.m.rotation.x+=dt*10;b.m.rotation.z+=dt*7
 if((b.life-=dt)<0){scene.remove(b.m);bits.splice(i,1)}}
 shake*=Math.exp(-dt*15);let dx=(rand()-.5)*shake;camera.position.x+=dx;renderer.render(scene,camera);camera.position.x-=dx;requestAnimationFrame(loop)
}

// Local dialogue director. Text never leaves this page.
let chatting=true,chapter=0,style=0,historyBits=[],actor,stage,setup,choice=0,blush=0,trail=[],gaze=0
const chat=$('article'),reply=$('#reply'),startCam=[-1,11,0]
function heart(x,y,z,c=pink,size=1){
 let g=group(x,y,z)
 for(let s of [-1,1])obj(ball,c,.22*s,.12,0,.32,.32,.24,g)
 obj(box,c,0,-.088,0,.62,.62,.32,g).rotation.z=pi/4;g.scale.setScalar(size);return g
}
function portrait(){
 let a=group(0,-1.15,0),hair=cast[1],skin=cast[2],coat=cast[3],kind=cast[4]
 obj(ball,coat,0,-.62,0,1.22,1.45,.76,a)
 obj(ball,white,0,-.1,.61,.52,.54,.12,a)
 obj(ball,skin,0,1,0,1.45,1.35,1.23,a)
 obj(ball,hair,0,1.42,-.43,1.56,1.45,1.23,a)
 for(let i=-3;i<=3;i++){
  let v=i/3
  obj(ball,hair,v*1.22,2.12-.42*v*v+.13*Math.sin(i+kind),.61-.28*v*v,.41,.47+.09*Math.cos(i*kind),.54,a).rotation.z=v*.52+.2
 }
 a.glints=[];a.eyes=[];a.cheeks=[]
 for(let s of [-1,1]){
  obj(ball,skin,s*1.4,.88,0,.25,.32,.19,a)
  obj(ball,hair,s*1.35,1.45,.04,.24,.68,.52,a)
  let eye=obj(ball,0x211630,s*.52,1.02,1.15,.144,.218,.088,a);a.eyes.push(eye)
  a.glints.push(obj(ball,white,s*.52-.04,1.1,1.232,.047,.058,.03,a))
  a.cheeks.push(obj(ball,0xff668b,s*.79,.69,1,.23,.091,.056,a))
  obj(ball,hair,s*.53,1.39,1.12,.24,.038,.045,a).rotation.z=s*.12
  obj(ball,coat,s*1.1,-.55,0,.41,.85,.44,a).rotation.z=s*.25
  if(kind%3===1)obj(ring,ink,s*.53,1,1.235,.435,.38,.43,a)
  if(kind%3===2)obj(ball,hair,s*1.21,2.22,-.24,.6,.62,.61,a)
  if(kind%3===0)obj(disc,coat,s*1.51,1.06,0,.52,.3,.52,a).rotation.z=pi/2
 }
 if(kind%3===1)obj(box,ink,0,1.01,1.25,.25,.044,.04,a)
 obj(new T.TorusGeometry(.165,.028,6,16,2.38),ink,0,.73,1.205,1,1,1,a).rotation.z=3.52
 obj(gem,gold,.95,1.97,1.03,.155,.23,.11,a)
 for(let i=0;i<19;i++){let p=heart(Math.sin(i*4)*3.2,(i%7)-3,-2-i%4,i%2?coat:accent,.12+i%4*.055);a.add(p)}
 return a
}
function intro(){
 actor=portrait();actor.traverse(o=>{if(o.material)o.material.roughness=.58});look(...startCam);promptCard()
 canvas.addEventListener('pointermove',e=>gaze=clamp(e.offsetX/W-.5,-.5,.5))
}
function animateActor(dt){
 if(!actor.visible)return
 actor.position.y=-.42+.05*Math.sin(last*.003);actor.rotation.y=gaze*.42+.09*Math.sin(last*.002)
 actor.rotation.z=.045*Math.cos(last*.002);actor.eyes.forEach(e=>e.scale.y=Math.sin(last*.0023)>.995?.03:.218)
 actor.glints.forEach(g=>g.visible=actor.eyes[0].scale.y>.1);actor.cheeks.forEach(e=>e.scale.x=.23+blush*.15);blush=Math.max(0,blush-dt)
}
function promptCard(){
 chatting=true;held=false;actor.visible=true;look(...startCam)
 for(let o of scene.children)if(o!==actor&&!o.isLight)o.visible=false
 chat.hidden=false;reply.hidden=true;$('footer').hidden=true
 $('strong').textContent=cast[0].toUpperCase()+'   /   '+(chapter+1)+' OF 3'
 let q=story[chapter];$('#line').textContent=friends?'Ready for another round as friends?':(chapter?story[chapter-1][5+historyBits.at(-1)]+' ':'')+q[0]
 document.querySelectorAll('nav button').forEach((b,i)=>{b.textContent=friends?['Let’s play','Take it easy'][i]:q[1+i];b.onclick=()=>answer(i)})
 hud(chapter/3,'♥ '+chapter+'/3')
}
$('form').onsubmit=e=>{
 e.preventDefault();let input=$('input'),s=input.value.toLowerCase().trim()
 if(!s)return
 let q=story[chapter],tokens=s.match(/[a-z]+/g)||[]
 let count=i=>tokens.filter(w=>w.length>=3&&(q[i]+' '+q[i+6]).toLowerCase().split(/[^a-z]+/).includes(w)).length
 let no=/\b(no|stop|pass|friends|nope|rather not|skip|uncomfortable)\b/.test(s)
 let yes=/\b(yes|sure|love|bold|ok|okay|yeah|yep|absolutely|please|cute)\b/.test(s)
 input.value='';input.blur()
 if(no)return answer(1,true)
 if(count(1)!==count(2))return answer(count(1)>count(2)?0:1)
 if(yes)return answer(0)
 if(/\b(hi|hey|hello|sup)\b/.test(s)){$('#line').textContent='Hey! '+q[0];blush=1;return}
 if(/\b(shy|slow|quiet|chill|maybe|nervous)\b/.test(s))return answer(1)
 $('#line').textContent='Which feels closer? '+q[0];blush=1
}
let friends=false
function answer(i,no=false){
 if(!chatting)return
 friends ||= no;choice=friends?1:i;style+=1-choice;historyBits.push(choice)
 sound();kick();note(520,.3,.25);note(780,.32,.22,'triangle',780,.08)
 chat.hidden=true;reply.hidden=false;reply.textContent=cast[0]+': '+(friends?'Friends it is. Let’s play!':story[chapter][3+choice])
 $('footer').hidden=false;chatting=false;actor.visible=false
 t=0;next=0;beat=0;chain=0;down=drag=up=tick=()=>{};setup()
}
function clearRound(){
 if(chatting||ended)return
 held=false;chapter++;blush=1;$('polyline').removeAttribute('points')
 for(let o of [...scene.children])if(!o.isLight&&o!==actor)scene.remove(o)
 bits.length=0
 ;[392,494,587,784].forEach((f,i)=>note(f,.44,.32,'triangle',f,i*.074))
 if(chapter<3)return promptCard()
 ended=true;actor.visible=true;look(...startCam);reply.hidden=true;$('footer').hidden=true;hud(1,'♥ 3/3')
 $('section').hidden=false;$('h2').textContent=friends?'Best buds':style>=2?'Mutual crush!':'Slow burn'
 $('p').textContent=(friends?'A perfect day with a friend.':finale[style>=2?0:1])+' · '+score+' pts'
 $('section button').onclick=()=>location.reload()
}
function meter(n,max,unit=''){hud((chapter+n/max)/3,'L'+(chapter+1)+'   '+n+'/'+max+' '+unit)}
function city(y,z){
 for(let j=-7;j<=7;j++){let h=1+rand()*5
 obj(box,ink,j*1.7,y+h/2,z,1.6,h,1.6)
 for(let k=0;k<3;k++)obj(box,k%2?accent:gold,j*1.7,y+h-.6-k*.75,z+.82,.91,.19,.04)}
}
function distance(x,y,o){let [u,v]=screen(o);return Math.hypot(x-u,y-v)}
