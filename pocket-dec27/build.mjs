import fs from 'node:fs'
const names=['Glow Skate','Cake Drop','Ghost in My Selfie']
const blurbs=['Skate down a neon avenue. Swipe into the lit lane and duck under pink laser bars. Keep a streak through three tempo sections.','Rotate the turntable, then drop swinging cake layers to build three strawberry towers. Balance the weight or the stack falls.','Drag to pan the camera around a moonlit attic. Spot spirits reflected in a real mirror and take four framed photos for the album.']
const dir=process.argv[2]
if(dir)fs.writeFileSync(dir+'/names.json',JSON.stringify(names))
for(let [i,n] of names.entries()){
let slug=n.toLowerCase().replaceAll(' ','-'),d=dir?dir+'/'+i:slug
fs.mkdirSync(d,{recursive:true})
fs.writeFileSync(d+'/README.md',n+'\n\n'+blurbs[i]+'\n\nOriginal models generated in Three.js (MIT, see LICENSE). Original instrumental from Little Days made with Sound. Serve dist over HTTP.')
const html=fs.readFileSync('shell.html','utf8').replaceAll('NAME',n).replace('INDEX',i)
if(dir)fs.writeFileSync(d+'/index.html',html)
fs.cpSync('shared',d+'/dist',{recursive:true})
fs.writeFileSync(d+'/dist/index.html',html)
fs.writeFileSync(d+'/dist/game.js',fs.readFileSync('base.js')+'\n'+fs.readFileSync(slug+'/play.js'))
}
