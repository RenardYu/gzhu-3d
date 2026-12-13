import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

// The main lake uses a single planar pass. No screen-space history is
// required: the projector stays attached to the previous virtual camera.
export function createLake(geometry: THREE.BufferGeometry, waves: THREE.Texture) {
  const shader = {
    name: 'Zhishan',
    uniforms: {
      color:{value:null}, textureMatrix:{value:null}, tDiffuse:{value:null},
      ripples:{value:null}, seconds:{value:0}, daylight:{value:1}, useMirror:{value:false}
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform mat4 textureMatrix;
      attribute vec3 color;
      varying vec3 bed, world;
      varying vec4 projected;
      void main(){
        bed=color;
        world=(modelMatrix*vec4(position,1.)).xyz;
        projected=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D tDiffuse, ripples;
      uniform bool useMirror;
      uniform float seconds, daylight;
      varying vec3 bed,world;
      varying vec4 projected;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 eye=normalize(cameraPosition-world);
        vec2 a=texture2D(ripples,world.xz/13.+seconds*vec2(.011,.02)).rg-.5;
        vec2 b=texture2D(ripples,world.zx/3.7-seconds*vec2(.031,.013)).gr-.5;
        vec2 swell=a+.46*b;
        vec3 n=normalize(vec3(swell.x*.26,1.,swell.y*.26));
        float facing=clamp(dot(eye,n),0.,1.);
        float fresnel=.105+.57*pow(1.-facing,4.);
        vec3 sky=vec3(.19,.36,.52)*daylight;
        if(useMirror && projected.w>0.){
          vec2 p=projected.xy/projected.w+swell*vec2(.019,.056);
          vec2 edge=min(p,1.-p);
          vec3 mirror=texture2D(tDiffuse,clamp(p,.001,.999)).rgb;
          sky=mix(sky,min(mirror,vec3(1.45)),smoothstep(.0,.026,min(edge.x,edge.y)));
        }
        vec3 water=mix(bed*daylight,sky,fresnel);
        gl_FragColor=vec4(water, .94+.06*fresnel);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };
  geometry.rotateX(Math.PI/2);
  const surface = new Reflector(geometry, { shader, multisample:0,textureWidth:16,textureHeight:16 });
  surface.name='Zhishan';
  surface.rotation.x = -Math.PI/2;
  surface.position.y=.245;
  surface.userData.keep=true;
  const mat = surface.material as THREE.ShaderMaterial;
  mat.transparent=true;
  mat.uniforms.ripples.value=waves;
  const reflect = surface.onBeforeRender;
  let last=-10;
  const previous = new THREE.Matrix4();
  surface.onBeforeRender = (renderer,scene,camera,geo,material,group) => {
    const size=surface.getRenderTarget().width;
    const u=mat.uniforms;
    const enabled = size>16 && camera instanceof THREE.PerspectiveCamera && camera.position.y<300;
    u.useMirror.value=enabled;
    // Reproject the last mirrored frame for stationary shots. Waves still
    // animate at display frequency. Moving cameras update more frequently.
    const moving=!camera.matrixWorld.equals(previous);
    const interval=size>=1024?0:moving?1/24:.28;
    if (enabled && (last<0 || u.seconds.value-last > interval)) {
      previous.copy(camera.matrixWorld);
      const requested = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate=false;
      reflect.call(surface,renderer,scene,camera,geo,material,group);
      renderer.shadowMap.needsUpdate=requested;
      last=u.seconds.value;
    } else if(!enabled) last=-10;
    mat.uniformsNeedUpdate=true;
  };
  return surface;
}
