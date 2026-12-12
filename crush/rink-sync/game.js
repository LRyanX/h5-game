//["Rink Sync","#227aaa","#baffff","Hold to catch up • Match the other skater"]
const cast=["Noel",3154232,16032904,6217177,8], story=[["Join me on the ice?","Speed round","Easy lap","Try to catch me!","I will slow down.","You are fast!","That felt smooth."],["Try a turn?","Big spin","Little glide","Watch the curve.","Follow the blue track.","What a spin!","So graceful."],["Finish together?","Side by side","One more lap","Meet at the lights.","Race you home.","Cool","Cool"]], finale=["You took the final bow together.","Two smooth tracks in the ice."]
setup=()=>{
look(15,12)
obj(disc,0xa2e7ff,0,-.34,0,4.16,.54,5.66)
for(let r of [2.55,3.25,3.95])ground(0,0,0,r,white).scale.y=r*1.32
let mine=face(0,.52,0,pink),partner=face(0,.52,0,ink),a=-1.3,b=0,n=0
tick=dt=>{
 b+=dt*(1.4+.26*chapter-.22*choice+.28*Math.sin(t*1.5))
 a+=dt*(held?2.75:.69)
 for(let [o,angle,r] of [[mine,a,2.88],[partner,b,3.58]]){o.position.x=r*Math.sin(angle);o.position.z=r*1.32*Math.cos(angle);o.rotation.y=.25*Math.cos(angle)}
 let sync=Math.cos(a-b)>.87
 if(sync){let old=n;n+=dt;if(Math.floor(old*4)!==Math.floor(n*4))hit(mine.position,2,'IN SYNC!',mint)}
 meter(Math.floor(n*10),30+chapter*10,'sync');if(n>3+chapter)clearRound()
}
}
