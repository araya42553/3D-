import { TOOL_MAP } from './levels';
import type {
  FlowDirection,
  HudSnapshot,
  LevelConfig,
  ScoreBreakdown,
  TileKind,
  TileState,
  ToolId,
} from './types';

const HOUSE_COLORS = [0xfef3c7, 0xfce7f3, 0xe0f2fe, 0xecfccb, 0xfde68a, 0xffffff];
const ROOF_COLORS = [0xe11d48, 0xea580c, 0x0d9488, 0x2563eb, 0xd97706, 0x7c3aed];
const SHOP_WALLS = [0xfff7ed, 0xf0f9ff, 0xfef2f2, 0xf0fdf4];
const SHOP_AWNINGS = [0x0284c7, 0xf43f5e, 0x10b981, 0xf59e0b];
const OFFICE_COLORS = [0xe2e8f0, 0xcbd5e1, 0xdbeafe, 0xe0e7ff];

function charToKind(ch: string): TileKind {
  switch (ch) {
    case 'R':
      return 'road';
    case 'C':
      return 'canal';
    case 'P':
      return 'park';
    case 'H':
      return 'house';
    case 'S':
      return 'shophouse';
    case 'M':
      return 'market';
    case 'E':
      return 'school';
    case 'O':
      return 'office';
    case 'Z':
      return 'plaza';
    default:
      return 'grass';
  }
}

export function dirOffset(dir: FlowDirection): [number, number] {
  switch (dir) {
    case 'N':
      return [0, -1];
    case 'E':
      return [1, 0];
    case 'S':
      return [0, 1];
    case 'W':
      return [-1, 0];
  }
}

export class FloodSimulation {
  public level: LevelConfig;
  public tiles: TileState[] = [];
  public budget: number;
  public timeRemaining: number;
  public satisfaction: number;
  public holdTimer: number;
  public rainIntensity: number;
  public rainLabel: string;
  public pondsBuilt: number;
  public pumpsBuilt: number;
  public slopesBuilt: number;
  public drainsCleared: number;
  public paused: boolean;
  public finished: boolean;
  public lastResult: ScoreBreakdown | null;

  constructor(level: LevelConfig) {
    this.level = level;
    this.budget = level.budget;
    this.timeRemaining = level.timeLimit;
    this.satisfaction = 88;
    this.holdTimer = 0;
    this.rainIntensity = level.rainPhases[0]?.intensity ?? 0.04;
    this.rainLabel = level.rainPhases[0]?.label ?? 'ฝนตกปานกลาง';
    this.pondsBuilt = 0;
    this.pumpsBuilt = 0;
    this.slopesBuilt = 0;
    this.drainsCleared = 0;
    this.paused = false;
    this.finished = false;
    this.lastResult = null;
    this.buildGrid();
  }

  private buildGrid(): void {
    const { width, height, grid, blockedDrains, clearDrains, initialFloods } = this.level;
    this.tiles = [];

    for (let z = 0; z < height; z++) {
      const row = grid[z] ?? '';
      for (let x = 0; x < width; x++) {
        const ch = row[x] ?? '.';
        const kind = charToKind(ch);
        const seed = (x * 37 + z * 91 + this.level.id * 17) % 997;

        let buildingColor = HOUSE_COLORS[seed % HOUSE_COLORS.length];
        let roofColor = ROOF_COLORS[(seed * 3) % ROOF_COLORS.length];
        if (kind === 'shophouse') {
          buildingColor = SHOP_WALLS[seed % SHOP_WALLS.length];
          roofColor = SHOP_AWNINGS[(seed + 1) % SHOP_AWNINGS.length];
        } else if (kind === 'office') {
          buildingColor = OFFICE_COLORS[seed % OFFICE_COLORS.length];
        }

        const tile: TileState = {
          x,
          z,
          kind,
          elevation: kind === 'canal' ? -0.35 : kind === 'road' ? 0 : 0.06,
          waterLevel: 0,
          hasDrain: false,
          drainBlocked: false,
          hasPond: false,
          pondFill: 0,
          pondCapacity: 3.2,
          hasPump: false,
          pumpTargetDir: 'S',
          hasSlope: false,
          slopeDir: 'S',
          roadMask: 0,
          variant: seed,
          treeCount: kind === 'park' ? 2 : kind === 'grass' ? (seed % 3 === 0 ? 1 : 0) : 0,
          buildingColor,
          roofColor,
        };
        this.tiles.push(tile);
      }
    }

    // Compute road connectivity bitmask
    for (const tile of this.tiles) {
      if (tile.kind !== 'road') continue;
      let mask = 0;
      const n = this.getTile(tile.x, tile.z - 1);
      const e = this.getTile(tile.x + 1, tile.z);
      const s = this.getTile(tile.x, tile.z + 1);
      const w = this.getTile(tile.x - 1, tile.z);
      if (n && n.kind === 'road') mask |= 1;
      if (e && e.kind === 'road') mask |= 2;
      if (s && s.kind === 'road') mask |= 4;
      if (w && w.kind === 'road') mask |= 8;
      tile.roadMask = mask;
    }

    for (const [bx, bz] of blockedDrains) {
      const t = this.getTile(bx, bz);
      if (t && t.kind === 'road') {
        t.hasDrain = true;
        t.drainBlocked = true;
      }
    }

    for (const [cx, cz] of clearDrains) {
      const t = this.getTile(cx, cz);
      if (t && t.kind === 'road') {
        t.hasDrain = true;
        t.drainBlocked = false;
      }
    }

    for (const f of initialFloods) {
      const t = this.getTile(f.x, f.z);
      if (t && t.kind === 'road') {
        t.waterLevel = Math.min(1.25, f.level * this.level.initialWaterMultiplier);
      }
    }
  }

