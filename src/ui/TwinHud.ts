import { qualityFor } from '../engine/quality';
import {
  AERIAL_PRESETS,
  BUILDING_REGISTRY,
  BuildingRecord,
  BuildingZone,
  PRECISION_STAGE_LABELS,
  ZONE_FILTERS
} from '../data/buildingRegistry';
import { TimePreset } from '../gis/solarPosition';
import { WeatherPreset } from '../environment/weatherSystem';
import { TelemetryData, TwinEngine, ViewMode } from '../engine/TwinEngine';

const CONFIDENCE_LABELS = {
  VERIFIED: '测量确认',
  CROSS_CHECKED: '多源交叉核实',
  ESTIMATED: '模型估算'
};

export class TwinHud {
  private engine: TwinEngine;
  private selectedZone: 'all' | BuildingZone = 'all';
  private keyword = '';
  private currentBuilding: BuildingRecord | null = null;
  private labelsOn = false;

  private drawerEl = document.getElementById('landmark-drawer')!;
  private toggleDrawerBtn = document.getElementById('toggle-drawer-btn')!;
  private presetListEl = document.getElementById('aerial-presets-list')!;
  private searchInput = document.getElementById('landmark-search') as HTMLInputElement;
  private zoneTabsEl = document.getElementById('category-tabs')!;
  private buildingListEl = document.getElementById('landmark-list')!;

  // 校园道路导航控件
  private navFromSelect = document.getElementById('nav-from-select') as HTMLSelectElement;
  private navToSelect = document.getElementById('nav-to-select') as HTMLSelectElement;
  private navGoBtn = document.getElementById('nav-go-btn')!;
  private navClearBtn = document.getElementById('nav-clear-btn')!;
  private navResultEl = document.getElementById('nav-result')!;

  // 建筑溯源详情卡
  private infoCardEl = document.getElementById('info-card')!;
  private closeInfoBtn = document.getElementById('close-info-btn')!;
  private infoZoneEl = document.getElementById('info-category')!;
  private infoPrecisionEl = document.getElementById('info-precision')!;
  private infoConfidenceEl = document.getElementById('info-confidence')!;
  private infoTitleEl = document.getElementById('info-title')!;
  private infoCoordsEl = document.getElementById('info-coords')!;
  private infoSpecsEl = document.getElementById('info-specs')!;
  private infoDescEl = document.getElementById('info-desc')!;
  private infoFeaturesEl = document.getElementById('info-highlights')!;
  private infoSourcesEl = document.getElementById('info-sources')!;
  private btnDroneFocus = document.getElementById('btn-orbit-focus')!;
  private btnWalkHere = document.getElementById('btn-walk-here')!;
  private btnGalleryUpper = document.getElementById('btn-gallery-upper')!;

  // 遥测状态栏与环境控制栏
  private telemetryCoordsEl = document.getElementById('telemetry-coords')!;
  private telemetrySolarEl = document.getElementById('telemetry-solar')!;
  private telemetryFpsEl = document.getElementById('telemetry-fps')!;

  private walkHintEl = document.getElementById('walk-hint')!;
  private mobilePadEl = document.getElementById('mobile-pad')!;

  private btnModeDrone = document.getElementById('btn-mode-drone')!;
  private btnModeWalk = document.getElementById('btn-mode-walk')!;
  private btnModeOrtho = document.getElementById('btn-mode-ortho')!;
  private btnCruise = document.getElementById('btn-auto-cruise')!;
  private btnLabels = document.getElementById('btn-labels-toggle')!;
  private btnSnapshot = document.getElementById('btn-snapshot')!;

  constructor(engine: TwinEngine) {
    this.engine = engine;

    this.drawerEl.classList.add('collapsed');
    const quality=document.querySelector<HTMLSelectElement>('#quality')!;
    quality.value=engine.getQuality();
    quality.onchange=()=>{engine.setQuality(qualityFor(quality.value)); quality.blur();};
    document.getElementById('btn-immersive')!.onclick=()=>engine.setImmersive(true);
    document.querySelectorAll<HTMLElement>('[data-time]').forEach(b=>b.classList.toggle('active',b.dataset.time===engine.getTimePreset()));
    document.querySelectorAll<HTMLElement>('[data-weather]').forEach(b=>b.classList.toggle('active',b.dataset.weather===engine.getWeatherPreset()));
    document.querySelector('.hud-dock')!.addEventListener('click',()=>this.syncModeButtons());
    this.renderAerialPresets();
    this.renderZoneTabs();
    this.renderBuildingList();
    this.populateNavigationSelects();
    this.bindEvents();
    this.syncModeButtons();
  }

  private renderAerialPresets() {
    this.presetListEl.innerHTML = '';
    for (const p of AERIAL_PRESETS) {
      const btn = document.createElement('button');
      btn.className = 'tour-route-chip';
      btn.title = p.subtitle;
      btn.textContent = p.name;
      btn.addEventListener('click', () => {
        this.engine.flyToAerialPreset(p.id);
        this.syncModeButtons();
        if (window.innerWidth <= 820) {this.drawerEl.classList.add('collapsed');document.body.classList.remove('guiding');}
      });
      this.presetListEl.appendChild(btn);
    }
  }

