const tip=$('#hint'),defaultHint=tip.textContent
const texCanvas=document.createElement('canvas');texCanvas.width=640;texCanvas.height=1240
const g=texCanvas.getContext('2d'),tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
function slab(w,h,r,depth,c,z){
 let s=new T.Shape(),x=-w/2,y=-h/2
 s.moveTo(x+r,y);s.lineTo(-x-r,y);s.quadraticCurveTo(-x,y,-x,y+r);s.lineTo(-x,-y-r);s.quadraticCurveTo(-x,-y,-x-r,-y);s.lineTo(x+r,-y);s.quadraticCurveTo(x,-y,x,-y-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y)
 return add(new T.ExtrudeGeometry(s,{depth,bevelSize:.058,bevelThickness:.055,bevelSegments:4}),c,0,0,z,1,1,1,rig,.53)
}
slab(6.7,12.72,.72,.56,accent,-.28);slab(6.54,12.56,.58,.05,0x111023,.29)
const panel=new T.Mesh(new T.PlaneGeometry(6.4,12.4),new T.MeshBasicMaterial({map:tex,transparent:true}));panel.position.z=.41;rig.add(panel)
const rearCanvas=document.createElement('canvas');rearCanvas.width=640;rearCanvas.height=1240
const rearMap=new T.CanvasTexture(rearCanvas);rearMap.colorSpace=T.SRGBColorSpace
const rear=new T.Mesh(panel.geometry,new T.MeshBasicMaterial({map:rearMap,transparent:true}));rear.rotation.y=pi;rear.position.z=-.36;rig.add(rear)
for(let j=0;j<2;j++){let lens=add(disc,0x211c35,2.1,4.92-j*1.19,-.48,.55,.29,.55);lens.rotation.x=pi/2;add(ball,0x587aba,2.22,5.07-j*1.19,-.65,.145,.145,.05)}
for(let j=0;j<3;j++)add(box,accent,j===2?3.44:-3.44,3.15-j*1.38,0,.13,1.03,.28,rig,.46)
let level=1,clears=0,open=false,back=false,shake=0,glow=0,target=0,busy=0,rx=0,ry=0,seed=0,app=-1
let seq=[],input=[],tiles=[],dials=[],watch=0,beat=-1,flash=-1,reveal=0,tracing=false,last=0,dirty=true
const palette=['#ec659a','#18b9ad','#9574f7','#ff8553','#43ad97'],base=palette[id]
const grid=(i,gap=169)=>[320+(i%3-1)*gap,690+(Math.floor(i/3)-1)*gap]
const dist=(x,y,p)=>Math.hypot(x-p[0],y-p[1])
function rect(x,y,w,h,r,c,ctx=g){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function circle(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
function label(s,x,y,size,c='#fff',ctx=g){ctx.font='800 '+size+'px system-ui';ctx.fillStyle=c;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,x,y)}
function line(a,b,c,w=13){g.strokeStyle=c;g.lineCap='round';g.lineWidth=w;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()}
function pulse(type=0){
 if(effects)navigator.vibrate?.([[14,20,8],[24],[12,16,12],[9,12,20],[32],[44,48,44],[20,24,32,25,66]][type])
 if(type===5){shake=.24;ping(170,.29,0,52,'triangle')}
 else if(type===6){glow=1;[392,494,587,784,988].forEach((f,j)=>ping(f,.49,j*.063));ping(155,.31,0,47)}
 else{ping([455,250,610,350,840][type]+input.length*66,.16,0,730,'triangle');glow=.12}
 dirty=true
}
function code(){return seq.join(' ')}
function paintBack(){
 let c=rearCanvas.getContext('2d');c.clearRect(0,0,640,1240)
 rect(0,0,640,1240,59,base,c)
 for(let i=0;i<11;i++)rect(30+i*48,350+sin(i)*64,32,220,16,'#ffffff30',c)
 label('POCKET   /   0'+(id+1),320,666,36,'white',c)
 label(id===4?'KEY   '+code():'Made of stardust',320,799,id===4?50:32,'#141124',c);rearMap.needsUpdate=true
}
function reset(again=false){
 open=false;app=-1;input=[];target=0;back=false;tracing=false;reveal=0;glow=0
 $('#flip').textContent='Flip phone';$('#help').textContent='Hint';$('#reset').textContent='Restart';tip.textContent=defaultHint
 if(!again){
 seed++;seq=[]
 if(id===0)seq=[[0,1,4,7],[6,3,4,5,2],[1,0,3,6,7,8],[2,4,6,3,0,1,5],[0,4,2,1,3,7,5,8]][level-1]
 if(id===2||id===4)for(let i=0;i<3+Math.min(3,level-1);i++)seq.push(Math.floor(Math.random()*(id===2?4:10)))
 }
 dials=Array.from({length:3},(_,j)=>(j+level*2)%7+1)
 tiles=[1,2,3,4,5,6,7,8,0]
 let prev=-1
 for(let j=0;j<4+level*3;j++){let pos=tiles.indexOf(0),moves=tiles.map((_,i)=>i).filter(i=>i!==prev&&dist(...grid(i),grid(pos))<171&&i!==pos);let q=moves[(seed*5+j*3+level)%moves.length];tiles[pos]=tiles[q];tiles[q]=0;prev=pos}
 if(tiles.join('')==='123456780')tiles.splice(7,2,0,8)
 if(id===2){watch=-.62;beat=-1;flash=-1;tip.textContent='Watch the lights'}
 paintBack();dirty=true
}
function done(){open=true;clears=Math.max(clears,level);app=-1;pulse(6);$('#help').textContent=level===5?'Play again':'Next lock';$('#reset').textContent='Relock';tip.textContent=level===5?'All five locks open!':'Unlocked • Tap an app'}
function fail(){pulse(5);tip.textContent='Not quite • Try again';input=[];tracing=false;if(id===2){watch=-.6;beat=-1;flash=-1}}
function pressNumber(n){
 if(n!==seq[input.length]&&id!==4)return fail()
 input.push(n);pulse(id)
 if(input.length===seq.length){if(code()===input.join(' '))done();else fail()}
}
function paint(){
 dirty=false;g.clearRect(0,0,640,1240);g.save();g.beginPath();g.roundRect(0,0,640,1240,53);g.clip()
 let grad=g.createLinearGradient(30,0,560,1210);grad.addColorStop(0,base);grad.addColorStop(.49,'#231b40');grad.addColorStop(1,'#0b0e23');g.fillStyle=grad;g.fillRect(0,0,640,1240)
 for(let i=0;i<7;i++)circle(90*i,95+cos(i*3)*100,98,'#ffffff0c')
 rect(218,22,204,48,30,'#0a0819');circle(394,46,9,'#433c59')
 label('L0'+level,91,53,26);label('••••  98%',518,53,24)
 label(open?'Unlocked':new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false}),320,195,91)
 label(open?'STAGE '+level+'  /  5':[ 'TRACE THE PATH','TAP THE RINGS','LIGHT MEMORY','ORDER 1 TO 8','ENTER THE KEY'][id],320,295,30,accent)
 if(open){
 for(let i=0;i<3;i++){let x=140+180*i;rect(x-68,406,136,136,35,[base,'#7062d3','#11887f'][i]);label(['♫','★','✉'][i],x,475,68);label(['Beats','Stars','Notes'][i],x,587,27)}
 if(app<0){label('♥',320,802,170,accent);label('Home sweet home',320,978,33)}
 else if(app===0){for(let j=0;j<14;j++){let h=60+124*Math.abs(sin(last*.004+j));rect(76+j*35,882-h/2,22,h,10,accent)}label('Tap to play a chord',320,1070,26)}
 else if(app===1){for(let i=0;i<22;i++)label('✦',90+(i*77)%460,849+sin(i*75+last*.001)*144,19+i%5*8,accent)}
 else{rect(54,698,532,356,31,'#fffbe9');label(['Fresh start.','You found the rhythm.','Keep that spark.','Almost there!','Five down. You did it!'][level-1],320,860,34,'#271c38')}
 }else if(id===0){
 label(seq.map(x=>x+1).join(' › '),320,388,35)
 for(let j=1;j<input.length;j++)line(grid(input[j-1]),grid(input[j]),accent)
 if(reveal>0)for(let i=1;i<seq.length;i++)line(grid(seq[i-1]),grid(seq[i]),'#ffffff70',6)
 for(let i=0;i<9;i++){let [x,y]=grid(i),lit=input.includes(i);circle(x,y,55,lit?accent:'#ffffff28');label(i+1,x,y,42,lit?'#20182a':'white')}
 }else if(id===1){
 for(let i=2;i>=0;i--){let r=76+84*i,a=dials[i]*pi/4;circle(320,690,r+36,'#ffffff31');circle(320,690,r+31,'#211d3c')
 for(let j=0;j<8;j++)circle(320+sin(j*pi/4)*r,690-cos(j*pi/4)*r,7,'#ffffff69')
 circle(320+sin(a)*r,690-cos(a)*r,28,dials[i]?accent:'#55ff89')}
 label('▼',320,377,42);label('✦',320,690,43,accent)
 }else if(id===2){
 label(watch<seq.length?'WATCH':'YOUR TURN',320,387,35)
 for(let j=0;j<4;j++){let x=107+j%2*222,y=467+Math.floor(j/2)*222;rect(x,y,205,205,45,flash===j?'#fff':['#e5578d','#379cc7','#31b897','#c48931'][j]);label(['✦','▲','●','♥'][j],x+103,y+104,68,flash===j?'#20182a':'white')}
 }else if(id===3){
 tiles.forEach((n,i)=>{if(n){let [x,y]=grid(i);rect(x-77,y-77,154,154,25,n===i+1?accent:base);label(n,x,y,61,n===i+1?'#1a1731':'white')}})
 }else{
 label(reveal>0?code():'● '.repeat(input.length)+'_ '.repeat(seq.length-input.length),320,382,43)
 for(let i=0;i<10;i++){let [x,y]=grid(i===9?10:i,144);circle(x,y-66,57,'#ffffff29');label((i+1)%10,x,y-66,43)}
 }
 if(!open)label(id===1?dials.filter(n=>n===0).length+' / 3':id===3?'Tap next to the gap':id===4?'Check the back':input.length+' / '+seq.length,320,1093,30,accent)
 rect(217,1193,206,11,6,'#fff');g.restore();tex.needsUpdate=true
}
const ray=new T.Raycaster()
function point(e){
 let r=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-r.left)/W-1,y:1-2*(e.clientY-r.top)/H},cam)
 let v=ray.intersectObject(panel)[0]?.uv;return v?[v.x*640,(1-v.y)*1240]:null
}
function appTap(x,y){
 if(y>375&&y<636){app=clamp(Math.round((x-140)/180),0,2);pulse(3)}
 if(app===0)[330,415,494,659].forEach((f,i)=>ping(f,.51,i*.07))
 if(app===1)ping(740,.36,0,1750)
 if(y>1130)app=-1
 dirty=true
}
function handle(e,move){
 if(back||Math.abs(rig.rotation.y)>.17)return
 let v=point(e);if(!v)return;let [x,y]=v
 if(open){if(!move)appTap(x,y);return}
 if(id===0){
 let i=Array.from({length:9},(_,j)=>j).find(j=>dist(x,y,grid(j))<68)
 if(i!==undefined&&i!==input.at(-1))pressNumber(i)
 }else if(move)return
 else if(id===1){
 let i=Math.round((dist(x,y,[320,690])-76)/84);if(i<0||i>2)return
 dials[i]=(dials[i]+1)%8;pulse(1);if(!dials.some(Boolean))done()
 }else if(id===2){
 if(watch<seq.length||x<104||x>538||y<464||y>898)return
 let i=Number(x>320)+2*Number(y>678);flash=i;busy=.15;pressNumber(i)
 }else if(id===3){
 let j=tiles.indexOf(0)
 for(let i=0;i<9;i++)if(i!==j&&dist(x,y,grid(i))<84&&dist(...grid(i),grid(j))<171){tiles[j]=tiles[i];tiles[i]=0;pulse(3);if(tiles.join('')==='123456780')done();break}
 }else for(let i=0;i<10;i++){let [a,b]=grid(i===9?10:i,144);if(dist(x,y,[a,b-66])<67)pressNumber((i+1)%10)}
}
canvas.onpointerdown=e=>{unlock();tracing=true;canvas.setPointerCapture(e.pointerId);handle(e,false)}
canvas.onpointermove=e=>{if(tracing&&id===0)handle(e,true);if(!tracing){rx=(e.offsetY/H-.5)*.12;ry=(e.offsetX/W-.5)*.19}}
canvas.onpointercancel=canvas.onpointerup=()=>tracing=false
$('#flip').onclick=()=>{unlock();back=!back;target=back?pi:0;$('#flip').textContent=back?'Front':'Flip phone';pulse(3)}
$('#reset').onclick=()=>{unlock();reset(true);pulse(0)}
$('#help').onclick=()=>{
 unlock()
 if(open){level=level%5+1;reset();pulse(3);return}
 if(back){$('#flip').click();return}
 if(id===2){reset(true);return}
 tip.textContent=['Connect numbers in the shown order','Tap any ring to move its marker','Watch the lights','Move a tile beside the empty space','The key is printed on the back'][id]
 reveal=2;dirty=true;ping(550)
}
function frame(ms){
 let dt=Math.min(.05,(ms-last)/1000);last=ms
 if(id===2&&!open&&!back&&watch<seq.length){
 watch+=dt/(.66-.038*level)
 if(Math.floor(watch)!==beat){beat=Math.floor(watch);flash=seq[beat]??-1;if(flash>=0)ping([392,494,587,784][flash]);else tip.textContent=defaultHint;dirty=true}
 if(watch-beat>.73&&flash>=0){flash=-1;dirty=true}
 }
 if(busy>0&&(busy-=dt)<=0){flash=-1;dirty=true}
 if(reveal>0&&(reveal-=dt)<=0)dirty=true
 if(dirty||open&&[0,1].includes(app))paint()
 shake*=.87;glow*=.9;rig.rotation.x=rx+.035*sin(ms*.0015);rig.rotation.y+=(target+ry-rig.rotation.y)*Math.min(1,dt*11)
 rig.position.x=sin(ms*.092)*shake;rig.position.y=.27
 rig.scale.setScalar(Math.min(1.1,H/W*.51)*(1+glow*.042))
 render.render(scene,cam);requestAnimationFrame(frame)
}
reset();frame(0)
