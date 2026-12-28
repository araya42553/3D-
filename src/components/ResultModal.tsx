import { Star, RotateCcw, ArrowRight, LayoutGrid, CheckCircle2, AlertCircle } from 'lucide-react';
import type { LevelConfig, ScoreBreakdown } from '../game/types';

interface ResultModalProps {
  level: LevelConfig;
  result: ScoreBreakdown;
  hasNextLevel: boolean;
  onRetry: () => void;
  onNextLevel: () => void;
  onBackToLevels: () => void;
}

export function ResultModal({
  level,
  result,
  hasNextLevel,
  onRetry,
  onNextLevel,
  onBackToLevels,
}: ResultModalProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-6 pointer-events-none">
      <div className="w-full max-w-lg bg-white/96 rounded-2xl shadow-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6 pointer-events-auto">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            {result.won ? (
              <CheckCircle2 className="w-11 h-11 text-emerald-600" />
            ) : (
              <AlertCircle className="w-11 h-11 text-rose-500" />
            )}
          </div>
          <p className="text-xs font-medium text-slate-500">
            ด่านที่ {level.id} · {level.title}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {result.won ? 'แก้ไขปัญหาน้ำท่วมสำเร็จ!' : 'ภารกิจยังไม่สำเร็จ'}
          </h2>
          {result.loseReason && (
            <p className="text-sm text-rose-600">{result.loseReason}</p>
          )}

          {/* Stars */}
          <div className="flex items-center justify-center gap-2 pt-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-8 h-8 ${
                  result.stars >= s
                    ? 'fill-amber-400 text-amber-500'
                    : 'text-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 3-Factor Scoring System Breakdown */}
        <div className="space-y-3 border-y border-slate-200/80 py-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">
              คะแนนความเร็ว (เหลือเวลา {result.timeRemaining} วินาที)
            </span>
            <span className="font-mono-num font-semibold text-slate-900">
              {result.speedScore.toLocaleString('th-TH')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">
              คะแนนงบประมาณคงเหลือ (฿{result.budgetRemaining.toLocaleString('th-TH')})
            </span>
            <span className="font-mono-num font-semibold text-slate-900">
              {result.budgetScore.toLocaleString('th-TH')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">
              คะแนนความพึงพอใจประชาชน ({result.finalSatisfaction}%)
            </span>
            <span className="font-mono-num font-semibold text-slate-900">
              {result.satisfactionScore.toLocaleString('th-TH')}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-base">
            <span className="font-display font-bold text-slate-900">คะแนนรวมทั้งหมด</span>
            <span className="font-mono-num font-bold text-sky-700 text-xl">
              {result.totalScore.toLocaleString('th-TH')}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 hover:bg-slate-100 font-medium text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            เล่นด่านนี้อีกครั้ง
          </button>

          {result.won && hasNextLevel ? (
            <button
              type="button"
              onClick={onNextLevel}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-display font-semibold text-sm shadow-md transition-colors cursor-pointer"
            >
              ด่านถัดไป
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackToLevels}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-display font-semibold text-sm shadow-md transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              กลับหน้าเลือกด่าน
            </button>
          )}
        </div>
        {result.won && hasNextLevel && (
          <button
            type="button"
            onClick={onBackToLevels}
            className="w-full text-center text-xs text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            กลับไปเลือกด่านอื่น
          </button>
        )}
      </div>
    </div>
  );
}