  public getTile(x: number, z: number): TileState | undefined {
    if (x < 0 || z < 0 || x >= this.level.width || z >= this.level.height) {
      return undefined;
    }
    return this.tiles[z * this.level.width + x];
  }

  public getRoadTiles(): TileState[] {
    return this.tiles.filter((t) => t.kind === 'road');
  }

  public findBestFlowDirection(x: number, z: number): FlowDirection {
    let bestDir: FlowDirection = 'S';
    let bestDist = Infinity;

    for (const t of this.tiles) {
      const isSink =
        t.kind === 'canal' ||
        t.hasPond ||
        (t.hasDrain && !t.drainBlocked);
      if (!isSink) continue;
      if (t.x === x && t.z === z) continue;
      const dist = Math.abs(t.x - x) + Math.abs(t.z - z);
      if (dist < bestDist) {
        bestDist = dist;
        const dx = t.x - x;
        const dz = t.z - z;
        if (Math.abs(dx) >= Math.abs(dz)) {
          bestDir = dx > 0 ? 'E' : 'W';
        } else {
          bestDir = dz > 0 ? 'S' : 'N';
        }
      }
    }
    return bestDir;
  }

  public canApplyTool(
    toolId: ToolId,
    x: number,
    z: number
  ): { ok: boolean; reason?: string } {
    if (this.finished) return { ok: false, reason: 'จบภารกิจแล้ว' };
    const tile = this.getTile(x, z);
    if (!tile) return { ok: false, reason: 'อยู่นอกพื้นที่เมือง' };
    const tool = TOOL_MAP[toolId];

    if (this.budget < tool.cost) {
      return { ok: false, reason: `งบประมาณไม่พอ (ต้องใช้ ฿${tool.cost})` };
    }

    if (toolId === 'clear_drain') {
      if (tile.kind !== 'road' || !tile.hasDrain) {
        return { ok: false, reason: 'เลือกช่องถนนที่มีท่ออุดตัน (ป้ายส้ม)' };
      }
      if (!tile.drainBlocked) {
        return { ok: false, reason: 'ท่อระบายน้ำจุดนี้เปิดใช้งานแล้ว' };
      }
      return { ok: true };
    }

    if (toolId === 'retention_pond') {
      if (tile.kind !== 'grass' && tile.kind !== 'park' && tile.kind !== 'plaza') {
        return { ok: false, reason: 'วางได้บนพื้นที่สีเขียว สวน หรือลานว่างเท่านั้น' };
      }
      if (tile.hasPond) {
        return { ok: false, reason: 'มีบ่อหน่วงน้ำอยู่แล้ว' };
      }
      return { ok: true };
    }

    if (toolId === 'water_pump') {
      if (tile.kind !== 'road') {
        return { ok: false, reason: 'วางเครื่องสูบน้ำได้บนถนนที่น้ำท่วม' };
      }
      if (tile.hasPump) {
        return { ok: false, reason: 'ติดตั้งเครื่องสูบน้ำไว้แล้ว' };
      }
      return { ok: true };
    }

    if (toolId === 'road_slope') {
      if (tile.kind !== 'road') {
        return { ok: false, reason: 'ปรับความลาดชันได้เฉพาะช่องถนน' };
      }
      if (tile.hasSlope) {
        return { ok: false, reason: 'ปรับความลาดชันถนนจุดนี้แล้ว' };
      }
      return { ok: true };
    }

    return { ok: false, reason: 'ไม่สามารถดำเนินการได้' };
  }

