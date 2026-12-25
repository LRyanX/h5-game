import * as T from './three.module.js'
const $=id=>document.getElementById(id),V=(...a)=>new T.Vector3(...a),pi=Math.PI,R=Math.random,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,f)=>a+(b-a)*f
const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.05,160),ren=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),cv=ren.domElement
document.body.prepend(cv);ren.setPixelRatio(Math.min(devicePixelRatio,1.7));ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap
function size(){ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.fov=idx===3?70:idx===5?82:2*Math.atan(.196/Math.min(.51,cam.aspect))*180/pi;cam.updateProjectionMatrix()}
onresize=size;size()
function sky(a,b){document.body.style.background='linear-gradient('+a+','+b+')'}
function view(x,y,z,h=0){cam.position.set(x,y,z);cam.lookAt(0,h,0);cam.updateMatrixWorld()}
const sun=new T.DirectionalLight(0xfff1da,2.4);sun.position.set(4,9,5);sun.castShadow=idx!==3;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7});sun.shadow.normalBias=.024;scene.add(new T.HemisphereLight(0xfffaff,0xffbfec,1.9),sun)
const rim=new T.DirectionalLight(0xc6edff,2);rim.position.set(-3,4,-5);scene.add(rim)
const geo=new Map(),mats=new Map(),pink=0xff6798,cream=0xffefd0,gold=0xffbc24,ink=0x36203b,aqua=0x40dbcb,white=0xfffaf4,wood=0xab593d,lilac=0xad82fb
function add(p,m,x=0,y=0,z=0){p.add(m);m.position.set(x,y,z);return m}
const group=(p,...a)=>add(p,new T.Group(),...a)
function mesh(p,g,c,...a){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:c===gold?.25:.53,metalness:c===gold?.34:0}));let m=add(p,new T.Mesh(g,mats.get(c)),...a);m.castShadow=m.receiveShadow=true;return m}
const sphere=new T.SphereGeometry(1,24,16),cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,40)
function shape(p,g,c,x,y,z,w,h,d){let m=mesh(p,g,c,x,y,z);m.scale.set(w,h,d);return m}
const ball=(p,c,x,y,z,r,h=r,d=r)=>shape(p,sphere,c,x,y,z,r,h,d),box=(p,c,x,y,z,w,h,d)=>shape(p,cube,c,x,y,z,w,h,d),disc=(p,c,x,y,z,r,h)=>shape(p,cylinder,c,x,y,z,r,h,r)
function round(p,c,x,y,z,w,h,d,r=.1){
let key=[w,h,d,r].join();if(!geo.has(key)){let g=new T.BoxGeometry(w,h,d,5,5,5),a=g.attributes.position;r=Math.min(r,w/2,h/2,d/2);let max=V(w/2-r,h/2-r,d/2-r),min=max.clone().negate()
for(let i=0;i<a.count;i++){let v=V().fromBufferAttribute(a,i),q=v.clone().clamp(min,max);v.sub(q).setLength(r).add(q);a.setXYZ(i,...v.toArray())}g.computeVertexNormals();geo.set(key,g)}
return mesh(p,geo.get(key),c,x,y,z)}
function rod(p,c,a,b,r){let v=b.clone().sub(a),m=disc(p,c,...a.clone().lerp(b,.5).toArray(),r,v.length()+.015);m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m}
const ray=new T.Raycaster()
function cast(e){cam.updateMatrixWorld();scene.updateMatrixWorld();ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)}
function plane(e,y=0){cast(e);return ray.ray.intersectPlane(new T.Plane(V(0,1,0),-y),V())||V()}
function pick(e,list){cast(e);for(let h of ray.intersectObjects(list,true)){let m=h.object;while(m&&!list.includes(m))m=m.parent;if(m?.visible)return m}}
function face(p,y,z,w){for(let k of [-1,1]){ball(p,ink,k*.34*w,y,z,.107*w,.135*w,.075*w);ball(p,white,(k*.34-.03)*w,y+.048*w,z+.064*w,.035*w);ball(p,pink,k*.52*w,y-.14*w,z-.052*w,.113*w,.05*w,.051*w)}ball(p,ink,0,y-.125*w,z+.08*w,.08*w,.055*w,.05*w)}
function puppy(p,c=0xd98444){let a=group(p);ball(a,c,0,.55,0,.63,.64,.61);ball(a,cream,0,.55,.36,.48,.5,.34);ball(a,c,0,1.29,0,.93,.8,.78);ball(a,cream,0,1.09,.59,.53,.33,.26);ball(a,cream,0,1.62,.65,.18,.4,.105)
for(let k of [-1,1]){ball(a,0x88422f,.79*k,1.44,.01,.32,.66,.36).rotation.z=k*.37;ball(a,cream,.39*k,.2,.38,.26,.19,.34);ball(a,c,k*.56,.68,.39,.18,.31,.22).rotation.z=k*.44}
face(a,1.38,.737,1);ball(a,ink,0,1.23,.857,.145,.092,.07);ball(a,0xed5377,0,1.02,.848,.118,.134,.045);disc(a,0x24a9b8,0,.825,0,.64,.12);ball(a,gold,0,.79,.67,.113);return a}
let ctx,muted=false,time=0,down,move,up,tick=()=>{},active=false,shake=0,finished=false
const song=new Audio('./day.wav');song.loop=true;song.volume=idx===5?.09:.24;song.playbackRate=[1,.92,.96,1.24,1.06,1.3][idx]
function unlock(){if(muted)return;try{ctx??=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state!=='running')ctx.resume();if(song.paused)song.play().catch(()=>{})}catch{}}
document.addEventListener('pointerdown',unlock,true);document.addEventListener('touchend',unlock,true)
document.onvisibilitychange=()=>{if(document.hidden){song.pause();ctx?.suspend()}else if(ctx)unlock()}
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'🔇':'🔊';if(muted){song.pause();ctx?.suspend()}else unlock()}
function tone(f=500,to=800,d=.16,v=.16,delay=0,type='sine'){if(!ctx||muted)return;let t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);o.type=type;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+d)}
function hit(n=1){tone(175,42,.29,.46);tone(840+n*60,1570,.17,.17,.055);shake=.04;try{navigator.vibrate?.(22)}catch{}}
const bits=[]
function burst(pos,c,n=18,v=3){for(let i=0;i<n;i++){let m=box(scene,i%3?c:gold,...pos.toArray(),.05+R()*.11,.09,.08);m.castShadow=false;bits.push({m,d:V(R()-.5,R()+.25,R()-.5).multiplyScalar(v),t:.45+R()*.35})}}
function stat(s,f){$('score').textContent=s;$('fill').style.width=clamp(f*100,0,100)+'%'}
function hint(s){$('hint').textContent=s}
let timer
function note(s){$('note').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('note').textContent='',1200)}
function controls(labels,fn,sel=-1){$('actions').replaceChildren();labels.forEach((l,i)=>{let b=document.createElement('button');b.textContent=l;b.className=i===sel?'on':'';b.onclick=()=>{tone();fn(i)};$('actions').append(b)})}
const key='p6-'+idx
let saved=0;try{saved=+localStorage.getItem(key)||0}catch{}
function save(n){try{localStorage.setItem(key,n)}catch{}}
function end(title,text,retry=false){if(finished)return;finished=true;active=false;$('end').hidden=false;$('result').textContent=title;$('desc').textContent=text;$('go').textContent=retry?'Try again':'Play again';$('go').onclick=()=>location.reload();if(!retry)save(0);tone(400,retry?120:820,.5);if(!retry)tone(1100,1320,.45,.2,.18)}
cv.onpointerdown=e=>{if(finished||active)return;active=e.pointerId;cv.setPointerCapture(active);down?.(e)}
cv.onpointermove=e=>{if(active===e.pointerId)move?.(e)}
cv.onpointerup=e=>{if(active===e.pointerId){active=false;up?.(e)}}
cv.onpointercancel=()=>active=false
let physicsRate=1,last=performance.now()
ren.setAnimationLoop(now=>{let dt=clamp((now-last)/1000,0,.05);last=now;time+=dt;if(!finished)tick(dt)
for(let i=bits.length-1;i>=0;i--){let b=bits[i];b.d.y-=10*dt*physicsRate;b.m.position.addScaledVector(b.d,dt*physicsRate);b.m.rotation.x+=8*dt;b.m.rotation.z+=5*dt;if((b.t-=dt*physicsRate)<0){scene.remove(b.m);bits.splice(i,1)}}
let jitter=shake*(R()-.5);cam.position.x+=jitter;shake*=.82;ren.render(scene,cam);cam.position.x-=jitter})
