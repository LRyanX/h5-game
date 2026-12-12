//["Gem Twins","#a73072","#ffefa4","Flip two • Match the gems"]
look(21,7)
let deck=[],chosen=[],lock=0,moves=0,pairs=0
let order=[0,1,2,3,4,5,0,1,2,3,4,5]
for(let i=11;i;i--){let j=Math.floor(rand()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
order.forEach((id,i)=>{
 let g=group((i%3-1)*2.7,0,(Math.floor(i/3)-1.5)*3.03)
 obj(box,0x57228a,0,0,0,2.4,.3,2.7,g);obj(box,0xeb68b0,0,.16,0,2.18,.09,2.48,g)
 obj(ring,gold,0,.24,0,.65,.65,.65,g).rotation.x=pi/2
 obj(gem,white,0,.28,0,.32,.17,.45,g)
 obj([gem,ball,box,disc,ring,gem][id],[pink,mint,gold,0x66acff,white,0xd37bff][id],0,-.58,0,.72,.54,.72,g).rotation.x=.65
 deck.push({g,id,open:false})
})
down=(x,y)=>{
 if(lock)return
 let a=deck.find(o=>{let [u,v]=screen(o.g);return !o.open&&Math.abs(x-u)<W*.12&&Math.abs(y-v)<W*.13})
 if(!a)return;a.open=true;chosen.push(a);note(370,.16,.28,'triangle',790)
 if(chosen.length===2){moves++;lock=.68}
}
tick=dt=>{
 deck.forEach(o=>o.g.rotation.x+=((o.open?pi:0)-o.g.rotation.x)*dt*15)
 if(lock&&(lock-=dt)<=0){lock=0
 if(chosen[0].id===chosen[1].id){pairs++;chosen.forEach(o=>{o.g.visible=false;hit(o.g.position,5,'TWINS!',gold)})}
 else{chosen.forEach(o=>o.open=false);miss('Try another pair')}
 chosen=[];if(pairs===6||moves===18-tier*3)finish(pairs===6,pairs+' pairs')}
 hud(pairs/6,pairs+'/6  •  '+(18-tier*3-moves)+' turns left')
}
