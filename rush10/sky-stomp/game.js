//["Sky Stomp","#9064ff","#caff59","Tap to jump • Stomp the gates"]
look(5.6,9,-3)
scene.fog=new T.FogExp2(0xb992ff,.034)
let bunny=face(0,.48,3,white),speed=8,vy=0,count=0,air=false,hearts=3
let pads=[]
for(let i=0;i<16;i++){
 let z=-i*7-1
 obj(box,0x3c3490,0,-.55,z,4.4,1,6.99)
 for(let s of [-1,1]){obj(box,mint,s*2.1,0,z,.1,.06,7);obj(box,0x745bee,s*(4+rand()*4),-6,z,2,6+rand()*10,2)}
 let p=group(0,0,z+(i%2)*tier*.25);pads.push(p);obj(box,pink,0,.31,0,3.8,.62,1.1,p);obj(box,0xffde55,0,.65,0,3.7,.06,.86,p)
}
down=()=>{if(!air){vy=9.2;air=true;note(210,.22,.28,'triangle',970)}}
tick=dt=>{
 if(!started){bunny.rotation.y=Math.sin(last*.004)*.5;return}
 speed=8+tier*.65+count*.15;camera.position.z-=speed*dt;bunny.position.z-=speed*dt
 bunny.rotation.y=0;vy-=25*dt;bunny.position.y+=vy*dt
 if(bunny.position.y<=.48){air=false;bunny.position.y=.48;vy=0}
 bunny.rotation.x=air?Math.max(0,(9.2-vy)/18.4)*pi*2:0
 let p=pads[count];if(p&&bunny.position.z<=p.position.z+.28){
 if(bunny.position.y>1){hit(p.position.clone().setY(.7),10,'STOMP ×'+(chain+1),pink);p.scale.y=.06;vy=0}
 else{miss('Jump earlier!');hearts--}
 count++}
 hud(count/16,count+'/16  •  '+hearts+' lives');if(!hearts||count===16)finish(hearts>0,count+' gates')
}
