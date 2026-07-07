"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore, roleHome } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { ScanFace } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [expired, setExpired] = useState(false);

  // Hết phiên (redirect kèm ?expired=1) → báo rõ thay vì "tự nhiên bị đá ra"
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("expired") === "1") {
      setExpired(true);
      toast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", "warning");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast("Vui lòng nhập đầy đủ thông tin", "warning");
      return;
    }
    setLoading(true);
    try {
      const res = await api.post("/api/auth/login", { username, password });
      setAuth(res.data.user, res.data.token);
      toast("Đăng nhập thành công!", "success");
      router.replace(roleHome(res.data.user.role));
    } catch (err: any) {
      toast(err.response?.data?.message || "Đăng nhập thất bại", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 p-4">
      {/* Khối nền trang trí mờ */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-300/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-300/30 blur-3xl" />

      <Card className="relative w-full max-w-sm rounded-2xl shadow-card-hover animate-fade-in">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md">
            <ScanFace className="h-7 w-7 text-white" />
          </div>
          <CardTitle className="text-xl">Face Attendance</CardTitle>
          <CardDescription>Hệ thống điểm danh bằng khuôn mặt</CardDescription>
        </CardHeader>
        <CardContent>
          {expired && (
            <div className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Tên đăng nhập</label>
              <Input
                placeholder="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Mật khẩu</label>
              <Input
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <Button type="submit" className="w-full" loading={loading}>
              Đăng nhập
            </Button>
          </form>
          <p className="mt-5 text-center text-xs text-slate-400">
            Tài khoản do quản trị viên cấp · Liên hệ admin nếu cần hỗ trợ
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
