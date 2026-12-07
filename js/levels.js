/**
 * Preloads image/sprite assets with safe promise resolution so missing files never crash startup.
 */
export class AssetLoader {
  constructor() {
    this.images = new Map();
  }

  loadImage(key, src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async loadAll() {
    await Promise.all([
      this.loadImage('ship', 'assets/sprites/cargo-ship.svg'),
      this.loadImage('cargo', 'assets/sprites/cargo-container.svg'),
      this.loadImage('emblem', 'assets/images/radar-emblem.svg'),
    ]);
  }

  get(key) {
    return this.images.get(key) || null;
  }
}

const SECTOR_DEFINITIONS = [
  {
    id: 1,
    code: 'SECTOR 01',
    name: 'Harbor Outbound',
    difficulty: 'CALM SEAS',
    description: 'Clear harbor lanes, 3 containers, steady approach.',
    parTime: 55,
    world: { width: 2200, height: 1400 },
    spawn: { x: 220, y: 720, angle: 0 },
    dock: { x: 1940, y: 700, width: 170, height: 96, angle: 0, maxDockSpeed: 46 },
    currents: [],
    cargos: [
      { id: 'C-101', x: 640, y: 460, angle: 0.2 },
      { id: 'C-102', x: 1120, y: 880, angle: -0.35 },
      { id: 'C-103', x: 1520, y: 500, angle: 0.1 },
    ],
    obstacles: [
      { kind: 'rock', x: 520, y: 740, radius: 52, restitution: 0.4 },
      { kind: 'rock', x: 880, y: 420, radius: 64, restitution: 0.4 },
      { kind: 'rock', x: 1080, y: 630, radius: 48, restitution: 0.4 },
      { kind: 'rock', x: 1360, y: 890, radius: 68, restitution: 0.4 },
      { kind: 'rock', x: 1620, y: 730, radius: 54, restitution: 0.4 },
      { kind: 'buoy', x: 430, y: 540, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 820, y: 820, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 1310, y: 480, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 1750, y: 560, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 1750, y: 840, radius: 18, restitution: 0.7 },
    ],
  },
  {
    id: 2,
    code: 'SECTOR 02',
    name: 'Cross-Current Strait',
    difficulty: 'TIDAL DRIFT',
    description: 'Strong lateral currents, 4 containers, tight reefs.',
    parTime: 78,
    world: { width: 2500, height: 1550 },
    spawn: { x: 220, y: 1220, angle: -0.25 },
    dock: { x: 2230, y: 340, width: 170, height: 96, angle: 0, maxDockSpeed: 44 },
    currents: [
      { x: 640, y: 200, width: 420, height: 1150, forceX: 0, forceY: 95 },
      { x: 1360, y: 180, width: 460, height: 1180, forceX: 18, forceY: -105 },
    ],
    cargos: [
      { id: 'C-201', x: 560, y: 860, angle: 0.4 },
      { id: 'C-202', x: 960, y: 420, angle: -0.2 },
      { id: 'C-203', x: 1460, y: 1020, angle: 0.15 },
      { id: 'C-204', x: 1890, y: 660, angle: -0.45 },
    ],
    obstacles: [
      { kind: 'rock', x: 520, y: 1120, radius: 64, restitution: 0.4 },
      { kind: 'rock', x: 760, y: 620, radius: 74, restitution: 0.4 },
      { kind: 'rock', x: 1080, y: 880, radius: 66, restitution: 0.4 },
      { kind: 'rock', x: 1240, y: 460, radius: 62, restitution: 0.4 },
      { kind: 'rock', x: 1580, y: 690, radius: 76, restitution: 0.4 },
      { kind: 'rock', x: 1820, y: 1080, radius: 68, restitution: 0.4 },
      { kind: 'rock', x: 2010, y: 450, radius: 56, restitution: 0.4 },
      { kind: 'mine', x: 920, y: 1140, radius: 22, damage: 22, patrolAxis: 'y', patrolAmp: 90, patrolSpeed: 1.3 },
      { kind: 'mine', x: 1680, y: 380, radius: 22, damage: 22, patrolAxis: 'x', patrolAmp: 110, patrolSpeed: 1.5 },
      { kind: 'buoy', x: 420, y: 980, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 1320, y: 740, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 2040, y: 220, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 2040, y: 460, radius: 18, restitution: 0.7 },
    ],
  },
  {
    id: 3,
    code: 'SECTOR 03',
    name: 'Stormy Archipelago',
    difficulty: 'HIGH HAZARD',
    description: 'Patrolling sea mines, twin currents, 5 cargo crates.',
    parTime: 98,
    world: { width: 2800, height: 1700 },
    spawn: { x: 240, y: 860, angle: 0 },
    dock: { x: 2510, y: 860, width: 172, height: 96, angle: 0, maxDockSpeed: 42 },
    currents: [
      { x: 680, y: 160, width: 460, height: 1360, forceX: 28, forceY: 115 },
      { x: 1460, y: 160, width: 520, height: 1360, forceX: -24, forceY: -125 },
    ],
    cargos: [
      { id: 'C-301', x: 620, y: 460, angle: 0.1 },
      { id: 'C-302', x: 980, y: 1220, angle: -0.3 },
      { id: 'C-303', x: 1420, y: 660, angle: 0.45 },
      { id: 'C-304', x: 1860, y: 1160, angle: -0.2 },
      { id: 'C-305', x: 2150, y: 480, angle: 0.25 },
    ],
    obstacles: [
      { kind: 'rock', x: 540, y: 820, radius: 66, restitution: 0.4 },
      { kind: 'rock', x: 820, y: 680, radius: 72, restitution: 0.4 },
      { kind: 'rock', x: 1140, y: 440, radius: 64, restitution: 0.4 },
      { kind: 'rock', x: 1240, y: 1020, radius: 74, restitution: 0.4 },
      { kind: 'rock', x: 1580, y: 880, radius: 78, restitution: 0.4 },
      { kind: 'rock', x: 1760, y: 460, radius: 62, restitution: 0.4 },
      { kind: 'rock', x: 2040, y: 820, radius: 70, restitution: 0.4 },
      { kind: 'rock', x: 2240, y: 1140, radius: 68, restitution: 0.4 },
      { kind: 'mine', x: 740, y: 1080, radius: 22, damage: 24, patrolAxis: 'x', patrolAmp: 120, patrolSpeed: 1.5 },
      { kind: 'mine', x: 1420, y: 340, radius: 22, damage: 24, patrolAxis: 'y', patrolAmp: 130, patrolSpeed: 1.7 },
      { kind: 'mine', x: 1920, y: 740, radius: 22, damage: 24, patrolAxis: 'y', patrolAmp: 140, patrolSpeed: 1.8 },
      { kind: 'mine', x: 2240, y: 680, radius: 22, damage: 24, patrolAxis: 'x', patrolAmp: 95, patrolSpeed: 1.6 },
      { kind: 'buoy', x: 2330, y: 720, radius: 18, restitution: 0.7 },
      { kind: 'buoy', x: 2330, y: 1000, radius: 18, restitution: 0.7 },
    ],
  },
];

/**
 * Instantiates mutable level runtime state from immutable sector definitions.
 */
export class LevelManager {
  constructor() {
    this.sectors = SECTOR_DEFINITIONS;
    this.currentIndex = 0;
  }

  getSectors() {
    return this.sectors;
  }

  getCurrentDefinition() {
    return this.sectors[this.currentIndex];
  }

  hasNextSector() {
    return this.currentIndex + 1 < this.sectors.length;
  }

  selectSector(index) {
    if (index >= 0 && index < this.sectors.length) {
      this.currentIndex = index;
    }
  }

  buildLevelInstance(index = this.currentIndex) {
    this.selectSector(index);
    const def = this.sectors[this.currentIndex];

    return {
      id: def.id,
      code: def.code,
      name: def.name,
      parTime: def.parTime,
      world: { ...def.world },
      spawn: { ...def.spawn },
      dock: { ...def.dock },
      currents: def.currents.map((c) => ({ ...c })),
      cargos: def.cargos.map((c) => ({
        ...c,
        radius: 22,
        collected: false,
        bobOffset: Math.random() * Math.PI * 2,
      })),
      obstacles: def.obstacles.map((o) => ({
        ...o,
        baseX: o.x,
        baseY: o.y,
        phase: Math.random() * Math.PI * 2,
      })),
    };
  }
}
