/**
 * Global world, parallax, lighting, and rendering constants for G0269 Cargo Ship.
 */
export const WORLD_CONFIG = Object.freeze({
  width: 7200,
  horizonRatio: 0.55,
  maxDpr: 2,
  waterlineOffset: 16,
});

export const PARALLAX_SPEEDS = Object.freeze({
  skyAndClouds: 0.08,
  mountainsAndFog: 0.18,
  distantShips: 0.34,
  harborAndCranes: 0.62,
  waterMid: 1.0,
  waterForeground: 1.18,
});

export const PALETTE = Object.freeze({
  skyTop: '#0d3b66',
  skyMid: '#2a6f97',
  skyWarm: '#f4a261',
  skyHorizon: '#ffd166',
  sunCore: '#fffbeb',
  sunGlow: '#f59e0b',
  mountainFar: '#3d5a80',
  mountainMid: '#294364',
  mountainNear: '#1d3557',
  oceanDeep: '#052942',
  oceanMid: '#0b4f78',
  oceanBright: '#157aa8',
  oceanFore: '#073553',
  containerColors: ['#e63946', '#0ea5e9', '#f59e0b', '#10b981', '#8b5cf6', '#f97316'],
});

export const GameState = Object.freeze({
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
});

export const LEVEL_CONFIGS = Object.freeze({
  1: {
    id: 1,
    name: 'TRAINING HARBOR',
    subtitle: 'Complete 5 harbor cadet missions to earn Open Sea clearance.',
    startX: 620,
    waveScale: 1.0,
    timeLimit: 120,
    requiredCargo: 4,
    minStability: 60,
    portZone: { startX: 5060, endX: 5560, dockX: 5310 },
  },
  2: {
    id: 2,
    name: 'UNSTABLE WATERS',
    subtitle: '3 progressive cargo deliveries + final harbor navigation gauntlet.',
    startX: 500,
    waveScale: 1.32,
    timeLimit: 95,
    requiredCargo: 4,
    minStability: 70,
    portZone: { startX: 6380, endX: 6840, dockX: 6610 },
  },
  3: {
    id: 3,
    name: 'INDUSTRIAL CARGO HARBOR',
    subtitle: 'Operate cranes, balance heavy cargo, and navigate the industrial harbor to dock.',
    startX: 480,
    waveScale: 1.55,
    timeLimit: 135,
    requiredCargo: 6,
    minStability: 75,
    portZone: { startX: 6350, endX: 6850, dockX: 6600 },
  },
  4: {
    id: 4,
    name: 'FINAL STORM SURVIVAL',
    subtitle: 'Survive extreme storm swells, balance unstable cargo, and reach the emergency harbor.',
    startX: 480,
    waveScale: 2.2,
    timeLimit: 140,
    requiredCargo: 7,
    minStability: 70,
    portZone: { startX: 6350, endX: 6850, dockX: 6600 },
  },
  5: {
    id: 5,
    name: 'ULTIMATE CARGO CHAMPIONSHIP',
    subtitle: 'Final multi-stage championship: crane loading, heavy cargo balance, storm waves, AI traffic & timed docking.',
    startX: 480,
    waveScale: 2.35,
    timeLimit: 130,
    requiredCargo: 8,
    minStability: 74,
    portZone: { startX: 6350, endX: 6850, dockX: 6600 },
  },
});
