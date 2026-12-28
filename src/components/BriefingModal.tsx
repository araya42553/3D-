import {
  ArrowLeft,
  Wrench,
  Waves,
  Gauge,
  TrendingDown,
  MousePointerClick,
  Play,
  Keyboard,
} from 'lucide-react';
import { TOOLS } from '../game/levels';
import type { LevelConfig, ToolId } from '../game/types';

interface BriefingModalProps {
  level: LevelConfig;
  onStart: () => void;
  onBack: () => void;
}

function ToolIcon({ id }: { id: ToolId }) {
  switch (id) {
    case 'clear_drain':
      return <Wrench className="w-4 h-4 text-orange-600" />;
    case 'retention_pond':
      return <Waves className="w-4 h-4 text-teal-600" />;
    case 'water_pump':
      return <Gauge className="w-4 h-4 text-sky-600" />;
    case 'road_slope':
      return <TrendingDown className="w-4 h-4 text-indigo-600" />;
  }
}

export function BriefingModal({ level, onStart, onBack }: BriefingModalProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-6 pointer-events-none">
      <div className="w-full max-w-3xl bg-white/96 rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-7 space-y-5 pointer-events-auto max-h-[92vh] overflow-y-auto thin-scroll">
        {/* Title Row */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-sky-700">
              คำชี้แจงก่อนเริ่มด่านที่ {level.id} · {level.difficulty}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {level.title}
            </h2>
            <p className="text-sm text-slate-600">{level.description}</p>
          </div>
          <div className="text-right font-mono-num text-xs text-slate-600 space-y-0.5 shrink-0">
            <div>งบประมาณ <strong className="text-emerald-700">฿{level.budget.toLocaleString('th-TH')}</strong></div>
            <div>เวลา <strong className="text-sky-700">{level.timeLimit} วินาที</strong></div>
            <div>เป้าหมายน้ำเฉลี่ย ≤ <strong>{Math.round(level.targetAvgWater * 100)}%</strong></div>
          </div>
        </div>

        {/* How to use the 4 engineering tools */}
        <div className="space-y-2.5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            คู่มืออุปกรณ์วิศวกรรมระบายน้ำ (เลือกด้วยคลิกหรือกดปุ่ม 1–4)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TOOLS.map((tool) => (
              <div
                key={tool.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/75 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                    <ToolIcon id={tool.id} />
                    <span>{tool.name}</span>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-slate-700">
                    [{tool.hotkey}] · ฿{tool.cost}
                  </span>
                </div>
                <p className="text-xs font-medium text-sky-800">
                  ตำแหน่งใช้งาน: {tool.targetText}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{tool.detailedGuide}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Controls & Objective */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/80 text-xs text-slate-600">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-sm">
              <MousePointerClick className="w-4 h-4 text-sky-600" />
              กติกาและเป้าหมาย
            </div>
            <p className="leading-relaxed">
              ลดระดับน้ำขังเฉลี่ยบนถนนให้ต่ำกว่า <strong>{Math.round(level.targetAvgWater * 100)}%</strong>{' '}
              และรักษาความพึงพอใจของประชาชนให้สูงอย่างต่อเนื่อง {level.holdDuration} วินาทีก่อนหมดเวลา
            </p>
            <p className="text-slate-700 leading-relaxed">
              <strong>เคล็ดลับ:</strong> {level.tip}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-sm">
              <Keyboard className="w-4 h-4 text-sky-600" />
              ปุ่มควบคุม
            </div>
            <ul className="space-y-1 leading-relaxed">
              <li><strong>คลิกซ้ายบนแผนที่:</strong> ติดตั้งอุปกรณ์ที่เลือก (วงเขียว = วางได้)</li>
              <li><strong>ลากเมาส์ / ลูกกลิ้งเมาส์:</strong> หมุนและซูมมุมกล้อง 3 มิติ</li>
              <li><strong>ปุ่ม 1–4:</strong> สลับเลือกเครื่องมืออย่างรวดเร็ว</li>
              <li><strong>H:</strong> ซ่อน/แสดงแผงเครื่องมือ · <strong>R:</strong> รีเซ็ตมุมกล้อง · <strong>Space:</strong> หยุดชั่วคราว</li>
            </ul>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับไปเลือกด่าน
          </button>

          <button
            type="button"
            onClick={onStart}
            className="flex items-center gap-2 px-7 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-display font-semibold text-base shadow-md transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            เริ่มภารกิจ
          </button>
        </div>
      </div>
    </div>
  );
}
