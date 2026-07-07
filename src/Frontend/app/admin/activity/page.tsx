"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/axios";
import { Search, ScrollText } from "lucide-react";

interface Log {
  log_id: number; actor_id: string | null; actor_name: string | null; actor_role: string | null;
  action: string; entity_type: string | null; entity_id: string | null; detail: string | null; created_at: string;
}

const ACTION_LABEL: Record<string, string> = {
  create_account: "Tạo tài khoản", lock_account: "Khóa tài khoản", unlock_account: "Mở khóa tài khoản",
  create_course: "Tạo môn học", delete_course: "Xóa môn học",
  create_class: "Tạo lớp học phần", delete_class: "Xóa lớp học phần",
  create_cohort: "Tạo lớp sinh hoạt", delete_cohort: "Xóa lớp sinh hoạt",
  create_session: "Tạo buổi học", delete_session: "Xóa buổi học",
  open_session: "Mở phiên điểm danh", close_session: "Đóng phiên điểm danh",
  create_registration_session: "Tạo đợt đăng ký", toggle_registration_session: "Bật/tắt đợt đăng ký",
  approve_face: "Duyệt khuôn mặt", reject_face: "Từ chối khuôn mặt",
  login: "Đăng nhập", change_password: "Đổi mật khẩu",
  update_settings: "Cập nhật cấu hình",
};
const ROLE_LABEL: Record<string, string> = { admin: "Quản trị hệ thống", manager: "Quản trị viên", lecturer: "Giảng viên", student: "Sinh viên" };
// Nhóm màu badge theo tính chất hành động
const actionVariant = (a: string): any =>
  a.startsWith("delete") || a === "lock_account" || a === "reject_face" ? "destructive"
  : a.startsWith("create") || a === "approve_face" ? "success"
  : a === "login" ? "secondary" : "outline";

const selectCls = "h-10 rounded-md border border-slate-300 bg-white px-3 text-sm";

export default function ActivityLogPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { user, hydrated } = useAuthStore();
  const [logs, setLogs] = useState<Log[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");

  // Chỉ Super Admin
  useEffect(() => {
    if (hydrated && user && user.role !== "admin") router.replace("/admin");
  }, [hydrated, user, router]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/activity-logs", { params: { action: action || undefined, actor: actor || undefined, limit: 200 } });
      setLogs(res.data.logs);
      setTotal(res.data.total);
    } catch (e: any) { toast(e.response?.data?.message || "Không tải được nhật ký", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchLogs(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [action]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Nhật ký hoạt động</h1>
        <p className="text-sm text-slate-500">Lịch sử các thao tác quản trị trong hệ thống ({total} bản ghi).</p>
      </div>

      {/* Bộ lọc */}
      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Tìm theo người thực hiện..." value={actor}
            onChange={(e) => setActor(e.target.value)} onKeyDown={(e) => e.key === "Enter" && fetchLogs()} />
        </div>
        <select className={selectCls} value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">Tất cả hành động</option>
          {Object.entries(ACTION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50">
              <tr>
                {["Thời gian", "Người thực hiện", "Hành động", "Chi tiết"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-400">
                  <ScrollText className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có hoạt động nào
                </td></tr>
              ) : logs.map((l) => (
                <tr key={l.log_id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">{new Date(l.created_at).toLocaleString("vi-VN")}</td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-800">{l.actor_name || "—"}</div>
                    <div className="text-xs text-slate-400">{l.actor_role ? ROLE_LABEL[l.actor_role] || l.actor_role : ""}{l.actor_id ? ` · ${l.actor_id}` : ""}</div>
                  </td>
                  <td className="px-4 py-2.5"><Badge variant={actionVariant(l.action)}>{ACTION_LABEL[l.action] || l.action}</Badge></td>
                  <td className="px-4 py-2.5 text-slate-700">{l.detail || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
