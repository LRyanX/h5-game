import fs from 'node:fs'
const names=['Claw Crush','Boba Rush','Locker Avalanche']
const blurbs=['Drag the claw over pastel plush toys. Switch between overhead and side views, then drop to collect six friends including the golden secret.','Hold to pour layers of tea over boba in a 3D cafe. Release early to account for the falling stream and finish five orders.','Slide the top items out of a school locker without knocking the stack down. Find your phone across five increasingly packed lockers.']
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
