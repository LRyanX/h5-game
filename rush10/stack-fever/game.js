//["Stack Fever","#0075af","#fff58d","Tap to stack • Match the edges"]
look(12,19)
for(let j=0;j<22;j++){let a=j*2.4;obj(box,0x20659b,Math.sin(a)*8,-9,-5+Math.cos(a)*5,1,rand()*16+2,1)}
let floor=group(0,-3,0);floor.rotation.y=.61
let prev=obj(box,0x235287,0,-2,0,4,4,4,floor),m,level=0,axis,phase=0,chunks=[]
function spawn(){
 axis=level%2?'z':'x'
 m=obj(box,new T.Color().setHSL((.51+level*.06)%1,.9,.6),prev.position.x,level*.52+.26,prev.position.z,prev.scale.x,.52,prev.scale.z,floor)
 phase=(tier===1?1:-1)*1.1
}
spawn()
down=()=>{
 let delta=m.position[axis]-prev.position[axis],size=m.scale[axis],cut=Math.abs(delta)
 if(cut>=size)return finish(false,level+' layers')
 let perfect=cut<.23
 if(perfect){m.position[axis]=prev.position[axis];if(chain>=3)m.scale[axis]=Math.min(4,size+.25)}
 else{let piece=m.clone();piece.scale[axis]=cut;piece.position[axis]+=Math.sign(delta)*(size-cut)/2;floor.add(piece);chunks.push(piece);m.scale[axis]-=cut;m.position[axis]-=delta/2;chain=0}
 hit(m.getWorldPosition(V()),perfect?12:3,perfect?'PERFECT!':'Slice!',m.material.color)
 prev=m;if(++level===18)return finish(true,'18 layers');spawn()
}
tick=dt=>{phase+=dt*(1.7+tier*.36+level*.085);m.position[axis]=prev.position[axis]+Math.sin(phase)*3.2
 floor.position.y+=(-3-level*.42-floor.position.y)*dt*6
 chunks.forEach(p=>{p.position.y-=dt*9;p.rotation.x+=dt*5})
 hud(level/18,level+'/18 layers')}