  public applyTool(
    toolId: ToolId,
    x: number,
    z: number
  ): { ok: boolean; message: string; tile?: TileState } {
    const check = this.canApplyTool(toolId, x, z);
    if (!check.ok) {
      return { ok: false, message: check.reason ?? 'ไม่สามารถใช้เครื่องมือได้' };
    }

    const tile = this.getTile(x, z)!;
    const tool = TOOL_MAP[toolId];
    this.budget -= tool.cost;

    if (toolId === 'clear_drain') {
      tile.drainBlocked = false;
      tile.waterLevel = Math.max(0, tile.waterLevel - 0.18);
      this.drainsCleared += 1;
      this.satisfaction = Math.min(100, this.satisfaction + 2.5);
      return {
        ok: true,
        message: 'ขุดลอกท่อสำเร็จ! น้ำเริ่มระบายออกอย่างรวดเร็ว',
        tile,
      };
    }

    if (toolId === 'retention_pond') {
      tile.hasPond = true;
      tile.pondFill = 0.08;
      this.pondsBuilt += 1;
      this.satisfaction = Math.min(100, this.satisfaction + 2.0);
      return {
        ok: true,
        message: 'สร้างบ่อหน่วงน้ำใต้ดินแล้ว! กำลังดูดซับน้ำจากถนนรอบข้าง',
        tile,
      };
    }

    if (toolId === 'water_pump') {
      tile.hasPump = true;
      tile.pumpTargetDir = this.findBestFlowDirection(x, z);
      this.pumpsBuilt += 1;
      this.satisfaction = Math.min(100, this.satisfaction + 1.5);
      return {
        ok: true,
        message: 'ติดตั้งเครื่องสูบน้ำแล้ว! กำลังเร่งสูบน้ำออกจากถนน',
        tile,
      };
    }

    if (toolId === 'road_slope') {
      tile.hasSlope = true;
      tile.slopeDir = this.findBestFlowDirection(x, z);
      this.slopesBuilt += 1;
      return {
        ok: true,
        message: 'ปรับความลาดชันถนนสำเร็จ! น้ำไหลลงท่อ/บ่อได้เร็วขึ้น',
        tile,
      };
    }

    return { ok: false, message: 'ไม่สำเร็จ' };
  }

