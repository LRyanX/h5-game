import {T,vec,part,block,ball,cylinder,ring,rod,sign,star,openGame,loadKitModel} from './shared/game.js';

const peach=0xffab90, raspberry=0xe35b87, cream=0xfff0d6, navy=0x514068, mint=0x75e3cd;
const baseModel=await loadKitModel('brick/round-hq-brick-2x2');
const baskets=[
  {name:'Peach',x:-2.65,y:1.37,z:.12,color:0xff9c65},
  {name:'Mint',x:2.60,y:2.16,z:-1.78,color:mint},
  {name:'Berry',x:0,y:2.74,z:-4.04,color:0xe582be},
];
const order=[0,1,2,0,2,1,2,0];
const start=vec(0,1.18,3.92), down=9.8, speed=5.85, runtime=1.45;

openGame({id:'plush-dunk-party',background:0xfbd1a8,bounce:0xe594a9,floor:0xffc69f,camera:[.76,13.1,14.8],aim:[0,1.72,-.28],height:15.4,width:9.65},({scene,score,hint,notice,puff,audio,options,end})=>{
  const court=block(scene,0xffe8ba,[0,.15,-.15],[8.86,.37,11.3],'ceramic');court.rotation.y=0;
  for(const side of [-1,1]){
    rod(scene,raspberry,[side*4.23,.35,-5.5],[side*4.23,.35,5.15],.038,'matte');
    rod(scene,cream,[side*3.94,.35,-5.3],[side*3.94,.35,4.96],.03,'matte');
  }
  for(const z of [-4.72,-2.3,0,2.32,4.74]){
    rod(scene,cream,[-4.23,.35,z],[4.23,.35,z],.032,'matte');
  }
  for(let i=0;i<12;i++){
    const x=i%2?-4.46:4.46,z=-5.8+Math.floor(i/2)*2.15;
    const bloom=star(scene,i%3?peach:raspberry,[x,.04,z],.22,'matte');bloom.rotation.x=-Math.PI/2;
  }
  sign(scene,'PLUSH ARCADE',[.1,4.28,-5.92],3.15,.69,'#623353','#fff1da');
  for(const x of [-2.58,2.58]){
    rod(scene,peach,[x,.16,-5.7],[x,3.88,-5.7],.10);
    star(scene,0xffde8e,[x,3.94,-5.7],.41);
  }
  rod(scene,peach,[-2.58,3.9,-5.7],[2.58,3.9,-5.7],.09);
  const basketR=.885;
  for(const basket of baskets){
    const {x,y,z,color,name}=basket;
    const support=rod(scene,navy,[x,.35,z-.29],[x,y-.17,z-.29],.075,'metal');
    support.castShadow=true;
    cylinder(scene,0xfda776,[x,.40,z-.29],.58,.16,'gloss');
    const lip=ring(scene,color,[x,y,z],basketR,.087,'gloss');lip.rotation.x=Math.PI/2;
    const rimLight=ring(scene,cream,[x,y+.045,z],basketR,.024,'gloss');rimLight.rotation.x=Math.PI/2;
    const lower=ring(scene,color,[x,y-.57,z],basketR*.59,.053);lower.rotation.x=Math.PI/2;
    cylinder(scene,color,[x,y-.58,z],basketR*.62,.10,'ceramic');
    for(let i=0;i<14;i++){
      const angle=i/14*Math.PI*2;
      const a=vec(Math.cos(angle)*basketR+x,y-.07,Math.sin(angle)*basketR+z);
      for(const delta of [-.24,.24]){
        const b=vec(Math.cos(angle+delta)*basketR*.61+x,y-.55,Math.sin(angle+delta)*basketR*.61+z);
        rod(scene,cream,a.toArray(),b.toArray(),.018);
      }
    }
    sign(scene,name.toUpperCase(),[x,y-.28,z+.81],1.40,.31,'#512c50','#fff1d6');
  }
  const arrow=star(scene,0xfff287,[0,3.4,0],.2);
  const pedestal=baseModel(scene,[0,.54,4.05],1.49,raspberry);
  cylinder(scene,cream,[0,.76,4.05],.62,.16,'ceramic');
  const launcher=ring(scene,peach,[0,.84,4.05],.51,.055);
  launcher.rotation.x=Math.PI/2;
  const plush=new T.Group();plush.scale.setScalar(1.11);scene.add(plush);
  ball(plush,0xffcf89,[0,-.04,0],[.45,.4,.44],'plush');
  ball(plush,0xffebb1,[0,-.035,.262],[.34,.28,.20],'plush');
  for(const side of [-1,1]){
    ball(plush,0xffc788,[side*.28,.283,.008],[.16,.26,.14],'plush').rotation.z=-side*.39;
    ball(plush,0xe898a9,[side*.30,.354,.089],[.081,.15,.065],'plush').rotation.z=-side*.39;
    ball(plush,navy,[side*.125,.026,.444],[.041,.052,.039],'gloss');
    ball(plush,raspberry,[side*.242,-.091,.425],[.055,.035,.029],'plush');
    ball(plush,0xffdd91,[side*.245,-.334,.115],[.18,.11,.15],'plush');
  }
  ball(plush,navy,[0,-.068,.456],[.045,.032,.029],'gloss');
  star(plush,0xe794bd,[.33,-.073,.23],.16,'plush').rotation.y=.61;

  const dots=Array.from({length:19},()=>ball(scene,0xfff0c5,[0,0,0],[.061,.061,.061],'gloss'));
  block(scene,navy,[0,.44,5.13],[4.8,.15,.36],'gloss');
  const chargeBar=block(scene,raspberry,[-2.34,.531,5.13],[.06,.09,.29],'gloss');
  const idealMark=block(scene,mint,[0,.57,5.13],[.36,.09,.37],'gloss');
  let index,hits,mode,charge,vel,spent,pointer,settle,previousPower,cleared;
  const [launchBtn]=options([{name:'Hold to bounce',action:()=>{}}]);
  launchBtn.addEventListener('pointerdown',event=>{
    event.preventDefault();
    launchBtn.setPointerCapture(event.pointerId);
    audio.wake();begin(event.pointerId);
  });
  launchBtn.addEventListener('pointerup',event=>fire(event.pointerId));
  launchBtn.addEventListener('pointercancel',cancel);
  launchBtn.addEventListener('keydown',event=>{
    if(event.key===' '||event.key==='Enter'){event.preventDefault();if(!event.repeat){audio.wake();begin('keyboard');}}
  });
  launchBtn.addEventListener('keyup',event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();fire('keyboard');}});
  function target(){return baskets[order[Math.min(index,order.length-1)]];}
  function prime(){
    const basket=target();
    const t=(start.z-basket.z)/speed;
    return {t,vy:(basket.y+.18-start.y+down*.5*t*t)/t,vx:basket.x/t};
  }
  function idealPower(){return T.MathUtils.clamp((prime().vy-2.92)/5.35,0,1);}
  function aimText(){
    return 'Hold, then release in the mint zone. Aim for '+target().name+'.';
  }
  function setBoard(){
    idealMark.position.x=-2.28+idealPower()*4.56;
    arrow.position.set(target().x,target().y+.66,target().z);
    hint(aimText());
    launchBtn.textContent='Hold to bounce';launchBtn.disabled=false;
  }
  function reset(){
    index=0;hits=0;mode='ready';charge=0;vel=vec();spent=0;pointer=null;settle=0;previousPower=0;cleared=false;
    plush.position.copy(start);plush.rotation.set(0,0,0);
    score('0 / 8 baskets',0);setBoard();
  }
  function begin(id){
    if(mode!=='ready')return;
    mode='charge';charge=0;pointer=id;
    audio.cue('charge');launchBtn.textContent='Release to bounce';
  }
  function fire(id){
    if(mode!=='charge'||id!==pointer)return;
    pointer=null;previousPower=charge;
    vel=vec(prime().vx,2.92+5.35*charge,-speed);
    spent=0;mode='flight';audio.cue('bounce');launchBtn.textContent='In the air…';launchBtn.disabled=true;
  }
  function cancel(){
    if(mode!=='charge')return;
    charge=0;mode='ready';pointer=null;launchBtn.textContent='Hold to bounce';
  }
  function finish(hit){
    if(hit){
      hits++;cleared=true;puff(plush.position.toArray(),target().color,22);
      notice(hits%3===0?'Dunk streak!':'Nice dunk!');
    }else{
      cleared=false;puff(plush.position.toArray(),cream,7);
      notice(previousPower<idealPower()?'Too short!':'Too far!',.95);
    }
    audio.cue(hit?'good':'bad',T.MathUtils.clamp(plush.position.x/4,-.8,.8));
    index++;score(hits+' / 8 baskets',index/order.length);mode='rest';settle=hit?.72:.94;
  }
  return {
    reset,down(event){begin(event.pointerId);},up(event){fire(event.pointerId);},cancel,
    key(event){if(event.key===' '){event.preventDefault();audio.wake();if(mode==='ready')begin('keyboard');else fire('keyboard');}},
    frame(dt,time){
      arrow.position.y=target().y+.64+.10*Math.sin(time*5.5);
      arrow.rotation.y=time*1.5;
      if(mode==='charge')charge=Math.min(1,charge+dt/runtime);
      const value=mode==='charge'?charge:mode==='flight'?previousPower:0;
      chargeBar.scale.x=Math.max(.01,4.56*value);chargeBar.position.x=-2.28+chargeBar.scale.x/2;
      pedestal.position.y=.54-(mode==='charge'?charge*.14:0);
      if(mode==='ready'||mode==='charge'){
        plush.position.copy(start);plush.position.y+=mode==='ready'?Math.sin(time*4)*.035:-charge*.13;
        plush.rotation.y=Math.sin(time*2)*.18;
      }
      for(const [i,dot] of dots.entries()){
        const t=(i+1)*.077;
        const y=start.y+(2.92+5.35*charge)*t-down*.5*t*t;
        dot.position.set(prime().vx*t,y,start.z-speed*t);
        dot.visible=mode==='charge'&&y>.42;
      }
      if(mode==='flight'){
        const basket=target(), previous=plush.position.y;
        spent+=dt;vel.y-=down*dt;plush.position.addScaledVector(vel,dt);
        plush.rotation.x+=dt*7;plush.rotation.z+=dt*2.6;
        const y=basket.y+.19;
        if(previous>=y&&plush.position.y<=y&&vel.y<0){
          const distance=Math.hypot(plush.position.x-basket.x,plush.position.z-basket.z);
          if(distance<.65){finish(true);return;}
          if(distance<1.25){vel.y=1.8;vel.z*=.68;audio.cue('drop');}
        }
        if(plush.position.y<.7||spent>2.6){plush.position.y=Math.max(.68,plush.position.y);finish(false);}
      }
      if(mode==='rest'){
        if(cleared)plush.position.y=Math.max(.47,plush.position.y-dt*.9);
        settle-=dt;
        if(settle<=0){
          if(index===order.length){
            end(hits===8?'Perfect plush party!':hits>=5?'You made the team!':'So close!',hits+' of 8 baskets. Score at least 5 for a party win.',hits>=5);return;
          }
          mode='ready';charge=0;setBoard();
        }
      }
    }
  };
});
