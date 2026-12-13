import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Original cutout atlas. Small branches break up the silhouette of the opaque
// crown. One instanced draw per spatial cell, only near the active camera.
export function foliageLayer(root: THREE.Group) {
  let seed=793;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  for(let i=0;i<15;i++){
    const a=(random()-.5)*2.55, length=56+random()*105;
    ctx.save();
    ctx.translate(128,172);ctx.rotate(a);
    ctx.strokeStyle='#5d572e';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-length);ctx.stroke();
    for(let j=0;j<19;j++){
      const t=(j+1)/20;
      ctx.save();ctx.translate(0,-length*t);
      ctx.rotate((j%2?1:-1)*(.53+random()*.94));
      ctx.fillStyle='hsl('+(79+random()*27)+',35%,'+(18+22*t+random()*21)+'%)';
      ctx.beginPath();ctx.ellipse(0,-10,3+random()*4,9+random()*6,0,0,Math.PI*2);
      ctx.fill();ctx.restore();
    }
    ctx.restore();
  }
  const atlas=new THREE.CanvasTexture(canvas);
  atlas.colorSpace=THREE.SRGBColorSpace;
  const wind={value:0};
  const mat=new THREE.MeshLambertMaterial({
    map:atlas,alphaTest:.29,side:THREE.DoubleSide,
    emissive:0x17200a,emissiveMap:atlas
  });
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uTime=wind;
    shader.vertexShader='uniform float uTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 p=instanceMatrix[3].xyz+position;
      transformed.xz+=vec2(.075,.031)*uv.y*sin(uTime*1.75+p.z*.35+p.x*.6+p.y);
    `);
  };
  const proxy=new THREE.IcosahedronGeometry(1,0);
  proxy.scale(5.3,3.6,5);
  const color=new THREE.Color(0x587439);
  proxy.setAttribute('color',new THREE.Float32BufferAttribute(
    Array.from({length:proxy.attributes.position.count},()=>color.toArray()).flat(),3));
  const tiles:{mass:THREE.InstancedMesh; full:THREE.BufferGeometry; mesh:THREE.InstancedMesh; x:number; z:number}[]=[];
  function attach(crowns:THREE.InstancedMesh){
    const parts:THREE.BufferGeometry[]=[];
    const pos=crowns.geometry.attributes.position;
    // Draw only the fraction around the camera at high detail. Split
    // the solid crown batch too, so culled regions never enter the pass.
    crowns.removeFromParent();
    for(let i=0;i<85;i++){
      const j=Math.floor(random()*pos.count);
      const p=new THREE.Vector3().fromBufferAttribute(pos,j);
      const size=1.7+random()*1.25;
      const card=new THREE.PlaneGeometry(size,size);
      card.rotateX((random()-.5)*2.5).rotateY(random()*6.28);
      card.translate(p.x,p.y,p.z);
      const normals=card.attributes.normal;
      p.y+=2.5;p.normalize();
      for(let k=0;k<4;k++)normals.setXYZ(k,p.x,p.y,p.z);
      parts.push(card);
    }
    const geo=mergeGeometries(parts,false)!;
    const cells=new Map<string,THREE.Matrix4[]>();
    for(let i=0;i<crowns.count;i++){
      const m=new THREE.Matrix4();
      crowns.getMatrixAt(i,m);
      const key=[Math.round(m.elements[12]/120),Math.round(m.elements[14]/120)].join(',');
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key)!.push(m);
    }
    for(const [key,matrices] of cells){
      const mass=new THREE.InstancedMesh(crowns.geometry,crowns.material,matrices.length);
      matrices.forEach((m,i)=>mass.setMatrixAt(i,m));
      mass.castShadow=mass.receiveShadow=true;
      root.add(mass);
      const [x,z]=key.split(',').map(Number);
      const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
      mesh.receiveShadow=false;
      root.add(mesh);
      tiles.push({mass,full:crowns.geometry,mesh,x:x*120,z:z*120});
    }
  }
  function update(eye:THREE.Vector3,range:number,time:number){
    wind.value=time;
    for(const {mesh,mass,full,x,z} of tiles){
      const d=(eye.x-x)**2+(eye.z-z)**2+eye.y**2;
      mesh.visible=d<(range+70)**2;
      mass.geometry=d<(range*1.8+150)**2?full:proxy;
    }
  }
  return {attach,update};
}
