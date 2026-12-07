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
    name: 'OPEN SEA CROSSING',
    subtitle: 'Heavy ocean swells! Deliver 5+ balanced containers to the East Terminal.',
    startX: 520,
    waveScale: 1.38,
    timeLimit: 105,
    requiredCargo: 5,
    minStability: 65,
    portZone: { startX: 6150, endX: 6650, dockX: 6400 },
  },
});
