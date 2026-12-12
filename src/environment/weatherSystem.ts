import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { getPresetSolarPosition, SolarSolution, TimePreset } from '../gis/solarPosition';
import { PbrMaterialLibrary } from '../materials/pbrLibrary';

export type WeatherPreset = 'clear' | 'overcast' | 'rain';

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
    scene.add(this.sky);

    this.hemiLight = new THREE.HemisphereLight(0xe4eef7, 0x4f5a4a, 0.65);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ea, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 2200;
    const shadowSpan = 680;
    this.sunLight.shadow.camera.left = -shadowSpan;
    this.sunLight.shadow.camera.right = shadowSpan;
    this.sunLight.shadow.camera.top = shadowSpan;
    this.sunLight.shadow.camera.bottom = -shadowSpan;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.03;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // 亚热带阵雨粒子层（跟随主相机周围 260m 范围循环下落）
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

  public setShadowQuality(mapSize: 1024 | 2048) {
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

    // 1. 大气散射天空参数与 PMREM IBL 烘焙
    const turbidity = isRain ? 14 : isOvercast ? 11 : time === 'dusk' ? 8.5 : 4.2;
    const rayleigh = isRain || isOvercast ? 0.55 : time === 'dusk' || time === 'dawn' ? 2.4 : 1.35;

    const u = this.sky.material.uniforms;
    u['turbidity'].value = turbidity;
    u['rayleigh'].value = rayleigh;
    u['mieCoefficient'].value = isRain ? 0.02 : 0.004;
    u['mieDirectionalG'].value = 0.82;
    u['sunPosition'].value.copy(solar.direction);

    this.sky.visible = !isNight && !isRain;

    const envScene = new THREE.Scene();
    if (isNight) {
      envScene.background = new THREE.Color(0x0c1526);
    } else if (isRain || isOvercast) {
      envScene.background = new THREE.Color(isRain ? 0x6e7b88 : 0x9aa7b4);
    } else {
      const envSky = new Sky();
      envSky.scale.setScalar(200);
      envSky.material.uniforms['turbidity'].value = turbidity;
      envSky.material.uniforms['rayleigh'].value = rayleigh;
      envSky.material.uniforms['mieCoefficient'].value = 0.004;
      envSky.material.uniforms['mieDirectionalG'].value = 0.82;
      envSky.material.uniforms['sunPosition'].value.copy(solar.direction);
      envScene.add(envSky);
    }

    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(envScene, 0.035);
    this.scene.environment = this.envRT.texture;

    // 2. 背景、雾效与主太阳光阴影强度
    if (isNight) {
      this.scene.background = new THREE.Color(0x0a111e);
      this.scene.fog = new THREE.FogExp2(0x0a111e, isRain ? 0.00095 : 0.00055);
      this.sunLight.color.setHex(0x88b0f0);
      this.sunLight.intensity = 0.36;
      this.sunLight.position.set(-280, 460, -240);
      this.hemiLight.color.setHex(0x1e3252);
      this.hemiLight.groundColor.setHex(0x0e141d);
      this.hemiLight.intensity = 0.52;
      this.renderer.toneMappingExposure = 1.06;
    } else {
      const sunDist = 850;
      this.sunLight.position.copy(solar.direction).multiplyScalar(sunDist);

      if (isRain) {
        this.scene.background = new THREE.Color(0x6b7785);
        this.scene.fog = new THREE.FogExp2(0x6b7785, 0.00105);
        this.sunLight.color.setHex(0xc8d4e0);
        this.sunLight.intensity = 0.65;
        this.hemiLight.color.setHex(0x94a3b8);
        this.hemiLight.groundColor.setHex(0x3a433d);
        this.hemiLight.intensity = 0.95;
        this.renderer.toneMappingExposure = 0.94;
      } else if (isOvercast) {
        this.sky.visible = false;
        this.scene.background = new THREE.Color(0xa6b3c0);
        this.scene.fog = new THREE.FogExp2(0xa6b3c0, 0.00068);
        this.sunLight.color.setHex(0xe2e8f0);
        this.sunLight.intensity = 1.05;
        this.hemiLight.color.setHex(0xcbd5e1);
        this.hemiLight.groundColor.setHex(0x4a5448);
        this.hemiLight.intensity = 1.05;
        this.renderer.toneMappingExposure = 0.96;
      } else if (time === 'dawn') {
        this.scene.background = null;
        this.scene.fog = new THREE.FogExp2(0xd9c3b4, 0.00058);
        this.sunLight.color.setHex(0xffb982);
        this.sunLight.intensity = 1.75;
        this.hemiLight.color.setHex(0xfce1cc);
        this.hemiLight.groundColor.setHex(0x48423d);
        this.hemiLight.intensity = 0.68;
        this.renderer.toneMappingExposure = 0.94;
      } else if (time === 'dusk') {
        this.scene.background = null;
        this.scene.fog = new THREE.FogExp2(0xdfb095, 0.00058);
        this.sunLight.color.setHex(0xff9654);
        this.sunLight.intensity = 1.85;
        this.hemiLight.color.setHex(0xfad4b4);
        this.hemiLight.groundColor.setHex(0x433630);
        this.hemiLight.intensity = 0.62;
        this.renderer.toneMappingExposure = 0.92;
      } else {
        // 广州正午晴空：降低高空俯瞰粉白灰雾，强化阳光受光面与阴影面立体对比
        this.scene.background = null;
        this.scene.fog = new THREE.FogExp2(0xcfe0f0, 0.00018);
        this.sunLight.color.setHex(0xfff4e2);
        this.sunLight.intensity = 2.18;
        this.hemiLight.color.setHex(0xd8e8f8);
        this.hemiLight.groundColor.setHex(0x3a4634);
        this.hemiLight.intensity = 0.54;
        this.renderer.toneMappingExposure = 0.94;
      }
    }

    // 3. 联动 PBR 雨天湿滑反射与夜间室内亮灯系数
    this.pbr.setWetness(isRain ? 1.0 : isOvercast ? 0.15 : 0.0);
    const nightFactor = isNight ? 1.0 : time === 'dusk' ? 0.52 : time === 'dawn' ? 0.32 : isRain ? 0.25 : 0.0;
    this.pbr.setNightIllumination(nightFactor);

    this.rainPoints.visible = isRain;
  }

  public update(dt: number, cameraPos: THREE.Vector3) {
    // 太阳阴影盒跟随相机焦点中心，确保 1.4km 全校任意角落均有清晰建筑实时阴影
    this.sunLight.target.position.set(
      THREE.MathUtils.clamp(cameraPos.x, -420, 780),
      0,
      THREE.MathUtils.clamp(cameraPos.z, -480, 450)
    );
    const offset = this.lastSolar.direction.clone().multiplyScalar(850);
    if (this.currentTime !== 'night') {
      this.sunLight.position.copy(this.sunLight.target.position).add(offset);
    }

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
