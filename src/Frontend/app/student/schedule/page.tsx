"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import StudentTimetable, { StudentSession } from "@/components/sessions/StudentTimetable";
import api from "@/lib/axios";

export default function StudentSchedulePage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<StudentSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/student/timetable");
        setSessions(res.data.sessions);
      } catch { toast("Không tải được thời khóa biểu", "error"); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Thời khóa biểu</h1>
        <p className="text-sm text-slate-500">Lịch học các lớp bạn đã ghi danh, tô màu theo kết quả điểm danh từng buổi.</p>
      </div>

      {loading ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Đang tải thời khóa biểu...</CardContent></Card>
      ) : sessions.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Chưa có buổi học nào trong lịch</CardContent></Card>
      ) : (
        <StudentTimetable sessions={sessions} />
      )}
    </div>
  );
}
