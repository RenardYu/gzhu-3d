import { chromium } from 'playwright-core'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]||'.run/check'
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-700))})
 await page.route('**/src/main.ts*',async route=>{
   const res=await route.fetch()
   await route.fulfill({response:res,body:(await res.text())+'\nwindow.campus = engine;'})
 })
 await page.goto('http://localhost:5173/?quality=high',{timeout:100000})
 await page.waitForFunction(()=>window.campus,undefined,{timeout:65000})
 await page.waitForTimeout(2200)
 const data=await page.evaluate(async()=>{
   const e=window.campus
   const {BUILDING_REGISTRY}=await import('/src/data/buildingRegistry.ts')
   const {computeCampusRoute}=await import('/src/navigation/pathfinder.ts')
   const {getBuildingEntryPoint}=await import('/src/data/roadNetwork.ts')
   const {waterAt,surfaceY}=await import('/src/navigation/collisionWorld.ts')
   const {placements}=await import('/src/data/campusSurvey.ts')
   const {galleryPath, galleryEnds, galleryFloor, galleryDeck, stairRun}=await import('/src/data/cultureGallery.ts')
   const world=e.collisions
   const routes=[],bad=[],spawns=[]
   for(const rec of BUILDING_REGISTRY){
     const start=getBuildingEntryPoint(rec.id)
     const s=world.resolvePlayerMovement(start.x,start.z,start.x,start.z,0)
     const d=Math.hypot(start.x-s.x,start.z-s.z)
     if (d>.05 || (waterAt(s.x,s.z)&&surfaceY(s.x,s.z)===null))
       spawns.push([rec.id,start,s])
     if(rec.id==='library-main')continue
     const solution=computeCampusRoute('library-main',rec.id,world)
     if(!solution)bad.push(rec.id)
     else routes.push([rec.id,solution.distanceMeters,solution.passesBoyaBridge])
   }
   const heights={}
   function walk(name,way){
     let [x,z]=way[0],y=surfaceY(x,z)??.1,peak=0,gap=0,err=0
     for(let j=1;j<way.length;j++){
       const [a,b]=way[j-1],[c,d]=way[j],steps=Math.ceil(Math.hypot(c-a,d-b)/.16)
       for(let i=1;i<=steps;i++){
         const px=a+(c-a)*i/steps,pz=b+(d-b)*i/steps
         const m=world.resolvePlayerMovement(x,z,x+(c-a)/steps,z+(d-b)/steps,y)
         gap=Math.max(gap,Math.abs(y-m.groundY))
         x=m.x;z=m.z;y=m.groundY;peak=Math.max(peak,y)
         err=Math.max(err,Math.hypot(px-x,pz-z))
       }
     }
     heights[name]=[peak,gap,err].map(f=>+f.toFixed(3))
   }
   walk('boya',[[-84,-5],[-160,-5]])
   walk('pavilion',[[-143,-5],[-143,-17]])
   walk('julan',[[393,-228],[415,-212]])
   walk('steps',[[14,56],[14,21]])
   for(const id of ['zhonghuan-overpass','east-zhonghuan-overpass']){
     const [x,z,r]=placements[id]
     walk(id,[[4.5,23],[4.5,9],[0,9],[0,-9],[-4.5,-9],[-4.5,-23]].map(([u,v])=>
       [x+u*Math.cos(r)+v*Math.sin(r),z+v*Math.cos(r)-u*Math.sin(r)]))
   }
   // Trace both storeys in both directions, including the innovation building
   // and both flights. A successful route alone would not catch a floor swap.
   const gallery=[]
   for(const reverse of [false,true]) for(const upper of [false,true]){
     const [a,b]=galleryEnds.map(([x,z])=>[x+stairRun+.3,z])
     const path=upper?[a,...galleryPath,b]:galleryPath.slice(1,-1)
     if(reverse)path.reverse()
     let [x,z]=path[0],y=upper ? .1 : galleryFloor,maxError=0,maxStep=0,wrongLevel=0
     for(let j=1;j<path.length;j++){
       const [u,v]=path[j-1],[p,q]=path[j],n=Math.ceil(Math.hypot(p-u,q-v)/.15)
       for(let k=1;k<=n;k++){
         const m=world.resolvePlayerMovement(x,z,x+(p-u)/n,z+(q-v)/n,y)
         maxError=Math.max(maxError,Math.hypot(m.x-u-(p-u)*k/n,m.z-v-(q-v)*k/n))
         maxStep=Math.max(maxStep,Math.abs(m.groundY-y))
         x=m.x;z=m.z;y=m.groundY
         if((!upper || j>1 && j<path.length-1) && Math.abs(y-(upper?galleryDeck:galleryFloor))>.05)
           wrongLevel++
       }
     }
     gallery.push({reverse,upper,maxError,maxStep,wrongLevel,endHeight:y})
   }
   const pairs=[['juyuan-dorms','lanyuan-dorms'],['commercial-center','library-main'],['science-north','library-main'],
     ['culture-gallery','science-north'],['culture-gallery','gymnasium'],['culture-gallery','library-main']]
   const examples=pairs.map(([a,b])=>{
     const s=computeCampusRoute(a,b,world)
     return [a,b,s?.distanceMeters,s?.passesBoyaBridge,Math.max(...s?.points.map(p=>p.y)??[])]
   })
   return {bad,spawns,routes,heights,examples,gallery}
 })
 console.log(data.bad,data.spawns,data.heights,data.examples)
 console.log(data.gallery)
 await page.click('#toggle-drawer-btn')
 await page.click('#nav-go-btn')
 assert.match(await page.innerText('#nav-result'),/米/)
 await page.click('#btn-immersive')
 assert.equal(await page.locator('.hud-dock').isVisible(),false)
 assert.equal(await page.evaluate(()=>window.campus.routeMesh.visible),false)
 await page.keyboard.press('Escape')
 await page.click('#nav-clear-btn')
 await page.click('#toggle-drawer-btn')
 await page.click('#btn-mode-walk')
 const z0=await page.evaluate(()=>window.campus.perspCamera.position.z)
 await page.keyboard.down('w');await page.waitForTimeout(950);await page.keyboard.up('w')
 assert.ok(await page.evaluate(()=>window.campus.perspCamera.position.z)<z0)
 // Reach the upper storey via the public guide and exit back to the map.
 await page.click('#toggle-drawer-btn')
 await page.fill('#landmark-search','文化长廊')
 const entry = page.locator('.landmark-item').filter({hasText:'文化长廊'})
 await entry.first().waitFor()
 assert.equal(await entry.count(),1)
 await entry.click()
 await page.click('#btn-gallery-upper')
 await page.waitForFunction(()=>window.campus.perspCamera.position.y>6 && window.campus.viewMode==='firstPerson')
 await page.fill('#landmark-search','')
 await page.click('#toggle-drawer-btn')
 await page.click('#btn-mode-ortho')
 await page.waitForTimeout(450)
 await page.screenshot({path:out+'/map.jpg',quality:85})
 await page.click('#btn-mode-drone')
 await page.evaluate(()=>{
   const e=window.campus
   e.controls.target.set(-52,13,25);e.perspCamera.position.set(-181,46,181);e.controls.update()
 })
 const performanceByQuality={}
 for(const q of ['low','medium','high','ultra','cinematic']){
   await page.selectOption('#quality',q)
   await page.waitForTimeout(1100)
   performanceByQuality[q]=await page.evaluate(async()=>{
     const e=window.campus, r=e.renderer, gl=r.getContext()
     const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
     const times=[],ms=[],calls=[],triangles=[],queries=[]
     const render=r.render
     let active=false
     r.render=function(...args){
       if(active)return render.apply(this,args)
       active=true
       if(timer){
         while(queries.length && gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
           const item=queries.shift()
           if(!gl.getParameter(timer.GPU_DISJOINT_EXT))ms.push(gl.getQueryParameter(item,gl.QUERY_RESULT)/1e6)
           gl.deleteQuery(item)
         }
         const query=gl.createQuery()
         gl.beginQuery(timer.TIME_ELAPSED_EXT,query);queries.push(query)
       }
       const result=render.apply(this,args)
       if(timer)gl.endQuery(timer.TIME_ELAPSED_EXT)
       active=false
       calls.push(r.info.render.calls);triangles.push(r.info.render.triangles)
       return result
     }
     for(let i=0;i<65;i++)times.push(await new Promise(resolve=>requestAnimationFrame(resolve)))
     r.render=render
     for(const item of queries)gl.deleteQuery(item)
     const mean=l=>l.length?+(l.reduce((a,b)=>a+b,0)/l.length).toFixed(2):null
     return {fps:+(64000/(times[64]-times[0])).toFixed(2),calls:mean(calls),triangles:mean(triangles),gpuMs:mean(ms),gpuSamples:ms.length,
       reflection:e.lake.getRenderTarget().width,shadow:e.weather.sunLight.shadow.mapSize.x,size:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
   })
   console.log(q,performanceByQuality[q])
 }
 await page.selectOption('#quality','high')
 for(const [time,weather] of [['dawn','overcast'],['dusk','clear'],['night','rain'],['noon','clear']]){
   await page.click('[data-time='+time+']')
   await page.click('[data-weather='+weather+']')
   await page.waitForTimeout(380)
   if(time!=='noon')await page.screenshot({path:out+'/'+time+'.jpg',quality:84})
 }
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(450)
 await page.screenshot({path:out+'/mobile.jpg',quality:86})
 await page.click('#toggle-drawer-btn')
 await page.waitForTimeout(450)
 await page.screenshot({path:out+'/drawer.jpg',quality:86})
 await page.setViewportSize({width:1280,height:720})
 await page.evaluate(()=>{
   const e=window.campus
   e.setEnvironment('night','clear')
   e.setImmersive(true)
   e.controls.target.set(381.3,9,-275.82)
   e.perspCamera.position.set(365.95,2.2,-261.5)
   e.controls.update()
 })
 await page.waitForTimeout(660)
 await page.screenshot({path:out+'/court-night.jpg',quality:90})
 const result={...data,performanceByQuality,errors}
 await fs.writeFile(out+'/checks.json',JSON.stringify(result,null,2))
 assert.deepEqual(errors,[])
 assert.deepEqual(data.bad,[])
 assert.deepEqual(data.spawns,[])
 for(const trial of data.gallery){
   assert.ok(trial.maxError<.1 && trial.maxStep<.35 && trial.wrongLevel===0,JSON.stringify(trial))
   if(trial.upper)assert.ok(trial.endHeight<.2)
 }
 for(const [from,to,distance] of data.examples)assert.ok(distance>0,from+' → '+to)
 for (const [name,[peak,gap,error]] of Object.entries(data.heights)) {
   assert.ok(peak>1 && gap<.8 && error<.1,name)
 }
}finally{await browser.close()}
