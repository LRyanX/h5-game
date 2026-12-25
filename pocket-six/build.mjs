import fs from 'node:fs'
const names=['Puppy Rescue','Slime Surgery','Dream Room','Candy Coaster','Pet Salon','Smash My Ex']
const blurbs=['Circle the pups on their floating meadow before the bees arrive. Draw closed fences and avoid the rocks.','Pull out thorns, squeeze bubbles, rinse and patch a wobbly jelly patient. Rotate the specimen to find hidden spots.','Unbox miniature furniture, drag it across a dollhouse floor and rotate your view to style a studio.','Ride a candy railway through clouds. Steer across the track, collect stars and jump broken rails.','Groom fluffy animals in a pink salon. Shave, wash, color and choose an outfit for their portrait.','A first-person breakup arcade. Swipe to look, tap or charge to smash objects across twelve empty rooms. No people.']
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
