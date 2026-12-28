export type ToolId = 'clear_drain' | 'retention_pond' | 'water_pump' | 'road_slope';

export type TileKind =
  | 'grass'
  | 'park'
  | 'road'
  | 'canal'
  | 'house'
  | 'shophouse'
  | 'market'
  | 'school'
  | 'office'
  | 'plaza';

export type GameScreen = 'login' | 'levels' | 'briefing' | 'playing' | 'result';

export type FlowDirection = 'N' | 'S' | 'E' | 'W';

export interface ToolDefinition {
  id: ToolId;
  hotkey: string;
  name: string;
  shortName: string;
  cost: number;
  targetText: string;
  effectSummary: string;
  detailedGuide: string;
  accentHex: string;
}

export interface TileState {
  x: number;
  z: number;
  kind: TileKind;
  elevation: number;
  waterLevel: number; // 0 to 1.5 (normalized meters of flooding on road tiles)
  hasDrain: boolean;
  drainBlocked: boolean;
  hasPond: boolean;
  pondFill: number; // 0 to 1
  pondCapacity: number;
  hasPump: boolean;
  pumpTargetDir: FlowDirection;
  hasSlope: boolean;
  slopeDir: FlowDirection;
  roadMask: number; // bitmask: 1=N(-z), 2=E(+x), 4=S(+z), 8=W(-x)
  variant: number;
  treeCount: number;
  buildingColor: number;
  roofColor: number;
  label?: string;
}

export interface CarRoute {
  id: string;
  waypoints: Array<[number, number]>; // grid [x, z] coordinates
  speed: number;
  color: number;
}

export interface RainPhase {
  startRatio: number; // 0 to 1 of total time elapsed
  intensity: number; // water added per second per tile
  label: string;
}

export interface LevelConfig {
  id: number;
  title: string;
  district: string;
  difficulty: 'เริ่มต้น' | 'ปานกลาง' | 'ท้าทาย' | 'วิกฤตเมืองใหญ่';
  width: number;
  height: number;
  budget: number;
  timeLimit: number; // seconds
  targetAvgWater: number; // win when avg road water <= this AND peak <= targetMaxWater AND held briefly
  targetMaxWater: number;
  holdDuration: number; // seconds streets must remain safely drained
  description: string;
  tip: string;
  rainPhases: RainPhase[];
  initialWaterMultiplier: number;
  grid: string[]; // Legend defined in levels.ts
  blockedDrains: Array<[number, number]>;
  clearDrains: Array<[number, number]>;
  initialFloods: Array<{ x: number; z: number; level: number }>;
  carRoutes: CarRoute[];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface ActionFeedback {
  id: number;
  text: string;
  tone: 'success' | 'warning' | 'info';
  x?: number;
  z?: number;
}

export interface HudSnapshot {
  timeRemaining: number;
  timeLimit: number;
  budget: number;
  maxBudget: number;
  satisfaction: number; // 0 - 100
  avgRoadWater: number; // 0 - 100 (%)
  maxRoadWater: number; // 0 - 100 (%)
  floodedRoadsCount: number;
  totalRoadsCount: number;
  blockedDrainsRemaining: number;
  rainIntensity: number; // 0 - 1 display ratio
  rainLabel: string;
  holdProgress: number; // 0 - 1 toward win stability
  pondsBuilt: number;
  pumpsBuilt: number;
  slopesBuilt: number;
  drainsCleared: number;
  paused: boolean;
}

export interface ScoreBreakdown {
  speedScore: number;
  budgetScore: number;
  satisfactionScore: number;
  totalScore: number;
  stars: 0 | 1 | 2 | 3;
  timeUsed: number;
  timeRemaining: number;
  budgetRemaining: number;
  finalSatisfaction: number;
  won: boolean;
  loseReason?: string;
}

export interface LevelRecord {
  bestScore: number;
  bestStars: 1 | 2 | 3;
  bestTimeRemaining: number;
  completions: number;
  updatedAt: string;
}

export interface PlayerProfile {
  name: string;
  createdAt: string;
  lastPlayedAt: string;
  records: Record<number, LevelRecord>;
}

export interface LeaderboardEntry {
  playerName: string;
  totalScore: number;
  totalStars: number;
  levelsCleared: number;
  lastPlayedAt: string;
}
