"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import ChangePasswordModal from "@/components/layout/ChangePasswordModal";
import api from "@/lib/axios";
import { User, Mail, BookOpen, IdCard, GraduationCap, KeyRound, Building2 } from "lucide-react";

interface Profile {
  lecturer_id: string; full_name: string; email: string; department: string; username: string;
}
interface TaughtClass {
  class_code: string; course_name: string; credits: number; room: string; semester: string; student_count: number;
}

function InfoRow({ icon: Icon, label, value }: { icon: any; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm font-medium text-slate-800">{value || "—"}</p>
      </div>
    </div>
  );
}

export default function LecturerProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [classes, setClasses] = useState<TaughtClass[]>([]);
  const [cohorts, setCohorts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/lecturer/profile");
        setProfile(res.data.profile);
        setClasses(res.data.classes || []);
        setCohorts(res.data.cohorts || []);
      } catch { toast("Không tải được thông tin cá nhân", "error"); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initials = (profile?.full_name || "?").split(" ").slice(-1)[0]?.slice(0, 2).toUpperCase();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Thông tin cá nhân</h1>
          <p className="text-sm text-slate-500">Hồ sơ giảng viên và lớp đang phụ trách.</p>
        </div>
        <Button variant="outline" onClick={() => setShowPw(true)}><KeyRound className="mr-1.5 h-4 w-4" /> Đổi mật khẩu</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-3xl font-bold text-white">
              {loading ? "" : initials}
            </div>
            {loading ? <Skeleton className="h-6 w-40" /> : (
              <div className="text-center">
                <p className="text-lg font-semibold text-slate-900">{profile?.full_name}</p>
                <p className="font-mono text-sm text-slate-500">{profile?.lecturer_id}</p>
                <Badge variant="secondary" className="mt-2">Giảng viên</Badge>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Hồ sơ</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  <InfoRow icon={IdCard} label="Mã giảng viên" value={profile?.lecturer_id} />
                  <InfoRow icon={User} label="Tên đăng nhập" value={profile?.username} />
                  <InfoRow icon={Mail} label="Email" value={profile?.email} />
                  <InfoRow icon={Building2} label="Khoa/Bộ môn" value={profile?.department} />
                </div>
                <div className="mt-2 flex items-start gap-3 py-2">
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Lớp sinh hoạt làm cố vấn</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {cohorts.length ? cohorts.map((c) => <Badge key={c} variant="outline">{c}</Badge>) : <span className="text-sm text-slate-400">—</span>}
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-4 w-4" /> Lớp học phần phụ trách ({classes.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4"><Skeleton className="h-16 w-full" /></div>
          ) : classes.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">Chưa phụ trách lớp học phần nào</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-y bg-slate-50">
                <tr>{["Mã lớp", "Môn học", "TC", "Sĩ số", "Phòng", "Học kỳ"].map((h) => (
                  <th key={h} className="px-4 py-2 text-left font-medium text-slate-600">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y">
                {classes.map((c) => (
                  <tr key={c.class_code} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-xs font-medium text-slate-700">{c.class_code}</td>
                    <td className="px-4 py-2 text-slate-800">{c.course_name}</td>
                    <td className="px-4 py-2 text-slate-600">{c.credits}</td>
                    <td className="px-4 py-2 text-slate-600">{c.student_count} SV</td>
                    <td className="px-4 py-2 text-slate-600">{c.room}</td>
                    <td className="px-4 py-2 text-slate-500">{c.semester}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <ChangePasswordModal open={showPw} onClose={() => setShowPw(false)} />
    </div>
  );
}
