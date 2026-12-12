import * as T from './three.module.js'
const $=s=>document.querySelector(s),canvas=$('canvas'),scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.1,160),render=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos,clamp=T.MathUtils.clamp,accent=getComputedStyle(document.body).getPropertyValue('--a').trim()
const rig=new T.Group();scene.add(rig)
const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,24,16),disc=new T.CylinderGeometry(1,1,1,72),torus=new T.TorusGeometry(1,.018,8,96)
const mm=new Map()
function add(geo,c,x,y,z,w=1,h=w,d=w,p=rig,metal=0){
 let key=c+':'+metal
 if(!mm.has(key))mm.set(key,metal<0?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,metalness:metal,roughness:.26}))
 let m=new T.Mesh(geo,mm.get(key));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m
}
const group=(p=rig)=>{let o=new T.Group();p.add(o);return o}
scene.add(new T.HemisphereLight(0xfffaff,0x8471b0,1.65))
for(let [x,y,z,col,k] of [[4,6,6,0xffe7dd,2.5],[-4,-2,3,0x82ceff,1.4],[2,1,-4,0xff88cc,3]]){
 let l=new T.DirectionalLight(col,k);l.position.set(x,y,z);scene.add(l)
}
let W,H,ctx,fx
function resize(){
 W=canvas.clientWidth;H=canvas.clientHeight
 render.setPixelRatio(Math.min(2,devicePixelRatio));render.setSize(W,H,false)
 cam.aspect=W/H;cam.fov=2*Math.atan(.5/Math.min(1,cam.aspect))*180/pi;cam.position.z=10;cam.updateProjectionMatrix()
}
resize();new ResizeObserver(resize).observe(canvas)
function unlock(){
 if(!ctx){ctx=new AudioContext();fx=ctx.createGain();fx.gain.value=.32;fx.connect(ctx.destination)}
 if(ctx.state!=='running')ctx.resume()
}
function ping(f,d=.21,delay=0,end=f,type='sine'){
 if(!fx||!effects)return
 let o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime+delay;o.type=type;o.frequency.setValueAtTime(f,s);o.frequency.exponentialRampToValueAtTime(end,s+d)
 g.gain.setValueAtTime(.001,s);g.gain.linearRampToValueAtTime(.52,s+.005);g.gain.exponentialRampToValueAtTime(.001,s+d)
 o.connect(g).connect(fx);o.start(s);o.stop(s+d)
}
let effects=true
$('#fx').onclick=()=>{unlock();effects=!effects;$('#fx').textContent=effects?'FX ON':'FX OFF';ping(820)}
