//["Drill Drop","#45238c","#ffef55","Hold to smash • Release on red"]
look(8,18,-1)
let tower=group(0,1,0),floors=[],i=0,hero=face(0,2,1.8,gold),timer=0,shield=3,wait=0
obj(disc,ink,0,-10,0,.6,25,.6,tower)
for(let j=0;j<28;j++){
 let m=obj(disc,j%2?mint:0x8560ff,0,-j*.72,0,2.75,.55,2.75,tower)
 floors.push(m)
 for(let k=0;k<8;k++){let a=k*pi/4;obj(box,white,Math.sin(a)*.95,0,Math.cos(a)*.95,.018,.88,.105,m).rotation.y=a}
}
function danger(j){return j%(6-tier)>=4-tier}
tick=dt=>{
 if(!started){floors.forEach((m,j)=>{if(danger(j))m.material=mats.get(pink)});return}
 wait=Math.max(0,wait-dt)
 tower.position.y+=(1+i*.72-tower.position.y)*dt*13;tower.rotation.y+=dt*2
 hero.position.y=1.85+(held?0:.65*Math.abs(Math.sin(t*6)))
 let red=danger(i)&&timer<.84
 for(let j=i;j<Math.min(28,i+6);j++)floors[j].material=mats.get(j===i?(red?pink:mint):danger(j)?pink:j%2?mint:0x8560ff)
 timer+=dt
 if(held&&!wait&&timer>(danger(i)?.36:.145)){
 if(red){shield--;miss('Release on red!');wait=.52;timer=.85;if(!shield)return finish(false,i+' smashed')}
 else{floors[i].visible=false;hit(hero.position,3,'CRUSH ×'+(chain+1),mint);timer=0;if(++i===28)return finish(true,'Tower down')}
 }
 hud(i/28,i+'/28  •  '+shield+' lives')
}
obj(ball,pink,0,-50,0,.01)
