"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/axios";
import { Users, CheckSquare, Clock, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function LecturerDashboard() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const [pendingCount, setPendingCount] = useState(0);
  const [studentCount, setStudentCount] = useState<number | null>(null);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [pending, sessions, students] = await Promise.all([
          api.get("/api/lecturer/pending-students"),
          api.get("/api/lecturer/sessions"),
          api.get("/api/lecturer/students"),
        ]);
        setPendingCount(pending.data.count);
        setActiveSessions(sessions.data.sessions.filter((s: any) => s.is_active));
        setStudentCount(students.data.count);
      } catch {
        toast("Không tải được dữ liệu tổng quan", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Xin chào, {user?.username}</h1>
        <p className="text-gray-500">Tổng quan hoạt động của bạn</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="hover:shadow-card-hover">
          <CardContent className="flex items-center gap-4 pt-6">
            <div className="rounded-xl bg-amber-50 p-2.5 ring-1 ring-inset ring-amber-600/10"><Clock className="h-6 w-6 text-amber-600" /></div>
            <div>
              {loading ? <Skeleton className="mb-1 h-8 w-10" /> : (
                <p className="text-3xl font-bold tracking-tight text-slate-900">{pendingCount}</p>
              )}
              <p className="text-sm text-slate-500">SV chờ duyệt</p>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-card-hover">
          <CardContent className="flex items-center gap-4 pt-6">
            <div className="rounded-xl bg-emerald-50 p-2.5 ring-1 ring-inset ring-emerald-600/10"><CheckSquare className="h-6 w-6 text-emerald-600" /></div>
            <div>
              {loading ? <Skeleton className="mb-1 h-8 w-10" /> : (
                <p className="text-3xl font-bold tracking-tight text-slate-900">{activeSessions.length}</p>
              )}
              <p className="text-sm text-slate-500">Buổi đang mở</p>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-card-hover">
          <CardContent className="flex items-center gap-4 pt-6">
            <div className="rounded-xl bg-blue-50 p-2.5 ring-1 ring-inset ring-blue-600/10"><Users className="h-6 w-6 text-blue-600" /></div>
            <div>
              {loading ? <Skeleton className="mb-1 h-8 w-10" /> : (
                <p className="text-3xl font-bold tracking-tight text-slate-900">{studentCount ?? "—"}</p>
              )}
              <p className="text-sm text-slate-500">Sinh viên quản lý</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Buổi học đang mở */}
      {activeSessions.length > 0 && (
        <div>
          <h2 className="mb-3 font-semibold text-gray-700">Buổi học đang mở</h2>
          <div className="space-y-2">
            {activeSessions.map((s) => (
              <Card key={s.session_id}>
                <CardContent className="flex items-center justify-between py-4 px-5">
                  <div>
                    <p className="font-medium">{s.course_name} — {s.class_code}</p>
                    <p className="text-sm text-gray-500">{s.room} · {new Date(s.session_date).toLocaleDateString("vi-VN")}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="success">Đang mở</Badge>
                    <Link href={`/lecturer/sessions/${s.session_id}/attendance`}>
                      <Button size="sm"><ArrowRight className="mr-1 h-4 w-4" />Điểm danh</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Quick links */}
      {pendingCount > 0 && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 flex items-center justify-between">
          <p className="text-sm text-yellow-800">
            Có <strong>{pendingCount}</strong> sinh viên đang chờ bạn duyệt khuôn mặt
          </p>
          <Link href="/lecturer/students">
            <Button size="sm" variant="warning">Xem ngay <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </Link>
        </div>
      )}
    </div>
  );
}
