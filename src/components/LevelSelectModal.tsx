import { ArrowLeft, Star, Play, Clock, Wallet } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { getTotalStats } from '../game/storage';
import type { LevelConfig, PlayerProfile } from '../game/types';

interface LevelSelectModalProps {
  profile: PlayerProfile;
  onSelectLevel: (level: LevelConfig) => void;
  onSwitchUser: () => void;
}

export function LevelSelectModal({
  profile,
  onSelectLevel,
  onSwitchUser,
}: LevelSelectModalProps) {
  const stats = getTotalStats(profile);

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-8 pointer-events-none">
      <div className="w-full max-w-4xl bg-white/95 rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-8 space-y-6 pointer-events-auto max-h-[92vh] overflow-y-auto thin-scroll">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              เลือกพื้นที่ปฏิบัติภารกิจ
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
              <span>วิศวกร: <strong className="text-slate-900">{profile.name}</strong></span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono-num">ผ่านแล้ว {stats.clearedCount}/4 ด่าน</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono-num">{stats.totalStars}/12 ★</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono-num text-sky-700 font-semibold">
                {stats.totalScore.toLocaleString('th-TH')} คะแนน
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchUser}
            className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            เปลี่ยนชื่อผู้เล่น
          </button>
        </div>

        {/* Level Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {LEVELS.map((level) => {
            const rec = profile.records[level.id];
            return (
              <div
                key={level.id}
                className="flex flex-col justify-between gap-4 p-5 rounded-xl border border-slate-200 bg-slate-50/75 hover:bg-white hover:border-sky-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      ด่านที่ {level.id} · {level.difficulty}
                    </span>
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            rec && rec.bestStars >= s ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <h3 className="font-display text-xl font-bold text-slate-900">
                    {level.title}
                  </h3>
                  <p className="text-xs font-medium text-slate-500">{level.district}</p>
                  <p className="text-sm text-slate-600 leading-relaxed">{level.description}</p>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-200/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono-num">
                    <span className="flex items-center gap-1">
                      <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                      ฿{level.budget.toLocaleString('th-TH')}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-sky-600" />
                      {level.timeLimit} วินาที
                    </span>
                    <span>
                      ท่ออุดตัน {level.blockedDrains.length} จุด
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 font-mono-num">
                      {rec
                        ? `สูงสุด ${rec.bestScore.toLocaleString('th-TH')} คะแนน`
                        : 'ยังไม่เคยผ่านด่าน'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectLevel(level)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {rec ? 'เล่นอีกครั้ง' : 'เริ่มด่านนี้'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
