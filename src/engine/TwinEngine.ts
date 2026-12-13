import {galleryDeck} from '../data/cultureGallery';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { profiles, Quality, qualityFor } from './quality';
import { batchCampus } from './batch';
import { island, shore, lagoon, islet, walkTargets, inLake } from '../data/campusSurvey';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AERIAL_PRESETS,
  BUILDING_MAP,
  BUILDING_REGISTRY,
  BuildingRecord
} from '../data/buildingRegistry';
import { CAMPUS_ROADS, getBuildingEntryPoint } from '../data/roadNetwork';
import { metersToGcj02, metersToWgs84 } from '../gis/coordinates';
import { TimePreset } from '../gis/solarPosition';
import { createPbrMaterialLibrary, PbrMaterialLibrary } from '../materials/pbrLibrary';
import { CollisionWorld } from '../navigation/collisionWorld';
import { computeCampusRoute, RouteSolution } from '../navigation/pathfinder';
import { buildLandmarksAndSports } from '../buildings/landmarks';
import { buildAcademicZone } from '../buildings/academicZone';
import { buildLivingZone } from '../buildings/livingZone';
import {
  AnimatedSwan,
  buildTerrainWaterAndRoads,
  HEYIWEI_CULVERT_PTS,
  HEYIWEI_TEACHING_INLET_PTS,
  HEYIWEI_UPSTREAM_PTS,
  HEYIWEI_WEST_OUTFALL_PTS,
  MovingTraffic
} from '../environment/terrainAndRoads';
import { buildSubtropicalVegetationAndFurniture } from '../environment/vegetation';
import { CampusWeatherSystem, WeatherPreset } from '../environment/weatherSystem';

export type ViewMode = 'drone' | 'firstPerson' | 'orthoMap';

interface CameraFlight {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
}

export interface TelemetryData {
  fps: number;
  gcjLat: number;
  gcjLng: number;
  wgsLat: number;
  wgsLng: number;
  altitudeM: number;
  solarInfo: string;
}

