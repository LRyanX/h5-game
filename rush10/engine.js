import * as T from './three.module.js'
const saveKey='round:'+document.title
const [round,bank]=JSON.parse(sessionStorage.getItem(saveKey)||'[1,0]')
const tier=round-1
const $=q=>document.querySelector(q), canvas=$('canvas'), scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.1,130), renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const V=(...a)=>new T.Vector3(...a),pi=Math.PI,rand=Math.random,clamp=T.MathUtils.clamp,accent=$('polyline').getAttribute('stroke')
let W,H,span=10,score=bank,chain=0,started=false,ended=false,t=0,last=0,shake=0,down=()=>{},drag=()=>{},up=()=>{},tick=()=>{},held=false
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
function hud(v,s){$('progress').value=clamp(v,0,1);$('small').textContent='L'+round+' · '+s}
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
function finish(win=true,msg=''){
 if(ended)return;ended=true;held=false
 let k='rush'+document.title,best=Math.max(score,+localStorage.getItem(k));localStorage.setItem(k,best)
 $('section').hidden=false;$('footer').hidden=true;$('h2').textContent=win?'You crushed it!':'So close!'
 $('p').textContent=msg+' · '+score+' pts · Best '+best
 const more=win&&round<3
 $('h2').textContent=more?'Level '+round+' clear!':win?'Triple clear!':'Try level '+round+' again'
 $('section button').textContent=more?'Next level  →':win?'New run':'Retry level'
 $('section button').onclick=()=>{
  sessionStorage.setItem(saveKey,JSON.stringify(more?[round+1,score]:win?[1,0]:[round,bank]))
  location.reload()
 }
 if(win)[392,494,587,784,988].forEach((f,i)=>note(f,.55,.34,'triangle',f,i*.085));else miss('Try again')
}

let pointer
for(let e of ['pointerdown','pointermove','pointerup','pointercancel'])canvas.addEventListener(e,a=>{
 if(ended)return
 let x=a.clientX-canvas.getBoundingClientRect().left,y=a.clientY
 if(e==='pointerdown'){if(held)return;pointer=a.pointerId;canvas.setPointerCapture(pointer);sound();held=true;started=true;down(x,y)}
 else if(held&&pointer===a.pointerId){if(e==='pointermove')drag(x,y);else{held=false;up(x,y)}}
})
function loop(now){
 let dt=Math.min(.05,(now-last)/1000);last=now
 if(!ended&&!document.hidden){if(started){t+=dt;music()}tick(dt)}
 for(let i=bits.length-1;i>=0;i--){let b=bits[i];b.m.position.addScaledVector(b.v,dt);b.v.y-=25*dt;b.m.rotation.x+=dt*10;b.m.rotation.z+=dt*7
 if((b.life-=dt)<0){scene.remove(b.m);bits.splice(i,1)}}
 shake*=Math.exp(-dt*15);let dx=(rand()-.5)*shake;camera.position.x+=dx;renderer.render(scene,camera);camera.position.x-=dx;requestAnimationFrame(loop)
}
