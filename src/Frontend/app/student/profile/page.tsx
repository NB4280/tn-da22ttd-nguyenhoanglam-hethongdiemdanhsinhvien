"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { User, Mail, BookOpen, GraduationCap, IdCard, ImageOff } from "lucide-react";

interface Profile {
  student_id: string; full_name: string; username: string; class_name: string;
  avatar_url: string | null; registration_status: string; rejection_reason: string | null;
  advisor_name: string | null; advisor_email: string | null; advisor_department: string | null;
}
interface EnrolledClass {
  class_code: string; course_name: string; credits: number; room: string; semester: string; lecturer_name: string;
}

const REG_STATUS: Record<string, { label: string; variant: any }> = {
  not_registered: { label: "Chưa đăng ký khuôn mặt", variant: "secondary" },
  pending:        { label: "Chờ giảng viên duyệt", variant: "warning" },
  approved:       { label: "Đã duyệt khuôn mặt", variant: "success" },
  rejected:       { label: "Bị từ chối", variant: "destructive" },
};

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

export default function StudentProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [classes, setClasses] = useState<EnrolledClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/student/profile");
        setProfile(res.data.profile);
        setClasses(res.data.classes || []);
      } catch { toast("Không tải được thông tin cá nhân", "error"); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const st = profile ? REG_STATUS[profile.registration_status] : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Thông tin cá nhân</h1>
        <p className="text-sm text-slate-500">Hồ sơ sinh viên và ảnh đại diện dùng để đối chiếu khi điểm danh.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Avatar + tên */}
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            {loading ? (
              <Skeleton className="h-40 w-40 rounded-full" />
            ) : profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="Ảnh đại diện" className="h-40 w-40 rounded-full border border-slate-200 object-cover" />
            ) : (
              <div className="flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-full border border-dashed border-slate-300 text-slate-400">
                <ImageOff className="h-9 w-9" />
                <span className="text-xs">Chưa có ảnh</span>
              </div>
            )}
            {loading ? (
              <Skeleton className="h-6 w-40" />
            ) : (
              <div className="text-center">
                <p className="text-lg font-semibold text-slate-900">{profile?.full_name}</p>
                <p className="font-mono text-sm text-slate-500">{profile?.student_id}</p>
                {st && <Badge variant={st.variant} className="mt-2">{st.label}</Badge>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chi tiết hồ sơ */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Hồ sơ</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : (
              <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                <InfoRow icon={IdCard} label="Mã sinh viên" value={profile?.student_id} />
                <InfoRow icon={User} label="Tên đăng nhập" value={profile?.username} />
                <InfoRow icon={GraduationCap} label="Lớp sinh hoạt" value={profile?.class_name} />
                <InfoRow icon={User} label="Cố vấn học tập" value={profile?.advisor_name} />
                <InfoRow icon={Mail} label="Email cố vấn" value={profile?.advisor_email} />
                <InfoRow icon={BookOpen} label="Khoa/Bộ môn" value={profile?.advisor_department} />
              </div>
            )}
            {!loading && profile?.registration_status === "rejected" && profile?.rejection_reason && (
              <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <span className="font-medium">Lý do bị từ chối: </span>{profile.rejection_reason}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Lớp học phần đã ghi danh */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4" /> Lớp học phần ({classes.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4"><Skeleton className="h-16 w-full" /></div>
          ) : classes.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">Chưa ghi danh lớp học phần nào</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-y bg-slate-50">
                <tr>
                  {["Mã lớp", "Môn học", "TC", "Giảng viên", "Phòng", "Học kỳ"].map((h) => (
                    <th key={h} className="px-4 py-2 text-left font-medium text-slate-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {classes.map((c) => (
                  <tr key={c.class_code} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-xs font-medium text-slate-700">{c.class_code}</td>
                    <td className="px-4 py-2 text-slate-800">{c.course_name}</td>
                    <td className="px-4 py-2 text-slate-600">{c.credits}</td>
                    <td className="px-4 py-2 text-slate-600">{c.lecturer_name}</td>
                    <td className="px-4 py-2 text-slate-600">{c.room}</td>
                    <td className="px-4 py-2 text-slate-500">{c.semester}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