  public step(rawDt: number): ScoreBreakdown | null {
    if (this.paused || this.finished) return null;
    const dt = Math.min(0.1, Math.max(0, rawDt));

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    // Update rainfall intensity phase
    const elapsedRatio = 1 - this.timeRemaining / Math.max(1, this.level.timeLimit);
    let currentPhase = this.level.rainPhases[0];
    for (const p of this.level.rainPhases) {
      if (elapsedRatio >= p.startRatio) currentPhase = p;
    }
    this.rainIntensity = currentPhase.intensity;
    this.rainLabel = currentPhase.label;

    const roads = this.getRoadTiles();
    const deltaMap = new Map<TileState, number>();
    const addDelta = (t: TileState, v: number) => {
      deltaMap.set(t, (deltaMap.get(t) ?? 0) + v);
    };

    // 1. Rainfall inflow onto roads & slight evaporation/seepage
    for (const r of roads) {
      const blockedPenalty = r.hasDrain && r.drainBlocked ? 0.018 : 0;
      addDelta(r, (this.rainIntensity + blockedPenalty) * dt);

      // Gentle road edge runoff directly into adjacent canal
      const neighbors = [
        this.getTile(r.x + 1, r.z),
        this.getTile(r.x - 1, r.z),
        this.getTile(r.x, r.z + 1),
        this.getTile(r.x, r.z - 1),
      ];
      let adjacentCanal = false;
      for (const n of neighbors) {
        if (n && n.kind === 'canal') {
          adjacentCanal = true;
        }
      }
      if (adjacentCanal && r.waterLevel > 0) {
        addDelta(r, -Math.min(r.waterLevel, 0.095 * dt));
      }
    }

    // 2. Road-to-road equalization + slope flow boost
    for (const r of roads) {
      const neighbors = [
        this.getTile(r.x + 1, r.z),
        this.getTile(r.x - 1, r.z),
        this.getTile(r.x, r.z + 1),
        this.getTile(r.x, r.z - 1),
      ];

      for (const n of neighbors) {
        if (!n || n.kind !== 'road') continue;
        if (r.waterLevel > n.waterLevel) {
          const flow = (r.waterLevel - n.waterLevel) * 0.42 * dt;
          addDelta(r, -flow);
          addDelta(n, flow);
        }
      }

      if (r.hasSlope && r.waterLevel > 0.01) {
        const [ox, oz] = dirOffset(r.slopeDir);
        const target = this.getTile(r.x + ox, r.z + oz);
        const slopeRemove = Math.min(r.waterLevel, 0.14 * dt);
        if (target && target.kind === 'road') {
          addDelta(r, -slopeRemove);
          addDelta(target, slopeRemove * 0.65); // 35% enters gutter drainage
        } else {
          // Gutter drains off into canal/pond edge
          addDelta(r, -slopeRemove * 0.9);
        }
      }
    }

    // 3. Clear drains (strong local + neighboring pull)
    for (const r of roads) {
      if (r.hasDrain && !r.drainBlocked) {
        const drainPower = 0.24 * dt;
        addDelta(r, -Math.min(r.waterLevel, drainPower));
        const neighbors = [
          this.getTile(r.x + 1, r.z),
          this.getTile(r.x - 1, r.z),
          this.getTile(r.x, r.z + 1),
          this.getTile(r.x, r.z - 1),
        ];
        for (const n of neighbors) {
          if (n && n.kind === 'road' && n.waterLevel > 0.01) {
            addDelta(n, -Math.min(n.waterLevel, 0.095 * dt));
          }
        }
      }
    }

    // 4. Water pumps (very strong drainage on tile + radius 1.5)
    for (const r of roads) {
      if (!r.hasPump) continue;
      addDelta(r, -Math.min(r.waterLevel, 0.34 * dt));
      for (const other of roads) {
        if (other === r) continue;
        const dist = Math.hypot(other.x - r.x, other.z - r.z);
        if (dist <= 1.65 && other.waterLevel > 0) {
          addDelta(other, -Math.min(other.waterLevel, 0.13 * dt));
        }
      }
    }

    // 5. Retention ponds (absorb from roads within distance 2.2, slowly percolate)
    for (const tile of this.tiles) {
      if (!tile.hasPond) continue;
      // Slow natural soil infiltration / outfall
      tile.pondFill = Math.max(0.06, tile.pondFill - 0.055 * dt);

      const available = Math.max(0, 1 - tile.pondFill);
      if (available <= 0.01) continue;

      let absorbed = 0;
      for (const r of roads) {
        const dist = Math.hypot(r.x - tile.x, r.z - tile.z);
        if (dist <= 2.25 && r.waterLevel > 0.02) {
          const pull = Math.min(r.waterLevel, (dist <= 1.2 ? 0.13 : 0.075) * dt);
          addDelta(r, -pull);
          absorbed += pull;
        }
      }
      tile.pondFill = Math.min(1, tile.pondFill + absorbed / tile.pondCapacity);
    }

    // Apply clamped deltas
    let sumWater = 0;
    let maxWater = 0;
    let floodedCount = 0;
    for (const r of roads) {
      const next = Math.max(0, Math.min(1.35, r.waterLevel + (deltaMap.get(r) ?? 0)));
      r.waterLevel = next;
      sumWater += next;
      if (next > maxWater) maxWater = next;
      if (next > 0.35) floodedCount += 1;
    }

    const avgWater = roads.length > 0 ? sumWater / roads.length : 0;

    // 6. Dynamic citizen satisfaction
    if (avgWater > 0.55) {
      this.satisfaction -= (avgWater - 0.42) * 5.2 * dt;
    } else if (avgWater > 0.28) {
      this.satisfaction -= (avgWater - 0.26) * 2.1 * dt;
    } else if (avgWater <= this.level.targetAvgWater + 0.04) {
      this.satisfaction += 4.2 * dt;
    } else {
      this.satisfaction += 1.4 * dt;
    }
    this.satisfaction = Math.max(0, Math.min(100, this.satisfaction));

    // 7. Win / Lose checks
    if (avgWater <= this.level.targetAvgWater && maxWater <= this.level.targetMaxWater) {
      this.holdTimer = Math.min(this.level.holdDuration, this.holdTimer + dt);
      if (this.holdTimer >= this.level.holdDuration) {
        this.finished = true;
        this.lastResult = this.computeResult(true);
        return this.lastResult;
      }
    } else {
      this.holdTimer = Math.max(0, this.holdTimer - dt * 0.75);
    }

    if (this.satisfaction <= 0.1) {
      this.finished = true;
      this.lastResult = this.computeResult(false, 'ความพึงพอใจของประชาชนลดลงจนหมด');
      return this.lastResult;
    }

    if (this.timeRemaining <= 0) {
      this.finished = true;
      this.lastResult = this.computeResult(false, 'หมดเวลาปฏิบัติภารกิจก่อนน้ำจะลดระดับ');
      return this.lastResult;
    }

    return null;
  }

