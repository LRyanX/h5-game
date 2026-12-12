//["Juice Slash","#be3869","#faff76","Swipe fruit • Avoid dark orbs"]
look(0,21)
for(let j=0;j<28;j++){let a=j*2.4,r=3+3*rand();obj(gem,j%2?0xff8a88:0xd35678,r*Math.sin(a),r*Math.cos(a),-4,.055,.15,.05).rotation.z=a}
let fruits=[],hits=0,prevPoint,wave=0,nextWave=0,lives=3
function launch(){
 for(let i=0;i<3;i++){
 let z=i-1,bad=wave%(3-Math.min(1,tier))===1&&i===(wave+tier)%3,c=bad?ink:[0xff362f,0x92ee22,0xffac11][(wave+i)%3],g=group((i-1)*2.5,-6,z)
 obj(ball,c,0,0,0,.89,.94,.89,g);obj(ball,bad?pink:mint,.2,.91,0,.4,.16,.15,g).rotation.z=.45
 if(bad)for(let j of [-1,1])obj(box,pink,0,0,.89,.13,1.12,.1,g).rotation.z=j*.78
 fruits.push({g,c,bad,v:14+rand()*2+tier*.4})
 }wave++;nextWave=t+1.32-.16*tier
}
launch();fruits.forEach(a=>a.g.position.y=0)
down=(x,y)=>{prevPoint=[x,y];drag(x,y)}
drag=(x,y)=>{
 let [a,b]=prevPoint,u=x-a,v=y-b
 $('polyline').setAttribute('points',[a,b,x,y].join(' '));prevPoint=[x,y]
 fruits=fruits.filter(o=>{let [l,h]=screen(o.g),s=clamp(((l-a)*u+(h-b)*v)/(u*u+v*v||1),0,1)
 if(Math.hypot(l-a-s*u,h-b-s*v)>W*.11)return true
 scene.remove(o.g)
 if(o.bad){miss('Dark orb!');lives--}else{hit(o.g.position,4,'SPLASH ×'+(chain+1),o.c);note(0,.17,.23);hits++}return false})
}
up=()=>$('polyline').removeAttribute('points')
tick=dt=>{if(!started){fruits.forEach((o,i)=>o.g.position.y=.45*Math.sin(last*.003+i));return}
 if(t>=nextWave&&wave<10)launch()
 fruits=fruits.filter(o=>{o.v-=dt*19;o.g.position.y+=dt*o.v;o.g.rotation.z+=dt*2;if(o.g.position.y>-8)return true;scene.remove(o.g);return false})
 hud(hits/18,hits+'/18  •  '+lives+' lives')
 if(hits>=18||lives<=0||wave===10&&!fruits.length)finish(hits>=18,hits+' sliced')}
