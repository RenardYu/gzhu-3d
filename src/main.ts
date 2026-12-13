import './styles/main.css';
import { TwinEngine } from './engine/TwinEngine';
import { TwinHud } from './ui/TwinHud';

const container = document.getElementById('canvas-container')!;
const labelsLayer = document.getElementById('labels-layer')!;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;

let hud: TwinHud;

const engine = new TwinEngine(
  container,
  labelsLayer,
  minimapCanvas,
  (building) => {
    hud?.showBuildingDetail(building);
  },
  (telemetry) => {
    hud?.updateTelemetry(telemetry);
  }
);

hud = new TwinHud(engine);
document.getElementById('loading')?.remove();
