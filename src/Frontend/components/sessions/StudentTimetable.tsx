"use client";
import TimetableGrid, { BaseSession } from "./TimetableGrid";

export interface StudentSession extends BaseSession {
  course_name?: string;
  room?: string;
  lecturer_name?: string;
  periods?: number;
  is_active: boolean;
  was_opened: boolean;
  student_status: "present" | "late" | "absent" | null;
}

const hm = (t: string) => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

type CellStatus = "present" | "late" | "skip" | "absent" | "no_session" | "ongoing" | "upcoming";
// Trạng thái thể hiện chủ yếu bằng VIỀN TRÁI đậm (hạn chế tô nền).
const STATUS_META: Record<CellStatus, { border: string; text: string; label: string }> = {
  present:    { border: "border-l-emerald-500", text: "text-emerald-700", label: "Đúng giờ" },
  late:       { border: "border-l-emerald-500", text: "text-emerald-700", label: "Đi học (muộn)" },
  skip:       { border: "border-l-amber-500",   text: "text-amber-700",   label: "Cúp tiết" },
  absent:     { border: "border-l-red-500",     text: "text-red-600",     label: "Vắng" },
  no_session: { border: "border-l-slate-400",   text: "text-slate-500",   label: "GV không mở" },
  ongoing:    { border: "border-l-blue-500",    text: "text-blue-600",    label: "Đang diễn ra" },
  upcoming:   { border: "border-l-slate-300",   text: "text-slate-500",   label: "Sắp học" },
};

function buoiStatus(phases: StudentSession[], now: Date): CellStatus {
  if (phases.some((p) => p.is_active)) return "ongoing";
  const held = phases.some((p) => p.was_opened);
  const allFuture = phases.every((p) => new Date(p.start_time).getTime() > now.getTime());
  if (!held) return allFuture ? "upcoming" : "no_session";
  const opened = phases.filter((p) => p.was_opened);
  const attended = opened.filter((p) => p.student_status === "present" || p.student_status === "late");
  if (attended.length === 0) return "absent";
  if (attended.length < opened.length) return "skip";
  return attended.some((p) => p.student_status === "late") ? "late" : "present";
}

export default function StudentTimetable({ sessions }: { sessions: StudentSession[] }) {
  const now = new Date();
  const legend = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1.5 rounded-sm bg-emerald-500" /> Điểm danh đúng giờ</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1.5 rounded-sm bg-amber-500" /> Cúp tiết (thiếu 1 phiên)</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1.5 rounded-sm bg-red-500" /> Vắng (không điểm danh)</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1.5 rounded-sm bg-slate-400" /> GV không mở phiên</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1.5 rounded-sm bg-blue-500" /> Đang diễn ra / sắp học</span>
    </div>
  );

  return (
    <TimetableGrid
      sessions={sessions}
      legend={legend}
      renderCard={(code, phases) => {
        const meta = STATUS_META[buoiStatus(phases, now)];
        const totalTiet = phases.reduce((n, p) => n + (p.periods || 0), 0);
        return (
          <div className={`flex h-full flex-col rounded border border-slate-300 border-l-4 ${meta.border} bg-white p-1.5`} title={`${phases[0].course_name || code} · ${meta.label}`}>
            <div className="truncate text-[11px] font-semibold text-slate-800">{phases[0].course_name || code}</div>
            <div className="truncate text-[10px] text-slate-500">{code}{phases[0].room ? ` · P.${phases[0].room}` : ""}</div>
            {phases[0].lecturer_name && <div className="truncate text-[10px] text-slate-400">GV: {phases[0].lecturer_name}</div>}
            <div className="text-[10px] text-slate-400">{hm(phases[0].start_time)}{totalTiet ? ` · ${totalTiet} tiết` : ""}</div>
            <div className={`mt-0.5 text-[10px] font-semibold ${meta.text}`}>{meta.label}</div>
          </div>
        );
      }}
    />
  );
}
