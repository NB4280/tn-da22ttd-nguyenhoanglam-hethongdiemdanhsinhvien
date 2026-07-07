"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import SessionTimetable, { TimetableSession } from "@/components/sessions/SessionTimetable";
import api from "@/lib/axios";

export default function SessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<TimetableSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/lecturer/sessions");
        setSessions(res.data.sessions);
      } catch { toast("Không tải được danh sách buổi học", "error"); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Buổi điểm danh</h1>
        <p className="text-sm text-slate-500">Lịch buổi học do quản trị viên sắp xếp. Tới giờ, bấm vào phiên để vào mở điểm danh.</p>
      </div>

      {loading ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Đang tải lịch...</CardContent></Card>
      ) : sessions.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Chưa có buổi học nào được xếp lịch</CardContent></Card>
      ) : (
        <SessionTimetable sessions={sessions} role="lecturer" />
      )}
    </div>
  );
}
