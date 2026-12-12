//["Snack Vortex","#008a95","#ffde58","Drag the hole • Eat small first"]
look(22,8)
obj(box,0x49b7bc,0,-.35,0,9.5,.55,15)
let pit=obj(disc,0x100921,0,0,0,.78,.04,.78),rim=ground(0,.04,0,.78,pink),r=.78,food=[],goal=V(),n=0
for(let i=0;i<48;i++){
 let a=(i+tier)%4===0?.81:i%3?.27:.51,x=(i%6-2.5)*1.4,z=(Math.floor(i/6)-3.5)*1.7
 let m=obj(i%2?ball:box,[pink,gold,white,mint][i%4],x,a,z,a,a,a);food.push({m,a})
}
down=drag=(x,y)=>{goal=plane(x,y);goal.x=clamp(goal.x,-4,4);goal.z=clamp(goal.z,-7,7)}
tick=dt=>{
 pit.position.lerp(goal,1-Math.exp(-dt*12));rim.position.copy(pit.position);rim.position.y=.05
 food=food.filter(o=>{
 let p=o.m.position,d=Math.hypot(p.x-pit.position.x,p.z-pit.position.z)
 if(!o.sinking&&(o.a*1.45>r||d>r+o.a))return true;o.sinking=true
 p.lerp(pit.position,dt*9);o.m.scale.multiplyScalar(1-dt*6);o.m.rotation.z+=dt*10
 if(o.m.scale.x>.075)return true
 scene.remove(o.m);n++;r+=.023;pit.scale.x=pit.scale.z=r;rim.scale.setScalar(r)
 hit(p,2,n%10?'YUM ×'+n:'GROW!',o.m.material.color,180+n*8);return false})
 hud(n/48,n+'/48  •  '+Math.ceil(20-2*tier-t)+'s');if(!food.length||t>=20-2*tier)finish(!food.length,n+' snacks')
}
