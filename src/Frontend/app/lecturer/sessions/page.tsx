"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { Play, Square, Eye, CalendarClock } from "lucide-react";
import Link from "next/link";

interface Session {
  session_id: number; class_code: string; session_date: string;
  start_time: string; late_threshold: number; is_active: boolean;
  course_name: string; room: string; checked_in_count: number;
}

export default function SessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/lecturer/sessions");
      setSessions(res.data.sessions);
    } catch { toast("Không tải được danh sách buổi học", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchSessions(); }, []);

  const openSession = async (id: number) => {
    try {
      const res = await api.patch(`/api/lecturer/sessions/${id}/open`);
      toast(res.data.message, "success");
      fetchSessions();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi khi mở buổi", "error"); }
  };

  const closeSession = async (id: number) => {
    try {
      await api.patch(`/api/lecturer/sessions/${id}/close`);
      toast("Đã đóng buổi điểm danh", "success");
      fetchSessions();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Buổi điểm danh</h1>
        <p className="text-sm text-slate-500">Lịch buổi học do quản trị viên sắp xếp. Tới giờ, bạn mở phiên để điểm danh rồi đóng lại.</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                {["Lớp", "Môn học", "Ngày", "Phòng", "Điểm danh", "Trạng thái", "Thao tác"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-gray-400">Đang tải...</td></tr>
              ) : sessions.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-gray-400">Chưa có buổi học nào</td></tr>
              ) : sessions.map((s) => (
                <tr key={s.session_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium">{s.class_code}</td>
                  <td className="px-4 py-3">{s.course_name}</td>
                  <td className="px-4 py-3 text-gray-500">{new Date(s.session_date).toLocaleDateString("vi-VN")}</td>
                  <td className="px-4 py-3 text-gray-500">{s.room}</td>
                  <td className="px-4 py-3 font-medium">{s.checked_in_count} SV</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.is_active ? "success" : "secondary"}>
                      {s.is_active ? "Đang mở" : "Đã đóng"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {!s.is_active ? (
                        <>
                          <Button size="sm" variant="success" onClick={() => openSession(s.session_id)}>
                            <Play className="mr-1 h-3 w-3" /> Mở
                          </Button>
                          <Link href={`/lecturer/sessions/${s.session_id}/attendance`}>
                            <Button size="sm" variant="outline"><Eye className="mr-1 h-3 w-3" /> Xem</Button>
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link href={`/lecturer/sessions/${s.session_id}/attendance`}>
                            <Button size="sm"><Eye className="mr-1 h-3 w-3" /> Điểm danh</Button>
                          </Link>
                          <Button size="sm" variant="destructive" onClick={() => closeSession(s.session_id)}>
                            <Square className="mr-1 h-3 w-3" /> Đóng
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
