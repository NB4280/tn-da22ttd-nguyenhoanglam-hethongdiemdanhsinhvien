"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import ChangePasswordModal from "@/components/layout/ChangePasswordModal";
import api from "@/lib/axios";
import { User, IdCard, ShieldCheck, KeyRound, CalendarDays } from "lucide-react";

interface Me {
  id: string; username: string; role: string; status: string; created_at: string;
}

const ROLE_LABEL: Record<string, string> = { admin: "Quản trị hệ thống", manager: "Quản trị viên" };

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

export default function AdminProfilePage() {
  const { toast } = useToast();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/api/auth/me");
        setMe(res.data.user);
      } catch { toast("Không tải được thông tin cá nhân", "error"); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roleLabel = me ? (ROLE_LABEL[me.role] || me.role) : "";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Thông tin cá nhân</h1>
          <p className="text-sm text-slate-500">Tài khoản quản trị và bảo mật.</p>
        </div>
        <Button variant="outline" onClick={() => setShowPw(true)}><KeyRound className="mr-1.5 h-4 w-4" /> Đổi mật khẩu</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-800 text-white">
              <ShieldCheck className="h-12 w-12" />
            </div>
            {loading ? <Skeleton className="h-6 w-40" /> : (
              <div className="text-center">
                <p className="text-lg font-semibold text-slate-900">{me?.username}</p>
                <Badge variant={me?.role === "admin" ? "default" : "warning"} className="mt-2">{roleLabel}</Badge>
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
              <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                <InfoRow icon={IdCard} label="Mã tài khoản" value={me?.id} />
                <InfoRow icon={User} label="Tên đăng nhập" value={me?.username} />
                <InfoRow icon={ShieldCheck} label="Vai trò" value={roleLabel} />
                <InfoRow icon={User} label="Trạng thái" value={me?.status === "active" ? "Hoạt động" : "Bị khóa"} />
                <InfoRow icon={CalendarDays} label="Ngày tạo" value={me?.created_at ? new Date(me.created_at).toLocaleDateString("vi-VN") : "—"} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ChangePasswordModal open={showPw} onClose={() => setShowPw(false)} />
    </div>
  );
}
