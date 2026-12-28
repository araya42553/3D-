import { Trophy, User, Play, Award, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { LeaderboardEntry, PlayerProfile } from '../game/types';

interface LoginScreenProps {
  defaultName: string;
  initialRemember: boolean;
  savedProfiles: PlayerProfile[];
  leaderboard: LeaderboardEntry[];
  onSubmitName: (name: string, remember: boolean) => void;
  onRemoveProfile: (name: string) => void;
}

export function LoginScreen({
  defaultName,
  initialRemember,
  savedProfiles,
  leaderboard,
  onSubmitName,
  onRemoveProfile,
}: LoginScreenProps) {
  const [name, setName] = useState(defaultName);
  const [remember, setRemember] = useState(initialRemember);
  const [error, setError] = useState('');

  useEffect(() => {
    setName(defaultName);
  }, [defaultName]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) {
      setError('กรุณากรอกชื่อผู้เล่นก่อนเริ่มภารกิจ');
      return;
    }
    setError('');
    onSubmitName(cleaned, remember);
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-8 pointer-events-none">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-5 pointer-events-auto">
        {/* Main Login & Title Card */}
        <section className="lg:col-span-7 bg-white/95 rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="text-xs font-medium text-sky-700 tracking-wide">
              เกมจำลองวิศวกรรมชุมชน 3 มิติ · การแก้ไขปัญหาน้ำท่วมขังถนน
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
              เมืองร่มรื่น ไร้ท่วม
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              รับบทวิศวกรชุมชนวางแผนขุดลอกท่อ สร้างบ่อหน่วงน้ำใต้ดิน ติดตั้งเครื่องสูบน้ำ
              และปรับความลาดชันถนน เพื่อช่วยเมืองจากพายุฝนตกหนักให้ทันเวลา
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="player-name"
                className="flex items-center gap-2 text-sm font-semibold text-slate-800"
              >
                <User className="w-4 h-4 text-sky-600" />
                ลงชื่อเข้าใช้ (บันทึกสถิติคะแนนอัตโนมัติ)
              </label>
              <input
                id="player-name"
                type="text"
                value={name}
                maxLength={28}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="กรอกชื่อเล่นหรือชื่อ-สกุลของคุณ..."
                className="w-full px-4 py-3 text-base rounded-xl border border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-colors"
                autoFocus
              />
              {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 accent-sky-600"
                />
                <span>จำชื่อผู้ลงชื่อเข้าใช้ในเครื่องนี้</span>
              </label>
              {defaultName && name === defaultName && (
                <span className="text-xs text-sky-700 font-medium whitespace-nowrap">
                  ใช้ชื่อที่จำไว้ล่าสุด
                </span>
              )}
            </div>

            {/* Saved/Recent Player Names */}
            {savedProfiles.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs text-slate-500">รายชื่อที่จำไว้ (คลิกเพื่อเลือกใช้งาน):</p>
                <div className="flex flex-wrap gap-1.5">
                  {savedProfiles.map((p) => {
                    const isSelected = name.trim().toLowerCase() === p.name.trim().toLowerCase();
                    return (
                      <div
                        key={p.name}
                        className={`inline-flex items-center rounded-lg border text-xs transition-colors ${
                          isSelected
                            ? 'bg-sky-50 border-sky-400 text-sky-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setName(p.name);
                            if (error) setError('');
                          }}
                          className="pl-2.5 pr-1.5 py-1.5 font-medium cursor-pointer whitespace-nowrap"
                        >
                          {p.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveProfile(p.name)}
                          className="pr-1.5 pl-0.5 py-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title={`ลบชื่อ ${p.name}`}
                          aria-label={`ลบชื่อ ${p.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 active:bg-sky-800 text-white font-display font-semibold text-base shadow-md transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {name.trim() ? `เข้าเล่นในชื่อ "${name.trim()}"` : 'เข้าสู่เมืองและเลือกด่าน'}
            </button>
          </form>

          {/* Creator Credit (Explicitly Required on Home Screen) */}
          <div className="pt-4 border-t border-slate-200/80 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Award className="w-3.5 h-3.5 text-amber-600" />
              ข้อมูลผู้จัดทำ
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-800">
              <span className="font-semibold">นางสาวอารยา เจริญศิลป์</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span>ชั้น ม.4/12</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono-num">เลขที่ 1</span>
            </div>
          </div>
        </section>

        {/* Local High-Score Leaderboard Card */}
        <aside className="lg:col-span-5 bg-white/95 rounded-2xl shadow-xl border border-slate-200/80 p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                ทำเนียบวิศวกรชุมชน
              </h2>
            </div>
            <span className="text-xs text-slate-500">สถิติในเครื่อง</span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500 space-y-2">
              <p className="text-sm font-medium text-slate-700">ยังไม่มีสถิติผู้เล่น</p>
              <p className="text-xs max-w-[220px] leading-relaxed">
                กรอกชื่อและผ่านด่านแรกเพื่อบันทึกคะแนนสูงสุดและจำนวนดาวของคุณที่นี่
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 thin-scroll overflow-y-auto max-h-64 lg:max-h-72">
              {leaderboard.map((entry, idx) => (
                <div
                  key={`${entry.playerName}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 text-center font-mono-num text-xs font-semibold text-slate-500">
                      {idx + 1}.
                    </span>
                    <button
                      type="button"
                      onClick={() => setName(entry.playerName)}
                      className="truncate font-medium text-slate-800 hover:text-sky-700 transition-colors cursor-pointer text-left"
                      title="คลิกเพื่อใช้ชื่อนี้"
                    >
                      {entry.playerName}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono-num text-xs text-slate-600">
                    <span>{entry.totalStars} ★</span>
                    <span className="font-semibold text-sky-700">
                      {entry.totalScore.toLocaleString('th-TH')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto pt-3 border-t border-slate-200/80 text-xs text-slate-500 leading-relaxed">
            รองรับ 4 ด่านความยาก · คิดคะแนนจากความเร็ว งบประมาณคงเหลือ และความพึงพอใจของประชาชน
          </div>
        </aside>
      </div>
    </div>
  );
}
