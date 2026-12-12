//["Loot Loop","#00877e","#ffed57","Circle gold • Dodge red spikes"]
look(21,8)
obj(box,0x10465b,0,-.6,0,9.5,1,15)
for(let i=-4;i<=4;i++)obj(box,0x22677a,i,-.09,0,.022,.02,15)
let coins=[],path=[],caught=0,flies=[]
for(let i=0;i<30;i++){
 let x=(i%5-2)*1.66,z=(Math.floor(i/5)-2.5)*2.1,bad=[[7,16,23],[6,13,22],[8,12,21]][tier].includes(i)
 let g=group(x,.4,z);g.bad=bad;g.x=x;coins.push(g)
 if(bad){obj(gem,pink,0,0,0,.7,.92,.7,g);for(let j=0;j<3;j++)obj(box,pink,0,0,0,.15,.18,1.6,g).rotation.y=j*pi/3}
 else{obj(disc,gold,0,0,0,.59,.26,.59,g);obj(ring,0xffef65,0,.15,0,.46,.46,.46,g).rotation.x=pi/2;obj(gem,white,0,.19,0,.18,.08,.28,g)}
}
down=(x,y)=>{path=[[x,y]];note(360,.11,.2,'triangle',850)}
drag=(x,y)=>{path.push([x,y]);$('polyline').setAttribute('points',path.map(p=>p.join(',')).join(' '))}
up=()=>{
 $('polyline').removeAttribute('points')
 let got=coins.filter(g=>{let [x,y]=screen(g),inside=false;path.forEach(([a,b],i)=>{let [u,v]=path[(i+1)%path.length];if((b>y)!=(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside});return inside})
 if(got.some(g=>g.bad))return miss('Spike! Split the loop')
 if(!got.length)return pop('Draw around gold')
 hit(got[0].position,got.length,'+'+got.length+' GOLD',gold)
 coins=coins.filter(g=>!got.includes(g));caught+=got.length
 got.forEach((g,i)=>{flies.push({g,start:g.position.clone(),u:-i*.035});note(660*2**(i/12),.2,.23,'sine',1100,i*.035)})
}
tick=dt=>{coins.forEach((g,i)=>{g.position.x=g.x+(.3+.09*tier)*Math.sin(t*(2+tier)+i);g.rotation.y+=dt;g.rotation.z=.23*Math.sin(t*4+i)})
 flies=flies.filter(a=>{a.u+=dt*2;if(a.u<0)return true;a.g.position.lerpVectors(a.start,V(-3,3,-7),a.u);a.g.position.y+=3*Math.sin(pi*a.u);if(a.u<1)return true;scene.remove(a.g);return false})
 hud(caught/27,caught+'/27  •  '+Math.ceil(25-3*tier-t)+'s');if(caught===27?!flies.length:t>=25-3*tier)finish(caught===27,caught+' coins')}
