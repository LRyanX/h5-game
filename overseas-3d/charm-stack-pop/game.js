import {T,vec,part,block,ball,cylinder,ring,rod,sign,star,openGame,loadKitModel} from './shared/game.js';

const lavender=0xbf94ff,yellow=0xffcb54,aqua=0x55dfc6,navy=0x594579,white=0xfff8dd;
const capModel=await loadKitModel('brick/round-hq-plate-1x1-round');
const shellColors=[0x5bd3f7,0xc48bff,0xff85a9];
const charmColors=[0xffd365,0x87fee5,0xfffae5];

openGame({id:'charm-stack-pop',background:0xcdbffd,bounce:0xad85d1,floor:0xbfa9f0,camera:[1.34,8.9,14.0],aim:[0,3.12,0],height:12.7,width:8.5},({scene,camera,score,hint,notice,puff,audio,options,end,pins,project})=>{
  cylinder(scene,0x795bc8,[0,.18,0],3.18,.42,'gloss',3.27);
  cylinder(scene,aqua,[0,.48,0],3.03,.21,'gloss');
  cylinder(scene,0xfff3e8,[0,.62,0],2.89,.11);
  const sorter=new T.Group();scene.add(sorter);
  cylinder(sorter,navy,[0,.8,0],.9,.4,'metal',1.15);
  cylinder(sorter,0x9d7deb,[0,3.45,0],.17,5.35,'metal');
  for(const x of [-3.35,3.35]){
    const arch=new T.Group();arch.position.set(x,0,-1.9);scene.add(arch);
    rod(arch,0xf5ebff,[0,.11,0],[0,4.45,0],.09);
    const top=star(arch,yellow,[0,4.43,0],.38);top.rotation.y=x>0?.42:-.42;
    cylinder(arch,0x9993d6,[0,.10,0],.37,.18);
  }
  const rackTop=sign(scene,'CHARM MACHINE',[0,6.6,-1.7],3.46,.66,'#493569','#fff4fa');rackTop.rotation.y=.10;
  for(let i=0;i<13;i++){
    const angle=i/13*Math.PI*2;
    const dot=ring(scene,i%2?0xf0a5de:0xa796e0,[Math.sin(angle)*4.1,.009,Math.cos(angle)*4.2],.085,.028,'matte');
    dot.rotation.x=-Math.PI/2;
  }
  const layers=[];
  const order=[2,1,0];
  const shelfHeight=[1.49,3.08,4.66];
  for(let n=0;n<3;n++){
    const h=shelfHeight[n],color=shellColors[n],r=1.65-n*.10;
    cylinder(sorter,n===0?0xffd86f:aqua,[0,h-.69,0],r+.08,.15,'gloss');
    const cover=new T.Group();cover.position.y=h;sorter.add(cover);
    const pieces=[];
    for(let half=0;half<2;half++){
      const wing=new T.Group();cover.add(wing);
      const angle=half*Math.PI;
      const shell=part(wing,new T.CylinderGeometry(r,r,1.34,45,1,true,angle,Math.PI),color,[0,0,0],[1,1,1],'gloss');
      shell.material=shell.material.clone();shell.material.side=T.DoubleSide;
      const top=part(wing,new T.CylinderGeometry(r+.065,r+.065,.14,45,1,false,angle,Math.PI),white,[0,.71,0],[1,1,1],'gloss');
      top.material=top.material.clone();top.material.side=T.DoubleSide;
      part(wing,new T.CylinderGeometry(r+.06,r+.06,.11,45,1,true,angle,Math.PI),white,[0,-.65,0],[1,1,1],'gloss');
      pieces.push(wing);
    }
    const charm=new T.Group();charm.position.y=h;sorter.add(charm);
    const loop=ring(charm,yellow,[0,.46,-.03],.15,.045,'metal');
    loop.rotation.y=.3;
    if(n===0)star(charm,charmColors[n],[0,-.04,0],.52);
    if(n===1){
      const bow=ball(charm,charmColors[n],[0,0,0],[.20,.19,.13],'gloss');
      for(const side of [-1,1]){
        const petal=ball(charm,charmColors[n],[side*.35,.03,0],[.31,.23,.135],'gloss');
        petal.rotation.z=side*.28;
      }
      bow.material=bow.material.clone();bow.material.color.setHex(0xcef9ff);
    }
    if(n===2){
      ball(charm,charmColors[n],[0,-.06,0],[.47,.36,.23],'gloss');
      for(const side of [-1,1]){
        ball(charm,0xfbdfeb,[side*.26,.19,.02],[.17,.21,.15],'gloss');
        ball(charm,navy,[side*.15,-.025,.217],[.039,.05,.035]);
      }
      ball(charm,0xf2a7c9,[0,-.15,.22],[.06,.046,.033]);
    }
    const pinsAt=[-.73,.63,Math.PI].map((az,i)=>{
      const knob=new T.Group();knob.rotation.y=az;cover.add(knob);
      const cap=capModel(knob,[0,0,r+.09],.57,yellow,'metal');cap.rotation.x=Math.PI/2;
      rod(knob,navy,[-.105,0,r+.228],[.105,0,r+.228],.025);
      const button=document.createElement('button');button.className='pin';button.type='button';
      button.setAttribute('aria-label','Pop layer '+(n+1)+' clip '+(i+1));button.hidden=true;
      button.addEventListener('click',()=>{audio.wake();pop(n,i);});
      pins.append(button);
      return {az,knob,cap,button,removed:false};
    });
    layers.push({h,r,cover,pieces,pins:pinsAt,charm,fall:-1});
  }
  let partition,found,turn,target,drag,dragX,delay,finale;
  const orbit=options([{name:'Turn left',action:()=>rotate(.93)},{name:'Turn right',action:()=>rotate(-.93)}]);
  function rotate(by){target+=by;audio.cue('move');}
  function reset(){
    partition=0;found=0;turn=0;target=0;drag=null;delay=0;finale=false;
    sorter.rotation.y=0;
    for(const layer of layers){
      layer.cover.visible=true;layer.cover.position.y=layer.h;layer.cover.rotation.set(0,0,0);
      layer.charm.position.set(0,layer.h,0);layer.charm.rotation.set(0,0,0);
      layer.charm.visible=false;
      layer.fall=-1;
      for(const piece of layer.pieces){piece.position.set(0,0,0);piece.rotation.set(0,0,0);}
      for(const pin of layer.pins){pin.knob.visible=true;pin.removed=false;pin.button.hidden=true;}
    }
    score('0 / 3 charms',0);hint('Tap a glowing clip. Swipe to turn the tower.');
    orbit.forEach(btn=>btn.disabled=false);
  }
  function pop(n,i){
    if(order[partition]!==n||delay>0)return;
    const layer=layers[n],pin=layer.pins[i];
    if(pin.removed||pin.button.hidden)return;
    pin.removed=true;pin.knob.visible=false;pin.button.hidden=true;
    const world=pin.cap.getWorldPosition(vec());
    puff(world.toArray(),yellow,10);
    audio.cue('click',world.x/2.8);
    if(layer.pins.every(item=>item.removed)){
      layer.fall=0;layer.charm.visible=true;found++;
      delay=1.05;
      notice(['','First charm!','Two charms!','Full collection!'][found],1.15);
      score(found+' / 3 charms',found/3);
      hint('Watch your charm pop out!');
      audio.cue('good');
    }else{
      hint('Find the rest of the clips. Swipe to turn.');
    }
  }
  function placePins(){
    sorter.updateMatrixWorld(true);
    const front=Math.atan2(camera.position.x-sorter.position.x,camera.position.z-sorter.position.z);
    layers.forEach((layer,n)=>layer.pins.forEach(pin=>{
      const visible=partition<3&&order[partition]===n&&delay<=0&&!pin.removed&&Math.cos(pin.az+turn-front)>.33;
      pin.button.hidden=!visible;
      if(visible){
        const point=project(pin.cap.getWorldPosition(vec()));
        pin.button.style.left=point.x+'px';pin.button.style.top=point.y+'px';
      }
    }));
  }
  return {
    reset,
    down(event){drag=event.pointerId;dragX=event.clientX;},
    move(event){if(drag===event.pointerId){target+=(event.clientX-dragX)*.014;dragX=event.clientX;}},
    up(){drag=null;},cancel(){drag=null;},
    key(event){
      if(event.key==='ArrowLeft')rotate(.93);
      if(event.key==='ArrowRight')rotate(-.93);
      if(event.key===' '){event.preventDefault();pins.querySelector('button:not([hidden])')?.click();}
    },
    frame(dt,time){
      turn=T.MathUtils.damp(turn,target,12,dt);sorter.rotation.y=turn;
      for(const layer of layers){
        if(layer.fall<0)continue;
        layer.fall=Math.min(1.3,layer.fall+dt);
        const u=layer.fall;
        for(const [i,piece] of layer.pieces.entries()){
          const side=i===0?1:-1;
          piece.position.x=side*u*2.55;piece.position.y=-u*u*3.4;
          piece.rotation.z=side*u*2.3;piece.rotation.y=side*u*.9;
        }
        layer.cover.visible=u<.8;
        layer.charm.position.y=layer.h+Math.sin(Math.min(u,1)*Math.PI)*1.15;
        layer.charm.rotation.y=u*5+time*.5;
      }
      if(delay>0){
        delay-=dt;
        if(delay<=0){
          if(!finale){
            partition++;
            if(partition>=3){finale=true;delay=.42;orbit.forEach(btn=>btn.disabled=true);}
            else hint('A new layer is ready. Pop its clips!');
          }
        }
      }
      if(finale&&delay<=0){
        puff([0,3.1,0],aqua,29);
        end('Charm collection complete!',found+' of 3 charms found. Play again to pop the whole tower.',true);
      }
      placePins();
    }
  };
});
