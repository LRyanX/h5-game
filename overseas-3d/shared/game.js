import * as T from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
export { T };

const ui = Object.fromEntries(['app','stage','progress','score','meter','toast','audio','instruction','options','result','ending','summary','again','pins','controls'].map(id=>[id,document.getElementById(id)]));
const between = T.MathUtils.clamp;
const cube = new T.BoxGeometry(1,1,1);
const sphere = new T.SphereGeometry(1,30,20);
const matCache = new Map();
export const vec = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);

function material(color, finish) {
  const key = color + finish;
  if (!matCache.has(key)) {
    const roughness = { gloss:.29, ceramic:.44, plush:.86, matte:.69, metal:.43 }[finish] ?? .57;
    matCache.set(key,new T.MeshPhysicalMaterial({color,roughness,metalness:finish==='metal'?.43:.02,clearcoat:finish==='gloss'?.55:.07,clearcoatRoughness:.23, sheen:finish==='plush'?.55:0,sheenColor:new T.Color(0xffffff)}));
  }
  return matCache.get(key);
}
export function part(parent, geometry, color, at, scale=[1,1,1], finish='ceramic') {
  const obj = new T.Mesh(geometry,material(color,finish));
  obj.position.set(...at);
  obj.scale.set(...scale);
  obj.castShadow = true;
  obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
export const block = (parent, color, at, scale, finish)=>part(parent,cube,color,at,scale,finish);
export const ball = (parent, color, at, scale, finish)=>part(parent,sphere,color,at,scale,finish);
export function cylinder(parent,color,at,r,h,finish='ceramic',bottom=r) {
  return part(parent,new T.CylinderGeometry(r,bottom,h,44),color,at,[1,1,1],finish);
}
export function ring(parent,color,at,r,t=.073,finish='ceramic') {
  return part(parent,new T.TorusGeometry(r,t,12,48),color,at,[1,1,1],finish);
}
export function star(parent,color,at,size,finish='gloss') {
  const path=new T.Shape();
  for(let i=0;i<10;i++){
    const theta=Math.PI*.5 + i*Math.PI/5;
    const r=i%2 ? .47 : .99;
    const x=Math.cos(theta)*r,y=Math.sin(theta)*r;
    if(i===0) path.moveTo(x,y); else path.lineTo(x,y);
  }
  path.closePath();
  const geometry=new T.ExtrudeGeometry(path,{depth:.28,steps:1,bevelEnabled:true,bevelSize:.08,bevelThickness:.09,bevelSegments:3});
  geometry.translate(0,0,-.14);
  return part(parent,geometry,color,at,[size,size,size],finish);
}
export function rod(parent,color,start,finish,r=.06, surface='gloss') {
  const a=vec(...start), b=vec(...finish), length=b.clone().sub(a);
  const obj=cylinder(parent,color,a.lerp(b,.5).toArray(),r,length.length(),surface);
  obj.quaternion.setFromUnitVectors(vec(0,1,0),length.normalize());
  return obj;
}
export async function loadKitModel(path) {
  const { scene }=await new GLTFLoader().loadAsync(new URL('./assets/'+path+'.glb',import.meta.url).href);
  scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(scene);
  const center=bounds.getCenter(vec());
  const dimensions=bounds.getSize(vec());
  return function model(parent,at,size,color,finish='gloss'){
    const model=new T.Group();
    const contents=scene.clone(true);
    contents.position.sub(center);
    contents.traverse(node=>{
      if(node.isMesh){node.material=material(color,finish);node.castShadow=true;node.receiveShadow=true;}
    });
    model.add(contents);
    model.position.set(...at);
    model.scale.setScalar(size/Math.max(dimensions.x,dimensions.y,dimensions.z));
    parent.add(model);
    return model;
  };
}
export function sign(parent,label,at,width,height,ink,fill) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(4,4,504,120,30);ctx.fill();
  ctx.fillStyle=ink;ctx.font='950 68px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,61,472);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const obj=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,transparent:true}));
  obj.position.set(...at);parent.add(obj);return obj;
}

function audioEngine(key) {
  let muted=false;
  try{muted=localStorage.getItem(key+':mute')==='1';}catch{}
  let context,master;
  const clicks={move:[63],click:[68],drop:[47,55],good:[69,76,81],bad:[45,40],win:[66,73,78,81],charge:[52,62],bounce:[59]};
  function wake(){
    if(muted)return;
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    if(!context){context=new Audio();master=context.createGain();master.gain.value=.42;master.connect(context.destination);}
    if(context.state==='suspended') void context.resume().catch(()=>{});
  }
  function cue(event, pan=0){
    if(muted || !context)return;
    const time=context.currentTime+.01;
    for(const [i,note] of clicks[event].entries()){
      const begin=time+i*.068,end=begin+(event==='win'?.65:.22);
      const voice=context.createOscillator(), gain=context.createGain(), side=context.createStereoPanner();
      side.pan.value=between(pan,-1,1);
      voice.type=event==='bad'||event==='drop'?'triangle':'sine';
      voice.frequency.value=440*2**((note-69)/12);
      gain.gain.setValueAtTime(.001,begin);gain.gain.exponentialRampToValueAtTime(.27,begin+.023);gain.gain.exponentialRampToValueAtTime(.001,end);
      voice.connect(gain).connect(side).connect(master);voice.start(begin);voice.stop(end);
    }
  }
  function label(){ui.audio.setAttribute('aria-pressed',muted);ui.audio.setAttribute('aria-label',muted?'Unmute sound':'Mute sound');}
  label();
  ui.audio.addEventListener('click',()=>{muted=!muted;try{localStorage.setItem(key+':mute',muted?'1':'0');}catch{}label();wake();if(master)master.gain.setTargetAtTime(muted?0:.42,context.currentTime,.035);cue('click');});
  return {wake,cue};
}

