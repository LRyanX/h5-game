import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
const read=f=>readFile(f,'utf8')
const catalog=JSON.parse(await read('catalog.json')),songs=JSON.parse(await read('songs.json'))
const pack=process.argv[2]==='pack',local=existsSync('vendor')
for(const [i,row] of catalog.entries()){
 const [key,title,bg,accent,hint,id]=row
 if(local&&key!==process.argv[2])continue
 const kind=i<5?'music':'phone',root=pack?'packages/'+key+'/':'',dir=pack?root:local?'dist/':key+'/dist/'
 await mkdir(dir,{recursive:true})
 if(pack){
  await mkdir(dir+'vendor',{recursive:true})
  for(let f of ['build.mjs','catalog.json','songs.json',kind+'.js',kind+'.html','core.js'])await copyFile(f,dir+f)
  await writeFile(dir+'package.json',JSON.stringify({name:key,version:'1.0.0',private:true,type:'module',scripts:{build:'node build.mjs '+key}}))
  await writeFile(dir+'pnpm-lock.yaml',"lockfileVersion: '9.0'\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\nimporters:\n  .: {}\n")
 }else{
  await writeFile(dir+'index.html',(await read(kind+'.html')).replaceAll('@TITLE',title).replaceAll('@BG',bg).replaceAll('@ACC',accent).replaceAll('@HINT',hint))
  await writeFile(dir+'main.js','const id='+id+',songs='+JSON.stringify(i<5?songs:[])+';\n'+await read('core.js')+'\n'+await read(kind+'.js'))
 }
 for(let f of ['three.module.js','three.core.js','LICENSE'])await copyFile((local?'':'../overseas-3d/shared/')+'vendor/'+f,dir+(pack?'vendor/':'')+f)
 if(i<5){await mkdir(dir+'tracks',{recursive:true});for(let [,s] of songs)await copyFile('tracks/'+s+'.mp3',dir+'tracks/'+s+'.mp3')}
}
