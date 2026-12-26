sky('#ffb28b','#fff2be');view(0,2.95,13,2.5)
const flavors=['Matcha','Strawberry','Honey','Taro','Milk'],colors=[0x78c867,0xff6386,0xf59c27,0x9f77ee,cream]
let order=saved,step=0,base=.46,volume=.46,wanted,flow=0,pouring=false,fall=[],layer,delay=0,layers=[],combo=0
round(scene,0xa55344,0,-.3,0,11,.56,6);round(scene,0xffd69e,0,-.06,0,11,.16,6)
for(let i=-6;i<=6;i++){box(scene,i%2?0xffad9b:cream,i*.74,6.21,-3,.75,2,1);ball(scene,i%2?0xffad9b:cream,i*.74,5.2,-3,.38,.34,.51)}
for(let j=0;j<2;j++){box(scene,wood,0,.53+j*2.52,-3,10,.14,.9);for(let k=-4;k<5;k++){let x=k*1.04;round(scene,colors[(k+5+j)%5],x,1.1+j*2.52,-3,.75,1,.61);disc(scene,white,x,1.61+j*2.52,-3,.4,.14);ball(scene,white,x,1.15+j*2.52,-2.7,.23,.24,.03)}}
disc(scene,pink,0,.07,0,1.75,.14)
let cup=disc(scene,white,0,1.99,0,1.38,3.7);cup.material=new T.MeshPhysicalMaterial({color:0xe5feff,opacity:.16,transparent:true,roughness:.13,depthWrite:false});cup.castShadow=false
for(let h of [.19,3.84])mesh(scene,new T.TorusGeometry(1.38,.048,10,64),white,0,h,0).rotation.x=pi/2
for(let i=0;i<48;i++){let a=i*2.4;ball(scene,ink,Math.cos(a)*(i<25?1.14:.83),.28+R()*.22,Math.sin(a)*(i<25?1.14:.83),.167)}
for(let j=0;j<16;j++)box(scene,ink,1.08,.45+j*.21,.94,j%5?.19:.36,.026,.033)
let nozzle=disc(scene,pink,0,5.46,0,.57,1.13);disc(scene,ink,0,4.86,0,.35,.23)
let line=mesh(scene,new T.TorusGeometry(1.44,.035,10,64),ink);line.rotation.x=pi/2
for(let k of [-1,1])mesh(line,new T.ConeGeometry(.13,.3,4),ink,k*1.72,0,0).rotation.z=k*pi/2
let sticker=ball(scene,white,-.25,1.29,1.38,.64,.6,.073);let logo=group(scene,-.25,1.32,1.46);face(logo,0,0,.8)
let orders=[[0,4],[1,2],[3,1,4],[2,0,3],[1,3,0,4]]
function prep(){
let arr=orders[order],id=arr[step];wanted=.46+(step+1)*3.02/arr.length+(step===0?.11:0)
line.position.y=wanted;layer=disc(scene,colors[id],0,base,0,1.32,.01);layers.push(layer);nozzle.material=layer.material
stat('Order '+(order+1)+' / 5  •  '+flavors[id],(order+step/arr.length)/5);hint('Hold to pour • Stop just below the line')
controls(['Hold for '+flavors[id]],()=>{},0)
let b=$('actions').firstChild;b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);start()};b.onpointerup=b.onpointercancel=stop}
function start(){if(!delay){pouring=true;tone(250,490)}}
function stop(){pouring=false}
down=start;up=stop;cv.addEventListener('pointercancel',stop)
let sequence=0
function reset(){layers.forEach(m=>scene.remove(m));layers=[];base=volume=.46;step=0;prep()}
prep()
tick=dt=>{
if(delay){delay-=dt;if(delay<=0){delay=0;reset()}return}
flow=mix(flow,pouring?1:0,Math.min(1,dt*18));sequence+=dt
if(flow>.055){let amount=flow*dt*(.81+.093*order);let drop=ball(scene,white,Math.sin(time*13)*.04,4.76,0,.14+.05*flow,.26,.15);drop.material=layer.material;fall.push({drop,amount,v:8});if(sequence>.121){sequence=0;tone(295+volume*100,650+volume*105,.13,.074)}}
for(let m of [...fall]){m.v+=dt*19;m.drop.position.y-=dt*m.v;if(m.drop.position.y<=volume+.07){volume+=m.amount;scene.remove(m.drop);fall.splice(fall.indexOf(m),1)}}
layer.scale.y=Math.max(.01,volume-base);layer.position.y=(volume+base)/2
if(volume>wanted+.27){pouring=false;flow=0;fall.forEach(m=>scene.remove(m.drop));fall=[];delay=1.2;note('Overflow! Pour a bit less');tone(390,87,.44);combo=0;return}
if(!pouring&&flow<=.055&&!fall.length&&volume>=wanted-.21){let perfect=Math.abs(wanted-volume)<.095;combo=perfect?combo+1:0;burst(V(0,volume,0),gold,19);hit(combo);note(perfect?'Perfect ×'+combo:'Nice pour!');base=volume
if(++step===orders[order].length){save(++order);if(order===5)return end('Rush complete!','Five drinks served.');note('Order served!');delay=.95}else prep()}
}