  private renderZoneTabs() {
    this.zoneTabsEl.innerHTML = '';
    for (const z of ZONE_FILTERS) {
      const btn = document.createElement('button');
      btn.className = `cat-chip ${z.key === this.selectedZone ? 'active' : ''}`;
      btn.textContent = z.label;
      btn.addEventListener('click', () => {
        this.selectedZone = z.key;
        this.renderZoneTabs();
        this.renderBuildingList();
      });
      this.zoneTabsEl.appendChild(btn);
    }
  }

  private renderBuildingList() {
    this.buildingListEl.innerHTML = '';
    const kw = this.keyword.trim().toLowerCase();

    const list = BUILDING_REGISTRY.filter((b) => {
      const matchZone = this.selectedZone === 'all' || b.zone === this.selectedZone;
      const matchKw =
        !kw ||
        b.name.toLowerCase().includes(kw) ||
        b.shortName.toLowerCase().includes(kw) ||
        b.code.toLowerCase().includes(kw) ||
        b.architecture.signatureFeatures.some((f) => f.toLowerCase().includes(kw));
      return matchZone && matchKw;
    });

    for (const b of list) {
      const item = document.createElement('button');
      item.className = `landmark-item ${this.currentBuilding?.id === b.id ? 'active' : ''}`;
      const stageTag = PRECISION_STAGE_LABELS[b.precisionStage];
      const size = ['zhishan-lake','heyiwei-stream'].includes(b.id)
        ? '水域边界待核'
        : `约 ${b.dimensions.floors} 层 (${b.dimensions.height} m)`;
      item.innerHTML = `
        <div class="landmark-item-top">
          <span class="landmark-item-name">${b.shortName}</span>
          <span class="landmark-item-tag">${stageTag}</span>
        </div>
        <div class="landmark-item-sub">${b.zoneLabel} · ${size} · ${CONFIDENCE_LABELS[b.confidence]}</div>
      `;
      item.addEventListener('click', () => {
        this.engine.focusBuilding(b.id, true);
        this.syncModeButtons();
        if (window.innerWidth <= 820) {this.drawerEl.classList.add('collapsed');document.body.classList.remove('guiding');}
      });
      this.buildingListEl.appendChild(item);
    }
  }

  private populateNavigationSelects() {
    const optsHtml = BUILDING_REGISTRY.map(
      (b) => `<option value="${b.id}">${b.shortName} (${b.zoneLabel})</option>`
    ).join('');
    this.navFromSelect.innerHTML = optsHtml;
    this.navToSelect.innerHTML = optsHtml;
    this.navFromSelect.value = 'lanyuan-dorms';
    this.navToSelect.value = 'library-main';
  }

  public showBuildingDetail(b: BuildingRecord) {
    this.currentBuilding = b;
    this.infoZoneEl.textContent = b.zoneLabel;
    this.infoPrecisionEl.textContent = PRECISION_STAGE_LABELS[b.precisionStage];
    this.infoConfidenceEl.textContent = CONFIDENCE_LABELS[b.confidence];
    this.infoConfidenceEl.className = `conf-badge conf-${b.confidence.toLowerCase()}`;

    this.infoTitleEl.textContent = b.name;
    this.infoCoordsEl.textContent = `WGS84: ${b.wgs84.lat.toFixed(6)}°N, ${b.wgs84.lng.toFixed(6)}°E | 局部米制: (${b.meterPos.x}m, ${b.meterPos.z}m)`;
    this.infoSpecsEl.textContent = `模型约 ${b.dimensions.length}m × ${b.dimensions.width}m · 高度约 ${b.dimensions.height}m (地上${b.dimensions.floors}层) · ${b.architecture.facadeMaterial}`;
    if(['zhishan-lake','heyiwei-stream'].includes(b.id))this.infoSpecsEl.textContent=b.architecture.footprintType;
    const gallery = b.id === 'culture-gallery';
    this.btnGalleryUpper.hidden = !gallery;
    this.btnWalkHere.textContent = gallery ? '首层步行' : '1.7m 第一人称前往';
    if (gallery) this.infoSpecsEl.textContent = '双层廊道 · 理北段定位点 · 波形顶棚与红色展柱';
    this.infoDescEl.textContent = b.description + (b.estimationNotes ? ` [注: ${b.estimationNotes}]` : '');

    this.infoFeaturesEl.innerHTML = b.architecture.signatureFeatures
      .map((f) => `<span class="highlight-pill">${f}</span>`)
      .join('');

    this.infoSourcesEl.innerHTML = b.sources.map((s) => `<li>${s}</li>`).join('');

    this.infoCardEl.classList.remove('hidden');
    this.renderBuildingList();
  }

  public updateTelemetry(t: TelemetryData) {
    this.telemetryCoordsEl.textContent = `WGS84 ${t.wgsLat.toFixed(5)}°N, ${t.wgsLng.toFixed(5)}°E · 视高 ${t.altitudeM}m`;
    this.telemetrySolarEl.textContent = t.solarInfo;
    this.telemetryFpsEl.textContent = `${t.fps} FPS`;
  }