// Raycaster still visits a mesh hidden by a parent LOD branch.
function isVisibleMesh(mesh: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = mesh; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

const EYE_HEIGHT_METERS = 1.7; // 真实成年人平视眼睛高度 1.70 米

export class TwinEngine {
  private container: HTMLElement;
  private labelsLayer: HTMLElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;

  private scene: THREE.Scene;
  private perspCamera: THREE.PerspectiveCamera;
  private orthoCamera: THREE.OrthographicCamera;
  private activeCamera: THREE.Camera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;

  private pbr: PbrMaterialLibrary;
  private weather: CampusWeatherSystem;
  private collisions = new CollisionWorld();

  private pickables: THREE.Object3D[] = [];
  private lods: THREE.LOD[] = [];
  private swans: AnimatedSwan[] = [];
  private traffic: MovingTraffic[] = [];

  private selectionRing: THREE.Mesh;
  private routeMesh: THREE.Mesh | null = null;
  private activeRoute: RouteSolution | null = null;

  private labelEls = new Map<string, HTMLButtonElement>();
  private labelsVisible = false;
  private immersive = false;
  private velocity = new THREE.Vector3();
  private lake: Reflector;
  private updateLeaves: ReturnType<typeof buildSubtropicalVegetationAndFurniture>;
  private quality = qualityFor(new URLSearchParams(location.search).get('quality'));
  private pixelRatio = 1;
  private shadowAt = -1;
  private slowWindows = 0;
  private selectedBuildingId: string | null = null;
  private viewMode: ViewMode = 'drone';
  private isAutoCruising = false;
  private cruiseAngle = 0.4;

  private flight: CameraFlight | null = null;
  private raycaster = new THREE.Raycaster();
  private pointerDown = new THREE.Vector2();

  // 第一人称物理状态（1.70m 眼高 + 步行/奔跑 + 9.8m/s² 重力 + OBB 墙壁碰撞）
  private fpYaw = 0;
  private fpPitch = 0;
  private fpFeetY = 0;
  private fpVelY = 0;
  private fpBobTimer = 0;
  private keys = new Set<string>();
  private padDirs = new Set<string>();
  private fpDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // 自适应画质与遥测统计
  private clock = new THREE.Clock();
  private frameCounter = 0;
  private fpsAccum = 0;
  private currentFps = 60;


  private onSelectBuilding?: (b: BuildingRecord) => void;
  private onTelemetry?: (t: TelemetryData) => void;

  constructor(
    container: HTMLElement,
    labelsLayer: HTMLElement,
    minimapCanvas: HTMLCanvasElement,
    onSelectBuilding?: (b: BuildingRecord) => void,
    onTelemetry?: (t: TelemetryData) => void
  ) {
    this.container = container;
    this.labelsLayer = labelsLayer;
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext('2d')!;
    this.onSelectBuilding = onSelectBuilding;
    this.onTelemetry = onTelemetry;

    this.scene = new THREE.Scene();

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.perspCamera = new THREE.PerspectiveCamera(44, aspect, 0.4, 5500);
    this.perspCamera.position.set(-181, 46, 181);

    const orthoHalfH = Math.max(635,740/aspect);
    this.orthoCamera = new THREE.OrthographicCamera(
      -orthoHalfH * aspect,
      orthoHalfH * aspect,
      orthoHalfH,
      -orthoHalfH,
      1,
      3000
    );
    this.orthoCamera.position.set(160, 1200, -55);
    this.orthoCamera.up.set(0, 0, -1); // 正交地图上北下南 (-Z 为正北)
    this.orthoCamera.lookAt(160, 0, -55);

    this.activeCamera = this.perspCamera;

    // WebGL 2 高精度渲染器（启用对数深度缓冲防止 1.5km 大尺度路面 Z-fighting 闪烁）
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
      preserveDrawingBuffer: false
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.perspCamera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 1650;
    this.controls.target.set(-52, 13, 25);

    this.pbr = createPbrMaterialLibrary();
    this.weather = new CampusWeatherSystem(this.scene, this.renderer, this.pbr);

    // 构建 广州大学（大学城校区）全场景
    const campusRoot = new THREE.Group();
    const envRes = buildTerrainWaterAndRoads(campusRoot, this.pbr, this.pickables, this.collisions);
    this.swans = envRes.swans;
    this.traffic = envRes.traffic;

    buildLandmarksAndSports(campusRoot, this.pbr, this.collisions, this.pickables, this.lods);
    buildAcademicZone(campusRoot, this.pbr, this.collisions, this.pickables, this.lods);
    const courtyardCanopies = buildLivingZone(campusRoot, this.pbr, this.collisions, this.pickables, this.lods);
    this.updateLeaves=buildSubtropicalVegetationAndFurniture(campusRoot, this.pbr, envRes.carriagewaySamples, courtyardCanopies);
    this.lake = campusRoot.getObjectByName('Zhishan') as Reflector;
    batchCampus(campusRoot,new Set<THREE.Object3D>([
      ...this.swans.map(s=>s.group), ...this.traffic.map(v=>v.mesh)
    ]),this.pickables);
    this.scene.add(campusRoot);
    this.setQuality(this.quality);

    // 建筑选中地面定位框
    const ringGeo = new THREE.RingGeometry(24, 27, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.position.y = 0.45;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    this.initLabels();
    this.setLabelsVisible(false);
    this.bindEvents();
    this.applyUrlQueryPreset();
    this.animate();
  }

  private initLabels() {
    for (const b of BUILDING_REGISTRY) {
      const btn = document.createElement('button');
      btn.className = 'campus-label';
      const confColor =
        b.confidence === 'VERIFIED'
          ? '#10b981'
          : b.confidence === 'CROSS_CHECKED'
            ? '#38bdf8'
            : '#f59e0b';
      btn.innerHTML = `<span class="label-dot" style="background:${confColor}"></span><span>${b.shortName}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.isAutoCruising = false;
        this.focusBuilding(b.id, true);
      });
      this.labelsLayer.appendChild(btn);
      this.labelEls.set(b.id, btn);
    }
  }

  private applyUrlQueryPreset() {
    const params = new URLSearchParams(window.location.search);
    const time = params.get('time') as TimePreset | null;
    const weather = params.get('weather') as WeatherPreset | null;
    if (time || weather) {
      this.setEnvironment(time && ['noon','dawn','dusk','night'].includes(time)?time:'noon',
        weather && ['overcast','rain','clear'].includes(weather)?weather:'clear');
    }
    const building = params.get('focus');
    if (building && BUILDING_MAP.has(building)) {
      this.focusBuilding(building, true);
    }
    const walk=params.get('walk');
    if(walk && BUILDING_MAP.has(walk))this.teleportFirstPersonTo(walk,params.get('level')==='2');
    this.setImmersive(params.get('immersive')==='1');
    const preset = params.get('preset');
    if (preset) {
      this.flyToAerialPreset(preset);
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if(e.code==='Escape') this.setImmersive(false);
      if(e.code==='KeyI' && !e.repeat) this.setImmersive(!this.immersive);
      if (e.target instanceof HTMLSelectElement) return;
      this.keys.add(e.code);
      if (!e.repeat && e.code === 'Space' && this.viewMode === 'firstPerson' && Math.abs(this.fpVelY) < 0.05) {
        this.fpVelY = 4.2;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    const dom = this.renderer.domElement;
    let touchMove: {id:number;x:number;y:number}|null=null;
    const reset = ()=>{touchMove=null;this.fpDragging=false; this.keys.clear(); this.padDirs.clear(); this.velocity.setScalar(0);};
    window.addEventListener('blur', reset);
    dom.addEventListener('pointercancel',reset);
    dom.addEventListener('dblclick',()=>this.setImmersive(!this.immersive));
    dom.addEventListener('pointerdown', (e) => {
      (document.activeElement as HTMLElement)?.blur();
      dom.setPointerCapture(e.pointerId);
      if(e.pointerType==='touch' && this.immersive && this.viewMode==='firstPerson' && e.clientX<dom.clientWidth*.45){
        touchMove={id:e.pointerId,x:e.clientX,y:e.clientY};
        return;
      }
      this.pointerDown.set(e.clientX, e.clientY);
      if (this.viewMode === 'firstPerson') {
        this.fpDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if(touchMove?.id===e.pointerId){
        const dx=e.clientX-touchMove.x,dy=e.clientY-touchMove.y;
        this.setPadDirection('forward',dy<-10); this.setPadDirection('backward',dy>10);
        this.setPadDirection('left',dx<-10);this.setPadDirection('right',dx>10);
        return;
      }
      if (this.viewMode === 'firstPerson' && this.fpDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.fpYaw -= dx * 0.0042;
        this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - dy * 0.0034, -0.75, 0.78);
        return;
      }

      if (!this.immersive && e.buttons===0 && this.viewMode !== 'firstPerson' && e.pointerType === 'mouse') {
        const rect = dom.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        this.raycaster.setFromCamera(ndc, this.activeCamera);
        const hits = this.raycaster.intersectObjects(this.pickables.filter(isVisibleMesh), false);
        dom.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
    });

    dom.addEventListener('pointerup', (e) => {
      if(touchMove?.id===e.pointerId){touchMove=null;this.padDirs.clear();return;}
      this.fpDragging = false;
      if (this.immersive) return;
      if (Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y) > 6) return;

      const rect = dom.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.activeCamera);
      const hits = this.raycaster.intersectObjects(this.pickables.filter(isVisibleMesh), false);
      if (hits.length > 0) {
        const bid = hits[0].object.userData.buildingId as string | undefined;
        if (bid) {
          this.isAutoCruising = false;
          this.focusBuilding(bid, this.viewMode === 'drone');
        }
      }
    });
  }

  private handleResize = () => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;

    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();

    const orthoHalfH = Math.max(635,740/aspect);
    this.orthoCamera.left = -orthoHalfH * aspect;
    this.orthoCamera.right = orthoHalfH * aspect;
    this.orthoCamera.top = orthoHalfH;
    this.orthoCamera.bottom = -orthoHalfH;
    this.orthoCamera.updateProjectionMatrix();

    this.renderer.setSize(w, h);
  };

  public setPadDirection(dir: string, active: boolean) {
    if (active) this.padDirs.add(dir);
    else this.padDirs.delete(dir);
  }

  public getViewMode(): ViewMode {
    return this.viewMode;
  }

  public setViewMode(mode: ViewMode) {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    this.velocity.setScalar(0);
    this.perspCamera.fov = mode==='firstPerson'?66:44;
    this.perspCamera.near = mode==='firstPerson'?.09:.4;
    this.perspCamera.updateProjectionMatrix();
    this.flight = null;
    this.isAutoCruising = false;
    this.padDirs.clear();

    if (mode === 'orthoMap') {
      this.activeCamera = this.orthoCamera;
      this.controls.enabled = false;
    } else if (mode === 'firstPerson') {
      this.activeCamera = this.perspCamera;
      this.controls.enabled = false;
      // 若当前相机过高，默认降落到图书馆前广场或当前选中建筑入口处
      if (this.perspCamera.position.y > 4 || inLake(this.perspCamera.position.x,this.perspCamera.position.z)) {
        const anchor = this.selectedBuildingId
          ? getBuildingEntryPoint(this.selectedBuildingId)
          : { x: 12, z: 103 };
        const spawn = anchor ?? { x: 12, z: 103 };
        this.fpFeetY = 0;
        this.perspCamera.position.set(spawn.x, EYE_HEIGHT_METERS, spawn.z);
        this.fpYaw = 0;
        this.fpPitch = 0.03;
      } else {
        this.fpFeetY = Math.max(0, this.perspCamera.position.y - EYE_HEIGHT_METERS);
        const dir = new THREE.Vector3();
        this.perspCamera.getWorldDirection(dir);
        this.fpYaw = Math.atan2(-dir.x, -dir.z);
        this.fpPitch = 0;
      }
      this.fpVelY = 0;
    } else {
      this.activeCamera = this.perspCamera;
      this.controls.enabled = true;
      if (this.perspCamera.position.y < 25) {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.perspCamera.quaternion);
        this.controls.target.copy(this.perspCamera.position).addScaledVector(fwd, 55);
        this.controls.target.y = 6;
        this.perspCamera.position.y = 75;
      }
      this.controls.update();
    }
  }

  public focusBuilding(id: string, flyCamera = true) {
    const rec = BUILDING_MAP.get(id);
    if (!rec) return;

    this.selectedBuildingId = id;
    this.labelEls.forEach((el, key) => el.classList.toggle('active', key === id));

    const radiusScale = id === 'culture-gallery' ? .6 : Math.max(rec.dimensions.length, rec.dimensions.width) / 48;
    this.selectionRing.position.set(rec.meterPos.x, 0.45, rec.meterPos.z);
    this.selectionRing.scale.setScalar(THREE.MathUtils.clamp(radiusScale, 0.5, 2.6));
    this.selectionRing.visible = !this.immersive;

    if (flyCamera) {
      if (this.viewMode !== 'drone') this.setViewMode('drone');
      const endTarget = new THREE.Vector3(rec.meterPos.x, rec.dimensions.height * 0.38, rec.meterPos.z);
      const endPos = new THREE.Vector3(
        rec.meterPos.x + rec.cameraViewOffset.x,
        rec.cameraViewOffset.y,
        rec.meterPos.z + rec.cameraViewOffset.z
      );
      this.flight = {
        startPos: this.perspCamera.position.clone(),
        endPos,
        startTarget: this.controls.target.clone(),
        endTarget,
        elapsed: 0,
        duration: 1.25
      };
    }

    this.onSelectBuilding?.(rec);
  }

  public teleportFirstPersonTo(buildingId: string, upper = false) {
    const rec = BUILDING_MAP.get(buildingId);
    const entry = getBuildingEntryPoint(buildingId);
    if (!rec || !entry) return;

    this.setViewMode('firstPerson');
    const level = upper && buildingId === 'culture-gallery' ? galleryDeck : 0;
    this.fpFeetY = this.collisions.resolvePlayerMovement(entry.x,entry.z,entry.x,entry.z,level).groundY;
    this.velocity.setScalar(0);
    this.fpVelY = 0;
    this.perspCamera.position.set(entry.x, this.fpFeetY+EYE_HEIGHT_METERS, entry.z);
    const target = walkTargets[buildingId];
    const dx = (target?.[0] ?? rec.meterPos.x) - entry.x;
    const dz = (target?.[1] ?? rec.meterPos.z) - entry.z;
    this.fpYaw = Math.atan2(-dx, -dz);
    this.fpPitch = buildingId==='culture-gallery' ? .025 : target ? 0.24 : 0.06;
  }

  public flyToAerialPreset(presetId: string) {
    const preset = AERIAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.isAutoCruising = false;
    if (this.viewMode !== 'drone') this.setViewMode('drone');
    this.flight = {
      startPos: this.perspCamera.position.clone(),
      endPos: new THREE.Vector3(preset.camPos.x, preset.camPos.y, preset.camPos.z),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(preset.target.x, preset.target.y, preset.target.z),
      elapsed: 0,
      duration: 1.35
    };
  }

  public get cruising(){ return this.isAutoCruising; }

  public toggleAutoCruise(): boolean {
    if (this.viewMode !== 'drone') this.setViewMode('drone');
    this.flight = null;
    this.isAutoCruising = !this.isAutoCruising;
    return this.isAutoCruising;
  }

  public setEnvironment(time: TimePreset, weather: WeatherPreset) {
    this.weather.applyEnvironment(time, weather);
    this.shadowAt=-1;
  }

  public getTimePreset(): TimePreset {
    return this.weather.getTime();
  }

  public getWeatherPreset(): WeatherPreset {
    return this.weather.getWeather();
  }

  public getQuality() { return this.quality; }

  public setQuality(q:Quality) {
    this.quality=q;
    const p=profiles[q];
    this.pixelRatio=Math.min(window.devicePixelRatio,p.pixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.weather.setShadowQuality(p.shadow);
    this.shadowAt=-1;
    this.slowWindows=0;
    const size=p.reflection||16;
    this.lake.getRenderTarget().setSize(size,size);
    for(const lod of this.lods) {
      if(lod.levels[1]) lod.levels[1].distance=p.distance;
    }
  }

  public setImmersive(active:boolean) {
    this.immersive=active;
    this.padDirs.clear();
    document.body.classList.toggle('immersive',active);
    this.selectionRing.visible=!active && !!this.selectedBuildingId;
    if(this.routeMesh) this.routeMesh.visible=!active;
    this.renderer.domElement.style.cursor=active?'default':'grab';
  }

  public setLabelsVisible(visible: boolean) {
    this.labelsVisible = visible;
    this.labelsLayer.style.display = visible ? 'block' : 'none';
  }

  /**
   * 规划并渲染估算的 3D 校园道路导航路线（支持跨博雅桥高程贴合）
   */
  public showNavigationRoute(fromId: string, toId: string): RouteSolution | null {
    this.clearNavigationRoute();
    const route = computeCampusRoute(fromId, toId, this.collisions);
    if (!route || route.points.length < 2) return null;

    const curve = new THREE.CatmullRomCurve3(route.points, false, 'catmullrom', 0.18);
    const tubeGeo = new THREE.TubeGeometry(curve, Math.max(36, route.points.length * 3), .26, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.95,
      roughness: 0.25
    });
    this.routeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.routeMesh.visible=!this.immersive;
    this.scene.add(this.routeMesh);
    this.activeRoute = route;

    // 调整无人机镜头俯瞰整条导航路线中点
    if (this.viewMode === 'drone') {
      const mid = route.points[Math.floor(route.points.length * 0.5)];
      const span = Math.max(160, route.distanceMeters * 0.55);
      this.flight = {
        startPos: this.perspCamera.position.clone(),
        endPos: new THREE.Vector3(mid.x + span * 0.35, span * 0.68, mid.z + span * 0.65),
        startTarget: this.controls.target.clone(),
        endTarget: new THREE.Vector3(mid.x, 4, mid.z),
        elapsed: 0,
        duration: 1.2
      };
    }

    return route;
  }

  public clearNavigationRoute() {
    if (this.routeMesh) {
      this.scene.remove(this.routeMesh);
      this.routeMesh.geometry.dispose();
      (this.routeMesh.material as THREE.Material).dispose();
      this.routeMesh = null;
    }
    this.activeRoute = null;
  }

  public captureSnapshotDataUrl(): string {
    this.renderer.info.reset();
    const fog=this.scene.fog;
    if(this.viewMode==='orthoMap')this.scene.fog=null;
    this.renderer.render(this.scene, this.activeCamera);
    this.scene.fog=fog;
    return this.renderer.domElement.toDataURL('image/png');
  }

  private updateFirstPerson(dt: number) {
    const euler = new THREE.Euler(this.fpPitch, this.fpYaw, 0, 'YXZ');
    this.perspCamera.quaternion.setFromEuler(euler);

    const isRunning = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = isRunning ? 5.2 : 1.75; // 真实成年人步速 1.75m/s，奔跑 5.2m/s

    const fwd = new THREE.Vector3(-Math.sin(this.fpYaw), 0, -Math.cos(this.fpYaw));
    const right = new THREE.Vector3(Math.cos(this.fpYaw), 0, -Math.sin(this.fpYaw));
    const delta = new THREE.Vector3();

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.padDirs.has('forward')) {
      delta.add(fwd);
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.padDirs.has('backward')) {
      delta.sub(fwd);
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.padDirs.has('left')) {
      delta.sub(right);
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.padDirs.has('right')) {
      delta.add(right);
    }

    const prevX = this.perspCamera.position.x;
    const prevZ = this.perspCamera.position.z;
    this.velocity.lerp(delta.normalize().multiplyScalar(moveSpeed),1-Math.exp(-11*dt));
    const targetX=prevX+this.velocity.x*dt;
    const targetZ=prevZ+this.velocity.z*dt;
    this.fpBobTimer+=dt*(isRunning?13:8);

    // OBB 建筑墙体碰撞与博雅桥可踏上桥面高程检测
    const res = this.collisions.resolvePlayerMovement(prevX, prevZ, targetX, targetZ, this.fpFeetY);

    // 重力与台阶平滑过渡 (g = 9.8 m/s²)
    this.fpVelY -= 9.8 * dt;
    this.fpFeetY += this.fpVelY * dt;
    if (this.fpFeetY <= res.groundY) {
      this.fpFeetY = THREE.MathUtils.lerp(this.fpFeetY, res.groundY, 0.35);
      if (Math.abs(this.fpFeetY - res.groundY) < 0.05) this.fpFeetY = res.groundY;
      this.fpVelY = 0;
    }

    const headBob = delta.lengthSq() > 0 ? Math.sin(this.fpBobTimer) * (isRunning ? 0.045 : 0.022) : 0;
    this.perspCamera.position.set(res.x, this.fpFeetY + EYE_HEIGHT_METERS + headBob, res.z);
  }

  private updateLabels() {
    if (this.immersive || !this.labelsVisible) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const proj = new THREE.Vector3();
    const wPos = new THREE.Vector3();

    interface LabelCand {
      id: string;
      el: HTMLButtonElement;
      sx: number;
      sy: number;
      dist: number;
      rank: number;
    }
    const cands: LabelCand[] = [];

    for (const b of BUILDING_REGISTRY) {
      const el = this.labelEls.get(b.id);
      if (!el) continue;

      wPos.set(b.meterPos.x, b.dimensions.height + 6, b.meterPos.z);
      const dist = this.perspCamera.position.distanceTo(wPos);
      proj.copy(wPos).project(this.activeCamera);

      if (proj.z > 1) {
        el.style.display = 'none';
        continue;
      }

      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      if (sx < 28 || sx > w - 28 || sy < 36 || sy > h - 36) {
        el.style.display = 'none';
        continue;
      }

      const isSel = b.id === this.selectedBuildingId;
      if (!isSel && this.viewMode === 'drone') {
        if (b.priority === 3 && dist > 520) {
          el.style.display = 'none';
          continue;
        }
        if (b.priority === 2 && dist > 880) {
          el.style.display = 'none';
          continue;
        }
      }

      cands.push({
        id: b.id,
        el,
        sx,
        sy,
        dist,
        rank: isSel ? 10 : 4 - b.priority
      });
    }

    cands.sort((a, b) => b.rank - a.rank || a.dist - b.dist);
    const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

    for (const c of cands) {
      const boxRect = { x1: c.sx - 44, y1: c.sy - 26, x2: c.sx + 44, y2: c.sy };
      const hit =
        c.rank < 10 &&
        boxes.some(
          (o) => !(boxRect.x2 < o.x1 || boxRect.x1 > o.x2 || boxRect.y2 < o.y1 || boxRect.y1 > o.y2)
        );
      if (hit) {
        c.el.style.display = 'none';
      } else {
        boxes.push(boxRect);
        c.el.style.display = 'inline-flex';
        c.el.style.left = `${c.sx}px`;
        c.el.style.top = `${c.sy}px`;
      }
    }
  }

  private renderMinimap() {
    const ctx = this.minimapCtx;
    const S = this.minimapCanvas.width;
    ctx.clearRect(0, 0, S, S);

    // 真实 校园空间范围: X ∈ [-520, 940] (宽1460m), Z ∈ [-580, 560] (深1140m)
    const mapX = (wx: number) => ((wx + 520) / 1460) * (S - 14) + 7;
    const mapY = (wz: number) => ((wz + 580) / 1460) * (S - 14) + 18;

    // 珠江水域底色
    ctx.fillStyle = 'rgba(20, 62, 72, 0.72)';
    ctx.fillRect(0, 0, S, S);

    for (const ring of [island,shore,lagoon,islet]) {
      ctx.fillStyle=(ring===island||ring===islet)?'#536e59':'#4498a6';
      ctx.beginPath();
      ring.forEach(([x,z],i)=>i?ctx.lineTo(mapX(x),mapY(z)):ctx.moveTo(mapX(x),mapY(z)));
      ctx.closePath();
      ctx.fill();
    }

    // 蓝色实线表示明涌，虚线表示推定暗涵。
    ctx.save();
    ctx.setLineDash([2.5, 3.0]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    HEYIWEI_CULVERT_PTS.forEach(([sx, sz], i) => {
      if (i === 0) ctx.moveTo(mapX(sx), mapY(sz));
      else ctx.lineTo(mapX(sx), mapY(sz));
    });
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 2.1;
    for (const seg of [HEYIWEI_UPSTREAM_PTS, HEYIWEI_TEACHING_INLET_PTS, HEYIWEI_WEST_OUTFALL_PTS]) {
      ctx.beginPath();
      seg.forEach(([sx, sz], i) => {
        if (i === 0) ctx.moveTo(mapX(sx), mapY(sz));
        else ctx.lineTo(mapX(sx), mapY(sz));
      });
      ctx.stroke();
    }

    // 博雅桥与菊兰步桥高亮标示
    ctx.strokeStyle = '#f5deb3';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(mapX(-88), mapY(-5));
    ctx.lineTo(mapX(-156), mapY(-5));
    ctx.moveTo(mapX(393), mapY(-228));
    ctx.lineTo(mapX(415), mapY(-212));
    ctx.stroke();

    // 五级校道（市政沥青 / 校园沥青 / 水泥混凝土 / 透水步砖 / 绿道）分层绘制
    for (const road of CAMPUS_ROADS) {
      ctx.strokeStyle =
        road.type === 'municipal_arterial' || road.type === 'municipal_ring'
          ? 'rgba(248, 250, 252, 0.84)'
          : road.type === 'concrete_lane'
            ? 'rgba(203, 213, 225, 0.82)'
            : road.type === 'greenway'
              ? 'rgba(225, 112, 85, 0.82)'
              : road.type === 'campus_walkway' || road.type === 'warm_plaza_walk' || road.type === 'pedestrian_axis'
                ? 'rgba(232, 185, 138, 0.72)'
                : 'rgba(148, 163, 184, 0.85)';
      ctx.lineWidth =
        road.type === 'municipal_arterial'
          ? 2.5
          : road.type === 'municipal_ring' || road.type === 'campus_main'
            ? 1.7
            : road.type === 'concrete_lane'
              ? 1.25
              : 1.0;
      ctx.beginPath();
      road.points.forEach(([rx, rz], i) => {
        if (i === 0) ctx.moveTo(mapX(rx), mapY(rz));
        else ctx.lineTo(mapX(rx), mapY(rz));
      });
      ctx.stroke();
    }

    // 激活的 A* 步行导航路径
    if (this.activeRoute) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      this.activeRoute.points.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(mapX(pt.x), mapY(pt.z));
        else ctx.lineTo(mapX(pt.x), mapY(pt.z));
      });
      ctx.stroke();
    }

    // 全部真实建筑节点
    for (const b of BUILDING_REGISTRY) {
      const bx = mapX(b.meterPos.x);
      const by = mapY(b.meterPos.z);
      const isSel = b.id === this.selectedBuildingId;
      ctx.fillStyle = isSel ? '#f43f5e' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(bx, by, isSel ? 3.8 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // 相机位置与视野锥
    const camPos = this.perspCamera.position;
    const cx = THREE.MathUtils.clamp(mapX(camPos.x), 6, S - 6);
    const cy = THREE.MathUtils.clamp(mapY(camPos.z), 6, S - 6);
    const dir = new THREE.Vector3();
    this.perspCamera.getWorldDirection(dir);
    const ang = Math.atan2(dir.z, dir.x);

    ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 15, ang - 0.4, ang + 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  private animate = () => {
    requestAnimationFrame(this.animate);
    const frameDt = this.clock.getDelta();
    const dt = Math.min(frameDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    const uniforms=(this.lake.material as THREE.ShaderMaterial).uniforms;
    uniforms.seconds.value=elapsed;
    uniforms.daylight.value=({night:.11,dusk:.61,dawn:.68,noon:1})[this.getTimePreset()];
    // 1. 水面法线波纹流动
    if (this.pbr.pearlRiverWater.normalMap) {
      this.pbr.pearlRiverWater.normalMap.offset.x = elapsed * 0.012;
      this.pbr.pearlRiverWater.normalMap.offset.y = elapsed * 0.008;
    }
    if (this.pbr.lakeWater.normalMap) {
      this.pbr.lakeWater.normalMap.offset.x = -elapsed * 0.014;
      this.pbr.lakeWater.normalMap.offset.y = elapsed * 0.01;
    }
    if (this.pbr.streamWater.normalMap) {
      this.pbr.streamWater.normalMap.offset.x = -elapsed * 0.024;
      this.pbr.streamWater.normalMap.offset.y = elapsed * 0.018;
    }

    // 2. 至善湖黑天鹅游弋动画
    for (const s of this.swans) {
      const a = elapsed * s.speed + s.phase;
      const nx = s.centerX + Math.cos(a) * s.radiusX;
      const nz = s.centerZ + Math.sin(a) * s.radiusZ;
      const dx = -Math.sin(a) * s.radiusX * s.speed;
      const dz = Math.cos(a) * s.radiusZ * s.speed;
      s.group.position.set(nx, 0.245 + Math.sin(elapsed * 2.2 + s.phase) * 0.015, nz);
      s.group.rotation.y = Math.atan2(dx, dz);
    }

    // 3. 弧形环路公交与校内通勤电瓶车沿曲线行驶
    for (const v of this.traffic) {
      v.t = (v.t + v.speedT * dt + 1) % 1;
      const pt = v.path.getPointAt(v.t);
      const tan = v.path.getTangentAt(v.t);
      v.mesh.position.set(pt.x - tan.z * v.laneOffset, 0.14, pt.z + tan.x * v.laneOffset);
      const lookSign = v.speedT > 0 ? 1 : -1;
      v.mesh.rotation.y = Math.atan2(tan.x * lookSign, tan.z * lookSign);
    }

    // 4. 无人机平滑飞行 / 自动航拍巡航 / 第一人称物理控制
    if (this.flight) {
      this.flight.elapsed += dt;
      const t = Math.min(this.flight.elapsed / this.flight.duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      this.perspCamera.position.lerpVectors(this.flight.startPos, this.flight.endPos, ease);
      this.controls.target.lerpVectors(this.flight.startTarget, this.flight.endTarget, ease);
      if (t >= 1) this.flight = null;
    } else if (this.isAutoCruising && this.viewMode === 'drone') {
      this.cruiseAngle += dt * 0.065;
      this.perspCamera.position.set(
        120 + Math.cos(this.cruiseAngle) * 460,
        175 + Math.sin(this.cruiseAngle * 0.7) * 35,
        60 + Math.sin(this.cruiseAngle) * 460
      );
      this.controls.target.set(110, 12, 50);
    }

    if (this.viewMode === 'drone') {
      const key=(code:string)=>Number(this.keys.has('Key'+code));
      const dir=this.controls.target.clone().sub(this.perspCamera.position);
      dir.y=0; dir.normalize();
      const pan=new THREE.Vector3(-dir.z,0,dir.x).multiplyScalar(key('D')-key('A'))
        .addScaledVector(dir,key('W')-key('S'));
      pan.y=key('E')-key('Q');
      const pos=this.perspCamera.position;
      const speed=THREE.MathUtils.clamp(pos.y*.42,8,85)*(this.keys.has('ShiftLeft')?2:1);
      this.velocity.lerp(pan.normalize().multiplyScalar(speed),1-Math.exp(-6*dt));
      if(!this.flight&&!this.isAutoCruising) {
        pos.addScaledVector(this.velocity,dt);
        this.controls.target.addScaledVector(this.velocity,dt);
      }
      this.controls.update();
      pos.y=THREE.MathUtils.clamp(pos.y,1.5,1600);
    } else if (this.viewMode === 'firstPerson') {
      this.updateFirstPerson(dt);
    }

    // 5. 更新 LOD 多级细节与动态天气阴影跟随
    for (const lod of this.lods) {
      // At altitude keep the separate wings visible instead of replacing a
      // whole group of dormitories with one large white box.
      if(lod.levels[1]) lod.levels[1].distance=Math.max(profiles[this.quality].distance,
        this.activeCamera.position.y>280?1800:0);
      lod.update(this.activeCamera);
    }
    const eye=this.activeCamera.position;
    const target=this.viewMode==='orthoMap'?new THREE.Vector3(150,0,0):
      this.viewMode==='firstPerson'?eye:this.controls.target;
    const span=this.viewMode==='orthoMap'?860:Math.min(820,Math.max(86,eye.distanceTo(target)*.84));
    const shadow=this.weather.sunLight;
    if (this.shadowAt<0 || elapsed-this.shadowAt>.4 ||
        Math.hypot(target.x-shadow.target.position.x,target.z-shadow.target.position.z)>span*.13 ||
        Math.abs(span-shadow.shadow.camera.right)>span*.15) {
      this.shadowAt=elapsed;
      this.renderer.shadowMap.needsUpdate=true;
      this.weather.frameShadows(target,span);
    }
    this.weather.update(dt, eye);
    this.updateLeaves(eye,profiles[this.quality].foliage,elapsed);

    if (this.selectionRing.visible) {
      const p = 1 + Math.sin(elapsed * 3.0) * 0.06;
      this.selectionRing.scale.setScalar(
        this.selectionRing.scale.x * 0.9 + p * 0.1
      );
    }

    this.renderer.info.reset();
    const fog=this.scene.fog;
    if(this.viewMode==='orthoMap')this.scene.fog=null;
    this.renderer.render(this.scene, this.activeCamera);
    this.scene.fog=fog;
    this.updateLabels();
    if(!this.immersive && this.frameCounter%5===0) this.renderMinimap();

    // 6. FPS 监测、动态画质自适应与实时 GIS 经纬度遥测回调
    this.frameCounter++;
    this.fpsAccum += frameDt;
    if (this.fpsAccum >= 0.6) {
      this.currentFps = Math.round(this.frameCounter / this.fpsAccum);
      this.frameCounter = 0;
      this.fpsAccum = 0;

      // Protect a sustained interactive session. Keep photography profiles fixed.
      if (this.quality!=='cinematic' && this.quality!=='ultra') {
        this.slowWindows=this.currentFps<24?this.slowWindows+1:0;
        const cap=Math.min(window.devicePixelRatio,profiles[this.quality].pixelRatio);
        if(this.slowWindows>=4) this.pixelRatio=Math.max(.7, this.pixelRatio-.1);
        else if(this.currentFps>50) this.pixelRatio=Math.min(cap,this.pixelRatio+.04);
        if(Math.abs(this.renderer.getPixelRatio()-this.pixelRatio)>.01)
          this.renderer.setPixelRatio(this.pixelRatio);
      }

      const focusPt =
        this.viewMode === 'firstPerson' ? this.perspCamera.position : this.controls.target;
      const gcj = metersToGcj02(focusPt.x, focusPt.z);
      const wgs = metersToWgs84(focusPt.x, focusPt.z);
      const sol = this.weather.getSolarSolution();

      this.onTelemetry?.({
        fps: this.currentFps,
        gcjLat: gcj.lat,
        gcjLng: gcj.lng,
        wgsLat: wgs.lat,
        wgsLng: wgs.lng,
        altitudeM: Math.round(this.perspCamera.position.y),
        solarInfo: `太阳高度 ${sol.elevationDeg}° / 方位 ${sol.azimuthDeg}° (${sol.localTimeLabel})`
      });
    }
  };
}