export function openGame(theme, design) {
  const scene=new T.Scene();
  scene.background=new T.Color(theme.background);
  scene.fog=new T.Fog(theme.background,21,42);
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
  renderer.setClearColor(theme.background);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.2;
  ui.stage.append(renderer.domElement);
  const camera=new T.OrthographicCamera(-6,6,8,-8,.1,70);
  camera.position.set(...theme.camera);
  camera.lookAt(...theme.aim);
  const key=new T.DirectionalLight(0xffefdc,2.65);
  key.position.set(-6,13,6);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:34});
  key.shadow.normalBias=.023;
  scene.add(key,new T.HemisphereLight(0xfff2ff,theme.bounce,2.12));
  const rim=new T.DirectionalLight(0xffffff,1.05);rim.position.set(5,3,-7);scene.add(rim);
  const floor=part(scene,new T.PlaneGeometry(90,90),theme.floor,[0,-.05,0],[1,1,1],'matte');
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  const viewport=()=>({width:ui.stage.clientWidth,height:ui.stage.clientHeight});
  function resize(){
    const {width,height}=viewport();
    if(!width||!height)return;
    const aspect=width/height;
    const halfHeight=Math.max(theme.height/2,theme.width/2/aspect);
    camera.left=-halfHeight*aspect;camera.right=halfHeight*aspect;camera.top=halfHeight;camera.bottom=-halfHeight;
    camera.updateProjectionMatrix();renderer.setSize(width,height);
  }
  new ResizeObserver(resize).observe(ui.stage);resize();
  const audio=audioEngine(theme.id);
  const fx=[];
  const sparkleGeo=new T.IcosahedronGeometry(.072,0);
  function puff(point,color,count=13){
    for(let i=0;i<count;i++){
      const obj=part(scene,sparkleGeo,color,point);obj.castShadow=false;
      fx.push({obj,vel:vec((Math.random()-.5)*5,Math.random()*3+2,(Math.random()-.5)*5),life:.6+Math.random()*.4});
    }
  }
  let toastLeft=0, clock=0, ended=false, level;
  const api={
    scene,camera,canvas:renderer.domElement,score:(text,fraction)=>{ui.score.textContent=text;ui.meter.style.setProperty('--fill',between(fraction,0,1)*100+'%');},
    hint:text=>{ui.instruction.textContent=text;},
    notice:(text,duration=.75)=>{ui.toast.textContent=text;toastLeft=duration;},
    puff,audio,
    options:(spec)=>{
      ui.options.replaceChildren(...spec.map(({name,action})=>{
        const btn=document.createElement('button');btn.type='button';btn.textContent=name;
        btn.addEventListener('click',()=>{audio.wake();action();});return btn;
      }));
      return [...ui.options.children];
    },
    pins:ui.pins,
    project:(point)=>{
      const screen=point.clone().project(camera);const {width,height}=viewport();
      return {x:(screen.x+1)*width/2,y:(1-screen.y)*height/2};
    },
    end:(title,summary,success)=>{
      ended=true;ui.ending.textContent=title;ui.summary.textContent=summary;ui.result.hidden=false;
      ui.controls.hidden=true;ui.again.focus({preventScroll:true});audio.cue(success?'win':'bad');
    }
  };
  function start(){
    ended=false;ui.result.hidden=true;ui.controls.hidden=false;ui.toast.textContent='';toastLeft=0;
    level.reset();
  }
  ui.again.addEventListener('click',()=>{audio.wake();start();});
  ui.stage.addEventListener('pointerdown',event=>{
    if(ended)return;
    event.preventDefault();ui.stage.setPointerCapture(event.pointerId);audio.wake();level.down?.(event);
  });
  ui.stage.addEventListener('pointermove',event=>{if(!ended)level.move?.(event);});
  ui.stage.addEventListener('pointerup',event=>{if(!ended)level.up?.(event);});
  ui.stage.addEventListener('pointercancel',()=>level.cancel?.());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)level.cancel?.();});
  window.addEventListener('keydown',event=>{if(!ended&&!event.repeat&&!(event.target instanceof HTMLButtonElement)){level.key?.(event);}});
  level=design(api);start();ui.app.dataset.ready='true';
  let last=performance.now();
  function tick(time){
    const dt=Math.min((time-last)/1000,.04);last=time;
    clock+=dt;
    if(!document.hidden){
      if(!ended)level.frame(dt,clock);
      toastLeft-=dt;if(toastLeft<=0&&ui.toast.textContent)ui.toast.textContent='';
      for(let i=fx.length-1;i>=0;i--){
        const spark=fx[i];spark.life-=dt;spark.vel.y-=7*dt;spark.obj.position.addScaledVector(spark.vel,dt);
        spark.obj.rotation.x+=dt*5;spark.obj.scale.setScalar(between(spark.life*3,0,1));
        if(spark.life<=0){spark.obj.removeFromParent();fx.splice(i,1);}
      }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
