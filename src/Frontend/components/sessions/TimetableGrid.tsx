"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";

// Lưới thời khóa biểu dùng chung: cột = thứ, hàng = tiết (1–16).
// Buổi sáng chiếm tiết 1–4, buổi chiều chiếm tiết 6–9 (thẻ trải dài nhiều tiết).
// Phong cách trường học: nền trắng, viền rõ, hạn chế màu.
export interface BaseSession {
  session_id: number;
  class_code: string;
  session_date: string;
  start_time: string;
  label: string | null;
}

const DOW = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];
const PERIODS = Array.from({ length: 16 }, (_, i) => i + 1); // 1..16
const MORNING = { first: 1, last: 4 };   // sáng: tiết 1–4
const AFTERNOON = { first: 6, last: 9 };  // chiều: tiết 6–9

function mondayOf(d: Date) {
  const x = new Date(d);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  x.setHours(0, 0, 0, 0);
  return x;
}
const dmy = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
function isSameDay(iso: string, d: Date) {
  const s = new Date(iso);
  return s.getFullYear() === d.getFullYear() && s.getMonth() === d.getMonth() && s.getDate() === d.getDate();
}
export function shiftOf(s: BaseSession): "morning" | "afternoon" {
  if (s.label?.includes("Sáng")) return "morning";
  if (s.label?.includes("Chiều")) return "afternoon";
  return new Date(s.start_time).getHours() < 12 ? "morning" : "afternoon";
}

export default function TimetableGrid<T extends BaseSession>({
  sessions,
  renderCard,
  legend,
}: {
  sessions: T[];
  renderCard: (classCode: string, phases: T[]) => React.ReactNode;
  legend?: React.ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const base = mondayOf(today);
  base.setDate(base.getDate() + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() + i); return d; });
  const weekLabel = `${dmy(days[0])} – ${dmy(days[6])}/${days[6].getFullYear()}`;

  // Nhóm phiên theo lớp cho từng (ngày, buổi)
  const groupFor = (day: Date, shiftKey: "morning" | "afternoon") => {
    const items = sessions
      .filter((s) => isSameDay(s.session_date, day) && shiftOf(s) === shiftKey)
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
    const byClass = new Map<string, T[]>();
    for (const s of items) { if (!byClass.has(s.class_code)) byClass.set(s.class_code, []); byClass.get(s.class_code)!.push(s); }
    return byClass;
  };
  const dayBlocks = days.map((d) => ({ morning: groupFor(d, "morning"), afternoon: groupFor(d, "afternoon") }));

  const blockAt = (p: number): { key: "morning" | "afternoon"; first: number; span: number } | null => {
    if (p >= MORNING.first && p <= MORNING.last) return { key: "morning", first: MORNING.first, span: MORNING.last - MORNING.first + 1 };
    if (p >= AFTERNOON.first && p <= AFTERNOON.last) return { key: "afternoon", first: AFTERNOON.first, span: AFTERNOON.last - AFTERNOON.first + 1 };
    return null;
  };

  return (
    <div className="space-y-3">
      {/* Điều hướng tuần */}
      <div className="flex items-center justify-between">
        <button onClick={() => setOffset(offset - 1)} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
          <ChevronLeft className="h-4 w-4" /> Tuần trước
        </button>
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <CalendarDays className="h-4 w-4 text-slate-500" /> {weekLabel}
          {offset !== 0 && <button onClick={() => setOffset(0)} className="rounded-md border border-slate-300 px-2 py-0.5 text-xs font-normal text-slate-600 hover:bg-slate-50">Tuần này</button>}
        </div>
        <button onClick={() => setOffset(offset + 1)} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
          Tuần sau <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Lưới */}
      <div className="overflow-x-auto rounded-lg border-2 border-slate-300">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-16 border-b-2 border-r-2 border-slate-300 bg-slate-100 px-1 py-2 text-xs font-semibold text-slate-600">Tiết</th>
              {days.map((d, i) => {
                const isToday = isSameDay(d.toISOString(), today);
                return (
                  <th key={i} className={`border-b-2 border-r border-slate-300 px-2 py-2 text-center ${isToday ? "bg-blue-50" : "bg-slate-50"}`}>
                    <div className={`text-xs font-bold ${isToday ? "text-blue-700" : "text-slate-700"}`}>{DOW[i]}</div>
                    <div className={`text-[11px] ${isToday ? "text-blue-500" : "text-slate-500"}`}>{dmy(d)}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((p) => {
              const block = blockAt(p);
              return (
                <tr key={p}>
                  <td className="h-9 w-16 border-r-2 border-t border-slate-300 bg-blue-600 px-1 text-center align-middle text-[11px] font-semibold text-white">
                    Tiết {p}
                  </td>
                  {days.map((d, di) => {
                    const isToday = isSameDay(d.toISOString(), today);
                    const cellBg = isToday ? "bg-blue-50/40" : "bg-white";
                    if (block) {
                      const grp = dayBlocks[di][block.key];
                      if (grp.size > 0) {
                        if (p !== block.first) return null; // ô đã bị thẻ phía trên trải xuống
                        return (
                          <td key={di} rowSpan={block.span} className={`h-px border-r border-t border-slate-300 p-1 ${cellBg}`}>
                            <div className="flex h-full flex-col gap-1">
                              {Array.from(grp.entries()).map(([code, phases]) => (
                                <div key={code} className="min-h-0 flex-1">{renderCard(code, phases)}</div>
                              ))}
                            </div>
                          </td>
                        );
                      }
                    }
                    // Tiết trống (hoặc tiết nghỉ 5, tối 10–16)
                    return <td key={di} className={`h-9 border-r border-t border-slate-200 ${cellBg}`} />;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {legend}
    </div>
  );
}