  private syncModeButtons() {
    this.btnCruise.classList.toggle("active",this.engine.cruising);
    const m: ViewMode = this.engine.getViewMode();
    this.btnModeDrone.classList.toggle('active', m === 'drone');
    this.btnModeWalk.classList.toggle('active', m === 'firstPerson');
    this.btnModeOrtho.classList.toggle('active', m === 'orthoMap');

    const isWalk = m === 'firstPerson';
    this.walkHintEl.classList.toggle('hidden', !isWalk);
    this.mobilePadEl.classList.toggle('hidden', !isWalk);
  }

  private bindEvents() {
    this.toggleDrawerBtn.addEventListener('click', () => {
      this.drawerEl.classList.toggle('collapsed');
      document.body.classList.toggle('guiding',!this.drawerEl.classList.contains('collapsed'));
    });

    this.searchInput.addEventListener('input', () => {
      this.keyword = this.searchInput.value;
      this.renderBuildingList();
    });

    this.navGoBtn.addEventListener('click', () => {
      const fromId = this.navFromSelect.value;
      const toId = this.navToSelect.value;
      if (fromId === toId) {
        this.navResultEl.textContent = '起点与终点相同，请选择不同建筑。';
        return;
      }
      const sol = this.engine.showNavigationRoute(fromId, toId);
      if (!sol) this.navResultEl.textContent = "暂未找到可通行的路线";
      if (sol) {
        this.navResultEl.textContent = `路线长约 ${sol.distanceMeters} 米（步行约 ${sol.walkMinutes} 分钟）${sol.passesBoyaBridge ? ' · 途经博雅桥' : ''}`;
      }
    });

    this.navClearBtn.addEventListener('click', () => {
      this.engine.clearNavigationRoute();
      this.navResultEl.textContent = '';
    });

    this.closeInfoBtn.addEventListener('click', () => {
      this.infoCardEl.classList.add('hidden');
    });

    this.btnDroneFocus.addEventListener('click', () => {
      if (this.currentBuilding) {
        this.engine.focusBuilding(this.currentBuilding.id, true);
        this.syncModeButtons();
      }
    });

    const walkHere = (upper: boolean) => {
      if (this.currentBuilding) {
        this.engine.teleportFirstPersonTo(this.currentBuilding.id, upper);
        this.infoCardEl.classList.add('hidden');
        this.syncModeButtons();
      }
    };
    this.btnWalkHere.addEventListener('click', () => walkHere(false));
    this.btnGalleryUpper.addEventListener('click', () => walkHere(true));

    this.btnModeDrone.addEventListener('click', () => {
      this.engine.setViewMode('drone');
      this.syncModeButtons();
    });

    this.btnModeWalk.addEventListener('click', () => {
      this.engine.setViewMode('firstPerson');
      this.syncModeButtons();
    });

    this.btnModeOrtho.addEventListener('click', () => {
      this.engine.setViewMode('orthoMap');
      this.syncModeButtons();
    });

    this.btnCruise.addEventListener('click', () => {
      const on = this.engine.toggleAutoCruise();
      this.btnCruise.classList.toggle('active', on);
      this.syncModeButtons();
    });

    this.btnLabels.addEventListener('click', () => {
      this.labelsOn = !this.labelsOn;
      this.engine.setLabelsVisible(this.labelsOn);
      this.btnLabels.setAttribute('aria-pressed',String(this.labelsOn));
      this.btnLabels.classList.toggle('active', this.labelsOn);
    });

    this.btnSnapshot.addEventListener('click', () => {
      const url = this.engine.captureSnapshotDataUrl();
      const a = document.createElement('a');
      a.href = url;
      a.download = `gzhu_digital_twin_${Date.now()}.png`;
      a.click();
    });

    // 时间切换按钮组 (清晨 / 正午 / 黄昏 / 夜晚)
    document.querySelectorAll<HTMLButtonElement>('[data-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.time as TimePreset;
        this.engine.setEnvironment(t, this.engine.getWeatherPreset());
        document
          .querySelectorAll('[data-time]')
          .forEach((el) => el.classList.toggle('active', el === btn));
      });
    });

    // 天气切换按钮组 (晴天 / 阴天 / 雨天)
    document.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.weather as WeatherPreset;
        this.engine.setEnvironment(this.engine.getTimePreset(), w);
        document
          .querySelectorAll('[data-weather]')
          .forEach((el) => el.classList.toggle('active', el === btn));
      });
    });

    // 移动端方向键
    this.mobilePadEl.querySelectorAll<HTMLButtonElement>('.pad-btn').forEach((btn) => {
      const dir = btn.dataset.dir!;
      const on = (e: Event) => {
        e.preventDefault();
        this.engine.setPadDirection(dir, true);
      };
      const off = () => this.engine.setPadDirection(dir, false);
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('pointercancel', off);
    });
  }
}
