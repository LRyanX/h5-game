//["Prism Break","#203aad","#7fffe5","Drag to bounce • Break every brick"]
look(20,9)
let paddle=obj(box,mint,0,0,5.8,3-.35*tier,.44,.62),orb=obj(ball,white,0,.24,5,.32),vx=3+tier,vz=-9-tier,lives=3,blocks=[]
for(let s of [-1,1])obj(box,0x8883ec,s*4.22,0,0,.15,.6,15)
for(let i=0;i<25;i++){let m=obj(box,[pink,gold,0x7655ff,mint,0xff75ed][Math.floor(i/5)],(i%5-2)*1.6,0,-6+Math.floor(i/5)*1.14,1.5,.8,1);blocks.push(m)}
down=drag=(x,y)=>paddle.position.x=clamp(plane(x,screen(paddle)[1]).x,-2.65,2.65)
tick=dt=>{
 if(!started)return
 let p=orb.position;p.x+=vx*dt;p.z+=vz*dt
 if(Math.abs(p.x)>3.86){vx*=-1;p.x=Math.sign(p.x)*3.86;note(250)}
 if(p.z<-7.3)vz=Math.abs(vz)
 if(vz>0&&p.z>5.13&&p.z<5.96&&Math.abs(p.x-paddle.position.x)<1.8-.175*tier){vx=(p.x-paddle.position.x)*5;vz=-12;if(blocks.length<8||Math.abs(vx)<1){let target=blocks[blocks.length-1].position;vx=(target.x-p.x)*12/(p.z-target.z)};note(380,.2,.27,'triangle',800);burst(p,mint,7)}
 if(p.z>7){lives--;miss('Dropped!');p.set(0,.24,4);vx=3;vz=-9;if(!lives)return finish(false,25-blocks.length+' bricks')}
 let i=blocks.findIndex(m=>Math.abs(m.position.x-p.x)<1&&Math.abs(m.position.z-p.z)<.78)
 if(i>=0){let [m]=blocks.splice(i,1);scene.remove(m);hit(m.position,4,'BREAK ×'+chain,m.material.color);vz*=-1
 if(!blocks.length)finish(true,'Board clear')}
 hud(1-blocks.length/25,blocks.length+' left  •  '+lives+' lives')
}
