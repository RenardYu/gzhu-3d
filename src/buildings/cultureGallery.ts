import * as THREE from 'three'
import {
  galleryBays as bays, galleryDeck as deck, galleryFloor as floor, galleryHalf as half,
  galleryPoint, galleryEnds, galleryLength, stairRun, stairTop
} from '../data/cultureGallery'
import { getArchitecturalPlaqueMaterial } from '../materials/pbrLibrary'
import { CollisionWorld, waterAt } from '../navigation/collisionWorld'
import { tagBuildingPickable } from './glbLoader'

// Original, schematic graphics. No scanned artwork or invented exhibit text.
function finish(width: number, height: number, paint: (c:CanvasRenderingContext2D)=>void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function exhibit(title: string) {
  const map = finish(1024,512,c => {
    const g = c.createLinearGradient(0,0,1024,512)
    g.addColorStop(0,'#83132a')
    g.addColorStop(.66,'#c63633')
    g.addColorStop(1,'#941c24')
    c.fillStyle = g
    c.fillRect(0,0,1024,512)
    for (let i=0;i<3;i++){
      c.fillStyle=['#ee6755','#ba2527','#901827'][i]
      c.beginPath()
      c.moveTo(0,380+i*30)
      c.bezierCurveTo(410,480+i*42,674,112+i*34,1024,222+i*55)
      c.lineTo(1024,512)
      c.lineTo(0,512)
      c.fill()
    }
    c.fillStyle='#ffe4af'
    c.fillRect(66,80,84,6)
    c.font='bold 52px "Songti SC",serif'
    c.fillText(title,62,174)
    c.font='25px "PingFang SC",sans-serif'
    c.fillText('广 州 大 学    /    文 化 长 廊',65,237)
    for(let x=740;x<1010;x+=13)for(let y=14;y<180;y+=13) {
      if(y<x-740)c.fillRect(x,y,2,2)
    }
  })
  return new THREE.MeshStandardMaterial({map,roughness:.54,emissiveMap:map,emissive:0x858585})
}

export function buildCultureGallery(root:THREE.Group, world:CollisionWorld, pickables:THREE.Object3D[]) {
  const g = new THREE.Group()
  g.name = 'culture-gallery'
  const concrete = new THREE.MeshStandardMaterial({color:0xe2e0d8,roughness:.76,side:THREE.DoubleSide})
  const steel = new THREE.MeshStandardMaterial({color:0x51555a,roughness:.36,metalness:.52,side:THREE.DoubleSide})
  const wrapper = finish(128,512,c=>{
    const bg=c.createLinearGradient(0,0,128,0)
    bg.addColorStop(0,'#a11d28')
    bg.addColorStop(.5,'#c82e36')
    bg.addColorStop(1,'#a52329')
    c.fillStyle=bg
    c.fillRect(0,0,128,512)
    c.fillStyle='#f8deb0'
    c.textAlign='center'
    c.font='bold 30px "Songti SC",serif'
    Array.from('文化长廊').forEach((s,i)=>c.fillText(s,64,99+38*i))
    c.fillRect(48,255,32,2)
    for(let j=0;j<19;j++)for(let k=0;k<31;k++){
      const y=368+5*j+15*Math.sin(k*.19+j*.06)
      c.fillRect(4*k,y,2,2)
    }
  })
  const red = new THREE.MeshStandardMaterial({color:0xb42a31,roughness:.52})
  const wrap = new THREE.MeshStandardMaterial({map:wrapper,emissiveMap:wrapper,emissive:0x888888,roughness:.54})
  const seat = new THREE.MeshStandardMaterial({color:0x81543a,roughness:.68})
  const soffit = new THREE.MeshStandardMaterial({color:0xdedcd5,roughness:.86,side:THREE.DoubleSide,emissive:0x45464a})
  const panels = ['博学笃行　与时俱进','科学家精神','劳模精神','长征精神'].map(exhibit)
  const sign = getArchitecturalPlaqueMaterial('党建红色文化长廊','广 州 大 学','#981b2b','#ffe4bb')
  const light = new THREE.MeshStandardMaterial({color:0xfff1cb,emissive:0xffdaa1,emissiveIntensity:1.4})
  const tile = finish(512,512,c=>{
    c.fillStyle='#948b82'
    c.fillRect(0,0,512,512)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const b=205+(i*11+j*5)%12
      c.fillStyle='rgb('+b+','+(b-4)+','+(b-13)+')'
      c.fillRect(64*i+1,64*j+1,62.8,62.8)
    }
  })
  const paving = new THREE.MeshStandardMaterial({map:tile,roughness:.72,side:THREE.DoubleSide})
  const glazing = finish(256,256,c=>{
    const grad=c.createLinearGradient(0,0,0,256)
    grad.addColorStop(0,'#b72948')
    grad.addColorStop(.38,'#e8586a')
    grad.addColorStop(1,'#ce3755')
    c.fillStyle=grad
    c.fillRect(0,0,256,256)
    c.fillStyle='#71373f'
    c.fillRect(0,0,6,256)
    c.fillRect(0,0,256,6)
    c.fillStyle='#f69b9d'
    c.fillRect(6,6,2,250)
  })
  // Tinted diffuse transmission is approximated, so overlapping roof panels
  // can still be batched and shadowed without transparent sorting artefacts.
  const canopy = new THREE.MeshStandardMaterial({map:glazing,roughness:.34,side:THREE.DoubleSide,
    emissiveMap:glazing,emissive:0x9e8890})
  const bars = finish(128,64,c=>{
    c.fillStyle='#646970'
    for(let i=0;i<8;i++)c.fillRect(i*16,0,3,64)
    c.fillRect(0,53,128,3)
  })
  const fence = new THREE.MeshStandardMaterial({map:bars,alphaTest:.45,side:THREE.DoubleSide})

  const unit = new THREE.BoxGeometry()
  function box(x:number,y:number,z:number,w:number,h:number,d:number,r:number,mat:THREE.Material) {
    const mesh = new THREE.Mesh(unit,mat)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    mesh.rotation.y=r
    g.add(mesh)
    return mesh
  }

  // Sweep a section with shared normals across adjacent bays. Roof and rails
  // follow the curve without visible gaps or overlapping rectangular slabs.
  const at = (i:number, offset=0)=>galleryPoint(i/bays,offset)
  const wave = (i:number)=>8.39 + .58*Math.cos(i*Math.PI)
  function strip(left:number, right:number, y0:number, y1:number, mat:THREE.Material,
                 repeatX=1,repeatZ=1,roof=false) {
    const segments = bays*(roof?10:2)
    const vertices:number[]=[],uv:number[]=[],indices:number[]=[]
    for(let n=0;n<=segments;n++){
      const i=n*bays/segments
      for(const [offset,h,u] of [[left,y0,0],[right,y1,repeatX]]){
        const [x,z] = at(i,offset)
        vertices.push(x,h+(roof?wave(i):0),z)
        uv.push(u,i*repeatZ)
      }
      if(n===0)continue
      const [x,z]=at(i-.5*bays/segments)
      if(roof && x < -235 && z > 2 && z < 74)continue
      const a=2*n-2
      indices.push(a,a+1,a+2,a+1,a+3,a+2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    g.add(new THREE.Mesh(geo,mat))
  }
  for(const y of [floor,deck]) {
    strip(-half,half,y,y,paving,1.5,galleryLength/bays/4.8)
    for(const side of [-1,1]) {
      strip(side*half,side*half,y,y-(y===floor ? .55 : .46),concrete)
      strip(side*(half-.38),side*(half-.27),y+.012,y+.012,steel)
    }
  }
  strip(half,-half,deck-.46,deck-.46,soffit)
  strip(-3.16,3.16,0,0,canopy,5,4,true)
  for (const side of [-1,1]){
    const edge=side*(half-.19)
    strip(edge,edge,deck+.06,deck+1.06,fence,1,5)
    strip(edge,edge,deck+1.06,deck+1.15,steel)
    strip(edge-.055,edge+.055,deck+1.15,deck+1.15,steel)
    strip(side*3.16,side*3.16,-.095,.02,steel,1,1,true)
  }

  for(let i=0;i<=bays;i++){
    const [x,z]=at(i)
    const [lx,lz]=at(i,-1)
    const angle=Math.atan2(lz-z,x-lx)
    const insideHub=x<-235 && z>1 && z<75
    const cross = Math.abs(z-38)<8 || Math.abs(z-164)<9 || Math.abs(z+110)<8 ||
      Math.abs(z+160)<9 || Math.abs(x+178)<9 || waterAt(x,z)
    if(!insideHub)box(x,wave(i)+.11,z,8.15,.26,.33,angle,concrete)
    box(x,deck-.57,z,7.24,.24,.4,angle,concrete)
    box(x,deck-.716,z,1.42,.06,.18,angle,light)
    for(const side of [-1,1]){
      const [px,pz]=at(i,3.25*side)
      if(!insideHub)box(px,(deck+wave(i))/2,pz,.34,wave(i)-deck,.37,angle,concrete)
      if(cross)continue
      box(px,deck/2,pz,.54,deck,.54,angle,concrete)
      box(px,2.4,pz,.59,2.97,.59,angle,wrap)
      for(const h of [.88,3.905])box(px,h,pz,.605,.05,.605,angle,steel)
      world.addBoxCollider(px,pz,.6,.6,angle,deck-.3)
    }
    if(cross || insideHub || i===bays)continue
    if (i%23===0 || Math.abs(z+55)<3.25) {
      box(x,3.83,z,4.16,.68,.34,angle,red)
      for(const side of [-1,1]){
        const board=new THREE.Mesh(new THREE.PlaneGeometry(4.1,.67),sign)
        board.position.set(x+.178*side*Math.sin(angle),3.83,z+.178*side*Math.cos(angle))
        board.rotation.y=angle+(side===1?0:Math.PI)
        g.add(board)
      }
    }

    if(i%5===0){
      const side=i%2===0?1:-1
      const [cx,cz]=at(i+.5,side*3.05)
      const [nx,nz]=at(i+.5)
      const r=Math.atan2(nx-cx,nz-cz)
      for(const offset of [-.18,0,.18]) {
        box(cx+Math.sin(r)*offset,floor+.43,cz+Math.cos(r)*offset,2.45,.09,.16,r,seat)
      }
      for (const offset of [-.95,.95]) {
        box(cx+Math.cos(r)*offset,floor+.2,cz-Math.sin(r)*offset,.12,.42,.5,r,steel)
      }
      world.addBoxCollider(cx,cz,2.45,.56,r,floor+.45)
    } else if(i%3===1) {
      const side=i%2===0?1:-1
      const [dx,dz]=at(i+.5,side*3.22)
      const [px,pz]=at(i+.5)
      const r=Math.atan2(px-dx,pz-dz)
      box(dx,2.28,dz,4.82,2.93,.18,r,concrete)
      world.addBoxCollider(dx,dz,4.82,.2,r,4)
      for (const face of [-1,1]) {
        const graphic=new THREE.Mesh(new THREE.PlaneGeometry(4.69,2.34),panels[i%panels.length])
        graphic.position.set(dx+.1*Math.sin(r)*face,2.32,dz+.1*Math.cos(r)*face)
        graphic.rotation.y=r+(face===1?0:Math.PI)
        g.add(graphic)
      }
    }
  }

  // Cross the model's drainage channel without a gap in the lower deck.
  for(let i=0;i<bays;i++){
    const [x,z]=at(i+.5)
    if(!waterAt(x,z))continue
    for(const side of [-1,1]){
      const [x1,z1]=at(i,side*3.46), [x2,z2]=at(i+1,side*3.46)
      const r=Math.atan2(x2-x1,z2-z1), d=Math.hypot(x2-x1,z2-z1)
      for(const [px,pz] of [[x1,z1],[x2,z2]])box(px,.92,pz,.11,1.15,.11,r,steel)
      for(const h of [.6,1,1.45]) box((x1+x2)/2,h,(z1+z2)/2,.09,.09,d,r,steel)
      world.addBoxCollider((x1+x2)/2,(z1+z2)/2,.12,d,r,1.6)
    }
  }

  for(const [x,z] of galleryEnds){
    // Close the slab sides beyond the narrower flight.
    box(x,deck-.23,z,.08,.46,half*2,0,concrete)
    for(const side of [-1,1]){
      const endZ=z+side*3.04
      box(x,deck+.56,endZ,.09,1.12,.1,0,steel)
      for(const height of [.45,1.05])box(x,deck+height,endZ,.09,.085,.96,0,steel)
    }
    const steps=26,run=stairRun/steps
    for(let i=0;i<steps;i++){
      const h=stairTop(i*run)
      box(x+(i+.5)*run,h/2,z,5.4,h,run,0,concrete)
      box(x+(i+.98)*run,h,z, .034,.02,5.38,0,steel)
    }
    for (const side of [-1,1]) {
      const edge=z+side*2.62
      for(let i=0;i<=steps;i+=2) box(x+i*run,stairTop(i*run)+.46,edge,.06,1.04,.06,0,steel)
      const rail=box(x+stairRun/2,(deck+.12)/2+.98,edge,Math.hypot(stairRun,deck-.12),.08,.09,0,steel)
      rail.rotation.z=-Math.atan2(deck-.12,stairRun)
    }
  }
  tagBuildingPickable(g,'culture-gallery',pickables)
  root.add(g)
}
