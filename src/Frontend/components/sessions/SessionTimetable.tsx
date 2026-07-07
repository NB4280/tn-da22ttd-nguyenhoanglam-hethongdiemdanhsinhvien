"use client";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import TimetableGrid, { BaseSession } from "./TimetableGrid";

export interface TimetableSession extends BaseSession {
  course_name?: string;
  room?: string;
  lecturer_name?: string;
  periods?: number;
  is_active: boolean;
  checked_in_count?: number;
  can_open_now?: boolean;
}

const hm = (t: string) => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
function phaseShort(s: TimetableSession) {
  if (s.label?.includes("Cuối")) return "Cuối";
  if (s.label?.includes("Đầu")) return "Đầu";
  return "Phiên";
}

// 1 phiên: viền + chấm trạng thái, hạn chế màu (xanh=đang mở, chấm xám=đã đóng).
function PhaseChip({ s, role, onDelete }: { s: TimetableSession; role: "lecturer" | "admin"; onDelete?: (s: TimetableSession) => void }) {
  const dot = s.is_active ? "bg-emerald-500" : s.can_open_now ? "bg-slate-500" : "bg-slate-300";
  const border = s.is_active ? "border-emerald-400" : "border-slate-300";
  const body = (
    <div className={`flex items-center gap-1 rounded border ${border} bg-white px-1.5 py-0.5 text-[10px] text-slate-700`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <span className="font-semibold">{phaseShort(s)}</span>
      <span className="text-slate-500">{hm(s.start_time)}</span>
      {s.periods ? <span className="text-slate-400">· {s.periods}t</span> : null}
      {s.is_active && <span className="ml-auto font-semibold text-emerald-600">mở</span>}
      {role === "admin" && onDelete && (
        <button type="button" onClick={(e) => { e.preventDefault(); onDelete(s); }} className="ml-auto text-slate-400 hover:text-red-500" title="Xóa phiên">
          <Trash2 className="h-3 w-3" />
        </button>
      )}
    </div>
  );
  return role === "lecturer" ? (
    <Link href={`/lecturer/sessions/${s.session_id}/attendance`} className="block hover:opacity-80" title="Vào điểm danh">{body}</Link>
  ) : body;
}

export default function SessionTimetable({
  sessions, role, onDelete,
}: {
  sessions: TimetableSession[];
  role: "lecturer" | "admin";
  onDelete?: (s: TimetableSession) => void;
}) {
  const legend = (
    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Đang mở</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-500" /> Đang trong giờ (mở được)</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-300" /> Ngoài giờ / đã đóng</span>
      {role === "lecturer" && <span className="text-slate-400">· Bấm 1 phiên để vào điểm danh</span>}
    </div>
  );

  return (
    <TimetableGrid
      sessions={sessions}
      legend={legend}
      renderCard={(code, phases) => (
        <div className="flex h-full flex-col rounded border border-slate-300 bg-white p-1.5">
          <div className="truncate text-[11px] font-semibold text-slate-800" title={phases[0].course_name || code}>
            {phases[0].course_name || code}
          </div>
          <div className="truncate text-[10px] text-slate-500">{code}{phases[0].room ? ` · P.${phases[0].room}` : ""}</div>
          {phases[0].lecturer_name && <div className="truncate text-[10px] text-slate-400">GV: {phases[0].lecturer_name}</div>}
          <div className="mt-1 space-y-1">
            {phases.map((s) => <PhaseChip key={s.session_id} s={s} role={role} onDelete={onDelete} />)}
          </div>
        </div>
      )}
    />
  );
}