  private computeResult(won: boolean, loseReason?: string): ScoreBreakdown {
    const timeRatio = this.timeRemaining / Math.max(1, this.level.timeLimit);
    const budgetRatio = this.budget / Math.max(1, this.level.budget);
    const satRatio = this.satisfaction / 100;

    const speedScore = won ? Math.round(timeRatio * 1000) : Math.round(timeRatio * 200);
    const budgetScore = won ? Math.round(budgetRatio * 1000) : Math.round(budgetRatio * 150);
    const satisfactionScore = Math.round(satRatio * 1000);
    const totalScore = speedScore + budgetScore + satisfactionScore;

    let stars: 0 | 1 | 2 | 3 = 0;
    if (won) {
      if (totalScore >= 1900 && this.satisfaction >= 78) stars = 3;
      else if (totalScore >= 1350 || this.satisfaction >= 60) stars = 2;
      else stars = 1;
    }

    return {
      speedScore,
      budgetScore,
      satisfactionScore,
      totalScore,
      stars,
      timeUsed: Math.round(this.level.timeLimit - this.timeRemaining),
      timeRemaining: Math.round(this.timeRemaining),
      budgetRemaining: Math.round(this.budget),
      finalSatisfaction: Math.round(this.satisfaction),
      won,
      loseReason,
    };
  }

  public getHudSnapshot(): HudSnapshot {
    const roads = this.getRoadTiles();
    let sum = 0;
    let maxW = 0;
    let flooded = 0;
    let blockedDrains = 0;

    for (const r of roads) {
      sum += r.waterLevel;
      if (r.waterLevel > maxW) maxW = r.waterLevel;
      if (r.waterLevel > 0.35) flooded += 1;
      if (r.hasDrain && r.drainBlocked) blockedDrains += 1;
    }

    const avg = roads.length > 0 ? sum / roads.length : 0;
    const maxRain = Math.max(...this.level.rainPhases.map((p) => p.intensity), 0.05);

    return {
      timeRemaining: this.timeRemaining,
      timeLimit: this.level.timeLimit,
      budget: this.budget,
      maxBudget: this.level.budget,
      satisfaction: this.satisfaction,
      avgRoadWater: Math.min(100, Math.round((avg / 1.0) * 100)),
      maxRoadWater: Math.min(100, Math.round((maxW / 1.0) * 100)),
      floodedRoadsCount: flooded,
      totalRoadsCount: roads.length,
      blockedDrainsRemaining: blockedDrains,
      rainIntensity: Math.min(1, this.rainIntensity / maxRain),
      rainLabel: this.rainLabel,
      holdProgress: Math.min(1, this.holdTimer / Math.max(0.1, this.level.holdDuration)),
      pondsBuilt: this.pondsBuilt,
      pumpsBuilt: this.pumpsBuilt,
      slopesBuilt: this.slopesBuilt,
      drainsCleared: this.drainsCleared,
      paused: this.paused,
    };
  }
}
