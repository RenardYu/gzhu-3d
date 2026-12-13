import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { getPresetSolarPosition, SolarSolution, TimePreset } from '../gis/solarPosition';
import { PbrMaterialLibrary } from '../materials/pbrLibrary';

export type WeatherPreset = 'clear' | 'overcast' | 'rain';

/**
 * 构建物理受控的 PMREM 环境反射天穹球（峰值亮度严格控制在 <= 1.15，彻底根治原生 Preetham Sky 60x 无界 HDR
 * 太阳晕光烘焙进 scene.environment 导致水平水面发白过曝与建筑浅色墙面死白无阴影的底层渲染问题！）
 */
function buildCalibratedEnvSkySphere(
  zenithHex: number,
  midSkyHex: number,
  horizonHex: number,
  groundHex: number,
  intensityScale: number
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(120, 32, 20);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);

  const cZenith = new THREE.Color(zenithHex).multiplyScalar(intensityScale);
  const cMid = new THREE.Color(midSkyHex).multiplyScalar(intensityScale);
  const cHorizon = new THREE.Color(horizonHex).multiplyScalar(intensityScale);
  const cGround = new THREE.Color(groundHex).multiplyScalar(intensityScale);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = THREE.MathUtils.clamp(pos.getY(i) / 120, -1, 1);
    if (ny >= 0.35) {
      const t = (ny - 0.35) / 0.65;
      tmp.lerpColors(cMid, cZenith, Math.pow(t, 0.8));
    } else if (ny >= 0.0) {
      const t = ny / 0.35;
      tmp.lerpColors(cHorizon, cMid, t);
    } else if (ny >= -0.18) {
      const t = (ny + 0.18) / 0.18;
      tmp.lerpColors(cGround, cHorizon, t);
    } else {
      tmp.copy(cGround);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    toneMapped: false
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * 广州大学真实天文日照与亚热带天气系统
 * 支持：清晨 / 正午 / 黄昏 / 夜晚 × 晴天 / 阴天 / 雨天（含 5500 颗动态雨丝粒子与湿滑地面反射）
 */
export class CampusWeatherSystem {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private pbr: PbrMaterialLibrary;

  private sky: Sky;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;

  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;

  private rainPoints: THREE.Points;
  private rainGeo: THREE.BufferGeometry;
  private readonly rainCount = 5500;

  private currentTime: TimePreset = 'noon';
  private currentWeather: WeatherPreset = 'clear';
  private lastSolar!: SolarSolution;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, pbr: PbrMaterialLibrary) {
    this.scene = scene;
    this.renderer = renderer;
    this.pbr = pbr;

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    this.sky = new Sky();
    this.sky.scale.setScalar(6500);
    // Thin, broken cloud cover projected on the upper sky hemisphere.
    const sky=this.sky.material;
    sky.uniforms.clearNoon={value:1};
    sky.fragmentShader=sky.fragmentShader.replace('void main()', `
      uniform float clearNoon;
      float skyHash(vec2 p) {
        vec3 q=fract(p.xyx*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float mist(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(skyHash(i),skyHash(i+vec2(1.,0.)),f.x),
                   mix(skyHash(i+vec2(0.,1.)),skyHash(i+1.),f.x),f.y);
      }
      void main()`).replace('gl_FragColor = vec4( retColor, 1.0 );',`
        vec2 p=direction.xz*1.35/(max(direction.y,0.)+.095);
        float clouds=mist(p)*.51+mist(2.5*p)*.26+mist(5.*p)*.13+mist(13.*p)*.07+mist(36.*p)*.03;
        float a=smoothstep(-.02,.19,direction.y);
        vec3 air=mix(vec3(.58,.81,1.),vec3(.15,.42,.82),smoothstep(-.04,.36,direction.y));
        vec3 sky=mix(air,vec3(1.23,1.29,1.36),smoothstep(.5,.76,clouds)*a);
        gl_FragColor=vec4(mix(retColor,sky,clearNoon*.83),1.);
      `);
    scene.add(this.sky);

    this.hemiLight = new THREE.HemisphereLight(0xd8e8f8, 0x3b4836, 0.48);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.92);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 2200;
    const shadowSpan = 660;
    this.sunLight.shadow.camera.left = -shadowSpan;
    this.sunLight.shadow.camera.right = shadowSpan;
    this.sunLight.shadow.camera.top = shadowSpan;
    this.sunLight.shadow.camera.bottom = -shadowSpan;
    this.sunLight.shadow.bias = -0.00032;
    this.sunLight.shadow.normalBias = 0.028;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.rainGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 280;
      positions[i * 3 + 1] = Math.random() * 130;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 280;
    }
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.42,
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    });
    this.rainPoints = new THREE.Points(this.rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    scene.add(this.rainPoints);

    this.applyEnvironment('noon', 'clear');
  }

  public getTime(): TimePreset {
    return this.currentTime;
  }

  public getWeather(): WeatherPreset {
    return this.currentWeather;
  }

  public getSolarSolution(): SolarSolution {
    return this.lastSolar;
  }

  public setShadowQuality(mapSize: number) {
    if (this.sunLight.shadow.mapSize.x === mapSize) return;
    this.sunLight.shadow.mapSize.set(mapSize, mapSize);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public applyEnvironment(time: TimePreset, weather: WeatherPreset) {
    this.currentTime = time;
    this.currentWeather = weather;

    const solar = getPresetSolarPosition(time);
    this.lastSolar = solar;

    const isNight = time === 'night';
    const isOvercast = weather === 'overcast';
    const isRain = weather === 'rain';

    // 1. 远景视觉天空球（仅作背景天际线渲染）
    const turbidity = isRain ? 14 : isOvercast ? 11 : time === 'dusk' ? 8.0 : 3.6;
    const rayleigh = isRain || isOvercast ? 0.55 : time === 'dusk' || time === 'dawn' ? 2.3 : 1.55;

    const u = this.sky.material.uniforms;
    u.clearNoon.value=time==='noon'?1:0;
    u['turbidity'].value = turbidity;
    u['rayleigh'].value = rayleigh;
    u['mieCoefficient'].value = isRain ? 0.02 : 0.0035;
    u['mieDirectionalG'].value = 0.82;
    u['sunPosition'].value.copy(solar.direction);

    this.sky.visible = !isNight && !isRain && !isOvercast;

    // 2. 受控蓝色天穹 PMREM IBL 烘焙（让至善湖与合益围涌自然映射碧蓝天空，同时建筑墙面保持立体明暗层次）
    const envScene = new THREE.Scene();
    let dome: THREE.Mesh;
    if (isNight) {
      dome = buildCalibratedEnvSkySphere(0x09162b, 0x10223e, 0x182d4c, 0x090e16, 0.45);
    } else if (isRain) {
      dome = buildCalibratedEnvSkySphere(0x364d63, 0x4c6276, 0x67798a, 0x252e29, 0.72);
    } else if (isOvercast) {
      dome = buildCalibratedEnvSkySphere(0x476887, 0x62809c, 0x849cb2, 0x2f3a31, 0.82);
    } else if (time === 'dawn') {
      dome = buildCalibratedEnvSkySphere(0x1f5596, 0x477cb5, 0xd49a74, 0x2d322c, 0.88);
    } else if (time === 'dusk') {
      dome = buildCalibratedEnvSkySphere(0x1b4b88, 0x4672a6, 0xd98a5c, 0x2c2b28, 0.86);
    } else {
      // 广州晴朗白昼：天顶深蔚蓝 -> 中天晴空蓝 -> 地平线清透浅蓝（水面 Fresnel 反射自然蔚蓝，绝不发白！）
      dome = buildCalibratedEnvSkySphere(0x16539e, 0x2d74bf, 0x6ea9dc, 0x293829, 0.92);
    }
    envScene.add(dome);

    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(envScene, 0.03);
    this.scene.environment = this.envRT.texture;
    dome.geometry.dispose();
    (dome.material as THREE.Material).dispose();

    // 3. 背景、大气薄雾与主太阳阴影光比
    if (isNight) {
      this.scene.background = new THREE.Color(0x0a111e);
      this.scene.fog = new THREE.FogExp2(0x0a111e, isRain ? 0.0009 : 0.0005);
      this.sunLight.color.setHex(0x88b0f0);
      this.sunLight.intensity = 0.36;
      this.sunLight.position.set(-280, 460, -240);
      this.hemiLight.color.setHex(0x607698);
      this.hemiLight.groundColor.setHex(0x474846);
      this.hemiLight.intensity = .67;
      this.renderer.toneMappingExposure = 1.02;
    } else {
      const sunDist = 850;
      this.sunLight.position.copy(solar.direction).multiplyScalar(sunDist);

      if (isRain) {
        this.scene.background = new THREE.Color(0x647484);
        this.scene.fog = new THREE.FogExp2(0x647484, 0.00088);
        this.sunLight.color.setHex(0xc8d4e0);
        this.sunLight.intensity = 0.72;
        this.hemiLight.color.setHex(0x8fa4b8);
        this.hemiLight.groundColor.setHex(0x323b35);
        this.hemiLight.intensity = 0.78;
        this.renderer.toneMappingExposure = 0.92;
      } else if (isOvercast) {
        this.scene.background = new THREE.Color(0x96abc0);
        this.scene.fog = new THREE.FogExp2(0x96abc0, 0.00055);
        this.sunLight.color.setHex(0xe2e8f0);
        this.sunLight.intensity = 1.08;
        this.hemiLight.color.setHex(0xb8cbe0);
        this.hemiLight.groundColor.setHex(0x3d473b);
        this.hemiLight.intensity = 0.78;
        this.renderer.toneMappingExposure = 0.92;
      } else if (time === 'dawn') {
        this.scene.background = null;
        this.scene.fog = new THREE.FogExp2(0xd4c0b2, 0.00046);
        this.sunLight.color.setHex(0xffb982);
        this.sunLight.intensity = 1.68;
        this.hemiLight.color.setHex(0xf6dcc6);
        this.hemiLight.groundColor.setHex(0x3e3934);
        this.hemiLight.intensity = 0.56;
        this.renderer.toneMappingExposure = 0.9;
      } else if (time === 'dusk') {
        this.scene.background = null;
        this.scene.fog = new THREE.FogExp2(0xd8ac92, 0.00046);
        this.sunLight.color.setHex(0xff9654);
        this.sunLight.intensity = 1.76;
        this.hemiLight.color.setHex(0xf6cfa8);
        this.hemiLight.groundColor.setHex(0x3d312b);
        this.hemiLight.intensity = 0.52;
        this.renderer.toneMappingExposure = 0.89;
      } else {
        // 广州晴朗日间：极低雾气浓度（避免高空俯瞰湖水与深灰马路被灰白雾冲淡！），清晰阳面/阴面建筑体块对比
        this.scene.background = null;
        this.scene.fog = new THREE.FogExp2(0xc3d9e6, 0.00076);
        this.sunLight.color.setHex(0xfff4e2);
        this.sunLight.intensity = 2.18;
        this.hemiLight.color.setHex(0xc8dff6);
        this.hemiLight.groundColor.setHex(0xb4b49c);
        this.hemiLight.intensity = .96;
        this.renderer.toneMappingExposure = 1.03;
      }
    }

    // 4. 联动 PBR 雨天湿滑反射与夜间室内亮灯系数
    this.pbr.setWetness(isRain ? 1.0 : isOvercast ? 0.15 : 0.0);
    const nightFactor =
      isNight ? 1.0 : time === 'dusk' ? 0.52 : time === 'dawn' ? 0.32 : isRain ? 0.25 : 0.0;
    this.pbr.setNightIllumination(nightFactor);

    this.rainPoints.visible = isRain;
  }

  public frameShadows(center:THREE.Vector3,extent:number) {
    const cam=this.sunLight.shadow.camera;
    Object.assign(cam,{left:-extent,right:extent,top:extent,bottom:-extent});
    cam.updateProjectionMatrix();
    this.sunLight.target.position.set(center.x,0,center.z);
    const offset=this.currentTime==='night'?new THREE.Vector3(-280,460,-240):
      this.lastSolar.direction.clone().multiplyScalar(850);
    this.sunLight.position.copy(this.sunLight.target.position).add(offset);
  }

  public update(dt: number, cameraPos: THREE.Vector3) {
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(cameraPos.x, 0, cameraPos.z);
      const pos = this.rainGeo.attributes.position as THREE.BufferAttribute;
      const fall = 58 * dt;
      const windX = 7 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        let y = pos.getY(i) - fall;
        let x = pos.getX(i) + windX;
        if (y < 0) {
          y = 125 + Math.random() * 10;
          x = (Math.random() - 0.5) * 280;
        }
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    }
  }
}
