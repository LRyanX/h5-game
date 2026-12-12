import {T,vec,part,block,ball,cylinder,ring,rod,sign,star,openGame,loadKitModel} from './shared/game.js';

const colors=[0xff4c86,0xffc54a,0x47cbdc], names=['Berry','Lemon','Blue'];
const slots=[-2.8,0,2.8];
const course=[1,0,2,0,1,2,2,1,0,1,2,0];
const [marble,funnel]=await Promise.all([
  loadKitModel('marble/marble-high'),loadKitModel('marble/funnel'),
]);
const golden=0xffb53f, cream=0xffeadb, pink=0xf787b4, plum=0x81466c;

openGame({id:'candy-chute-club',background:0xffccd9,bounce:0xc178bb,floor:0xffbed6,camera:[.15,13.4,14.7],aim:[0,1.9,.45],height:16.4,width:9.4}, ({scene,score,hint,notice,puff,audio,options,end})=>{
  cylinder(scene,0xe66098,[0,.13,0],4.92,.38,'gloss');
  cylinder(scene,cream,[0,.37,0],4.75,.24,'ceramic');
  for(let i=0;i<14;i++){
    const x=-4.1+(i%7)*1.34,z=i<7?-5.9:5.8;
    const dot=star(scene,i%2?0xfff0d7:0xf490b8,[x,.01,z],.18,'matte');dot.rotation.x=-Math.PI/2;
  }
  for(const x of [-2.3,2.3]){
    rod(scene,plum,[x,.5,-2.7],[x,4.83,-2.7],.13,'metal');
    rod(scene,pink,[x,.5,-3.55],[x,2.7,-1.65],.12);
    ball(scene,golden,[x,4.95,-2.7],[.28,.28,.28],'gloss');
  }
  rod(scene,pink,[-2.32,4.77,-2.7],[2.32,4.77,-2.7],.12);
  sign(scene,'SWEET SORT',[0,5.42,-2.77],3.35,.78,'#572048','#fff3cf');

  function candy(parent,key,at,size=1){
    if(key===0) return star(parent,colors[key],at,.46*size);
    if(key===1) return marble(parent,at,.81*size,colors[key]);
    const shape=ring(parent,colors[key],at,.275*size,.12*size,'gloss');
    shape.rotation.x=.22;return shape;
  }
  function tray(color,at){
    const box=new T.Group();box.position.set(...at);scene.add(box);
    block(box,color,[0,.04,0],[2.53,.23,2.07],'gloss');
    block(box,color,[0,.40,-.95],[2.53,.79,.17],'gloss');
    block(box,color,[0,.36,.96],[2.53,.55,.17],'gloss');
    for(const x of [-1.18,1.18]) block(box,color,[x,.42,0],[.17,.78,1.99],'gloss');
    rod(box,cream,[-1.23,.68,1.05],[1.23,.68,1.05],.038);
    return box;
  }
  const bins=slots.map((x,i)=>tray(colors[i],[x,.51,3.21]));
  bins.forEach((bin,i)=>{
    candy(bin,i,[0,.41,1.08],.62);
    sign(bin,names[i].toUpperCase(),[0,.22,1.05],1.41,.26,'#51274a','#fff5e4');
  });
  const inlet=new T.Group();scene.add(inlet);
  funnel(inlet,[0,4.66,-4],1.70,0xf4519b).rotation.y=Math.PI/2;
  const inletTrim=ring(inlet,cream,[0,4.89,-4],.74,.072,'gloss');
  inletTrim.rotation.x=-Math.PI/2;
  const start=vec(0,4.63,-3.85), joint=vec(0,3.80,-1.83), exitZ=1.55;
  function segment(parent,p,q,width,faceColor,trimColor){
    const beam=new T.Group();parent.add(beam);
    const deck=block(beam,faceColor,[0,-.12,0],[width,.22,1],'gloss');
    const rails=[-1,1].map(side=>block(beam,trimColor,[side*width*.47,.13,0],[.112,.22,1.04],'gloss'));
    function place(destination){
      const direction=destination.clone().sub(p);
      beam.position.copy(p).addScaledVector(direction,.5);
      beam.quaternion.setFromUnitVectors(vec(0,0,1),direction.clone().normalize());
      deck.scale.z=direction.length();
      for(const rail of rails)rail.scale.z=direction.length();
    }
    place(q);return place;
  }
  segment(scene,start,joint,1.14,cream,pink);
  const steer=segment(scene,joint,vec(0,2.45,exitZ),1.28,golden,cream);
  cylinder(scene,plum,[0,.67,-1.83],.37,.52,'metal');
  rod(scene,plum,[0,.73,-1.83],[0,3.57,-1.83],.115,'metal');
  const hinge=ball(scene,pink,[0,3.70,-1.87],[.3,.3,.3],'gloss');
  const stackGroup=new T.Group();scene.add(stackGroup);
  let active,index,caught,selected,actual,drag,wait,finished;
  const buttons=options(names.map((name,i)=>({name,action:()=>aim(i)})));
  function aim(i){
    if(finished)return;
    if(i!==selected)audio.cue('move',(i-1)*.55);
    selected=i;
    buttons.forEach((btn,n)=>btn.setAttribute('aria-pressed',n===i));
    if(active?.stage==='ready')active.stage='ramp';
    if(active)hint('Match the '+names[active.key]+' candy to its bin.');
  }
  function spawn(){
    const key=course[index];
    const shell=new T.Group();shell.position.copy(start);shell.position.y+=.41;scene.add(shell);
    const toy=candy(shell,key,[0,0,0]);
    active={shell,toy,key,age:0,stage:index===0?'ready':'ramp',velocity:vec()};
    if(index>0)hint('Match the '+names[key]+' candy to its bin.');
  }
  function reset(){
    active?.shell.removeFromParent();stackGroup.clear();
    finished=false;index=0;caught=0;selected=1;actual=0;drag=null;wait=0;
    buttons.forEach((btn,n)=>btn.setAttribute('aria-pressed',n===1));
    score('0 / 12',0);hint('Drag the golden chute or tap a bin.');
    spawn();
  }
  function route(x){
    const rect=buttons[0].closest('main').getBoundingClientRect();
    return T.MathUtils.clamp(Math.floor((x-rect.left)/rect.width*3),0,2);
  }
  function finishCandy(){
    const {shell,key}=active;
    const lane=slots.findIndex(x=>Math.abs(x-shell.position.x)<1.26);
    const hit=lane===key;
    if(hit){
      caught++;
      const bin=slots[lane];
      const stack=candy(stackGroup,key,[bin+(caught%3-1)*.49,.86,3.0+(caught%2)*.45],.71);
      stack.rotation.y=caught*1.37;
      notice(caught===index+1&&caught%3===0?'Sweet streak!':'Sweet!');
    }else{notice(lane<0?'Missed the bin!':'Wrong bin!',.9);}
    audio.cue(hit?'good':'bad',T.MathUtils.clamp(shell.position.x/4,-.8,.8));
    puff(shell.position.toArray(),hit?colors[key]:0xfff4d4,hit?17:8);
    shell.removeFromParent();
    active=null;
    index++;
    wait=.58;
    score(caught+' / 12',index/course.length);
  }
  return {
    reset,
    down(event){drag=event.pointerId;aim(route(event.clientX));},
    move(event){if(drag===event.pointerId)aim(route(event.clientX));},
    up(){drag=null;},cancel(){drag=null;},
    key(event){
      const i={ArrowLeft:0,ArrowDown:1,ArrowRight:2}[event.key];
      if(i!==undefined){event.preventDefault();aim(i);}
    },
    frame(dt,time){
      actual=T.MathUtils.damp(actual,slots[selected],14,dt);
      const lip=vec(actual,2.45,exitZ);
      steer(lip);
      hinge.scale.setScalar(.30+.018*Math.sin(time*5));
      if(!active){
        wait-=dt;
        if(wait>0)return;
        if(index===course.length){
          finished=true;const clear=caught>=9;
          end(caught===12?'Perfect candy run!':clear?'Sweet delivery!':'Try another batch!',caught+' of 12 candies sorted. Aim for at least 9.',clear);
        }else spawn();
        return;
      }
      const {shell,toy}=active;
      if(active.stage==='ready'){
        toy.rotation.y+=dt*1.5;
        return;
      }
      active.age+=dt;
      if(active.stage==='ramp'){
        shell.position.lerpVectors(start,joint,Math.min(1,active.age/.95));shell.position.y+=.38;
        if(active.age>=.95){active.stage='gate';active.age=0;audio.cue('drop');}
      }else if(active.stage==='gate'){
        shell.position.lerpVectors(joint,lip,Math.min(1,active.age/1.18));shell.position.y+=.38;
        if(active.age>=1.18){
          active.stage='fall';active.age=0;active.velocity.set(0,.06,2.45);audio.cue('drop',actual/4);
        }
      }else{
        active.velocity.y-=9.8*dt;shell.position.addScaledVector(active.velocity,dt);
        if(shell.position.y<.99){finishCandy();return;}
      }
      toy.rotation.x-=dt*5.8;toy.rotation.y+=dt*.62;
    }
  };
});
