import {
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  RotateCcw,
  Pause,
  Play,
  HelpCircle,
  Home,
  Wrench,
  Waves,
  Gauge,
  TrendingDown,
  CloudRain,
  Smile,
  Clock,
  Wallet,
  Droplets,
} from 'lucide-react';
import { TOOLS } from '../game/levels';
import type { ActionFeedback, HudSnapshot, LevelConfig, ToolId } from '../game/types';

interface GameHudProps {
  level: LevelConfig;
  hud: HudSnapshot;
  activeTool: ToolId;
  dockCollapsed: boolean;
  soundEnabled: boolean;
  feedback: ActionFeedback | null;
  onSelectTool: (tool: ToolId) => void;
  onToggleDock: () => void;
  onToggleSound: () => void;
  onTogglePause: () => void;
  onResetCamera: () => void;
  onOpenBriefing: () => void;
  onBackToLevels: () => void;
}

function ToolIcon({ id, active }: { id: ToolId; active: boolean }) {
  const cls = active ? 'w-4 h-4 text-white' : 'w-4 h-4 text-slate-700';
  switch (id) {
    case 'clear_drain':
      return <Wrench className={cls} />;
    case 'retention_pond':
      return <Waves className={cls} />;
    case 'water_pump':
      return <Gauge className={cls} />;
    case 'road_slope':
      return <TrendingDown className={cls} />;
  }
}

export function GameHud({
  level,
  hud,
  activeTool,
  dockCollapsed,
  soundEnabled,
  feedback,
  onSelectTool,
  onToggleDock,
  onToggleSound,
  onTogglePause,
  onResetCamera,
  onOpenBriefing,
  onBackToLevels,
}: GameHudProps) {
  const targetPct = Math.round(level.targetAvgWater * 100);
  const floodSafe = hud.avgRoadWater <= targetPct;
  const timeUrgent = hud.timeRemaining <= 20;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Compact Bar (Unobstructed center viewport) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
        {/* Left: Level Identity & Weather */}
        <div className="bg-white/94 border border-slate-200/90 shadow-md rounded-xl px-3.5 py-2 flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToLevels}
            className="text-slate-600 hover:text-slate-900 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            title="กลับหน้าเลือกด่าน"
            aria-label="กลับหน้าเลือกด่าน"
          >
            <Home className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold text-slate-900 leading-tight whitespace-nowrap truncate max-w-[180px] sm:max-w-none">
              ด่าน {level.id}: {level.title}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 whitespace-nowrap">
              <CloudRain className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>{hud.rainLabel}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono-num">
                ท่ออุดตัน {hud.blockedDrainsRemaining}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Core Metrics Strip */}
        <div className="bg-white/94 border border-slate-200/90 shadow-md rounded-xl px-3.5 py-2 flex items-center gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Clock className={`w-4 h-4 ${timeUrgent ? 'text-rose-600' : 'text-sky-600'}`} />
            <span className={`font-mono-num font-semibold ${timeUrgent ? 'text-rose-600' : 'text-slate-900'}`}>
              {Math.ceil(hud.timeRemaining)}s
            </span>
          </div>

          <span className="text-slate-200" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Wallet className="w-4 h-4 text-emerald-600" />
            <span className="font-mono-num font-semibold text-emerald-700">
              ฿{hud.budget.toLocaleString('th-TH')}
            </span>
          </div>

          <span className="text-slate-200" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Smile
              className={`w-4 h-4 ${
                hud.satisfaction >= 70
                  ? 'text-emerald-600'
                  : hud.satisfaction >= 40
                    ? 'text-amber-600'
                    : 'text-rose-600'
              }`}
            />
            <span className="font-mono-num font-semibold text-slate-900">
              {Math.round(hud.satisfaction)}%
            </span>
          </div>

          <span className="text-slate-200" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Droplets className={`w-4 h-4 ${floodSafe ? 'text-teal-600' : 'text-sky-700'}`} />
            <span className="font-mono-num font-semibold text-slate-900">
              {hud.avgRoadWater}%
            </span>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              (เป้า ≤{targetPct}%)
            </span>
          </div>
        </div>

        {/* Right: Quick Action Controls */}
        <div className="bg-white/94 border border-slate-200/90 shadow-md rounded-xl p-1.5 flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenBriefing}
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="คู่มือการเล่น"
            aria-label="คู่มือการเล่น"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="รีเซ็ตมุมกล้อง (R)"
            aria-label="รีเซ็ตมุมกล้อง"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
            aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="หยุด/เล่นต่อ (Space)"
          >
            {hud.paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
            {hud.paused ? 'เล่นต่อ' : 'พัก'}
          </button>
        </div>
      </div>

      {/* Center Subtle Status Banner (only when holding win stability or showing feedback toast) */}
      <div className="flex flex-col items-center gap-2 pointer-events-none my-auto mt-2 mb-auto">
        {hud.holdProgress > 0.05 && (
          <div className="bg-teal-700/95 text-white px-4 py-2 rounded-xl shadow-lg text-xs sm:text-sm font-medium flex items-center gap-3">
            <span>ถนนระบายน้ำได้ดีเยี่ยม! กำลังยืนยันความปลอดภัย</span>
            <div className="w-24 h-2 bg-teal-900/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-300 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${hud.holdProgress})` }}
              />
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`px-4 py-2 rounded-xl shadow-lg text-xs sm:text-sm font-medium border transition-opacity ${
              feedback.tone === 'success'
                ? 'bg-emerald-700/95 border-emerald-600 text-white'
                : feedback.tone === 'warning'
                  ? 'bg-amber-600/95 border-amber-500 text-white'
                  : 'bg-slate-800/95 border-slate-700 text-white'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto mb-1.5 px-3.5 py-1 rounded-t-xl rounded-b-md bg-white/94 border border-slate-200 shadow text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              แสดงแผงเครื่องมือ (H)
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              ซ่อนแผงเครื่องมือ (H)
            </>
          )}
        </button>

        <div
          className={`pointer-events-auto w-full max-w-[min(920px,95vw)] transition-all duration-200 ease-out origin-bottom ${
            dockCollapsed
              ? 'opacity-0 translate-y-6 pointer-events-none scale-95 h-0 overflow-hidden'
              : 'opacity-100 translate-y-0 scale-100'
          }`}
        >
          <div className="bg-white/95 border border-slate-200/90 shadow-xl rounded-2xl p-2 sm:p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TOOLS.map((tool) => {
              const selected = activeTool === tool.id;
              const canAfford = hud.budget >= tool.cost;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool.id)}
                  className={`flex flex-col items-start gap-1 p-2.5 sm:p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-sky-600 border-sky-700 text-white shadow-sm'
                      : canAfford
                        ? 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-white hover:border-sky-300'
                        : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ToolIcon id={tool.id} active={selected} />
                      <span className="font-display text-xs sm:text-sm font-semibold truncate">
                        {tool.shortName}
                      </span>
                    </div>
                    <span
                      className={`font-mono-num text-[11px] font-semibold shrink-0 ${
                        selected ? 'text-sky-100' : canAfford ? 'text-emerald-700' : 'text-rose-500'
                      }`}
                    >
                      ฿{tool.cost}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] leading-snug line-clamp-1 ${
                      selected ? 'text-sky-100' : 'text-slate-500'
                    }`}
                  >
                    [{tool.hotkey}] {tool.effectSummary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
