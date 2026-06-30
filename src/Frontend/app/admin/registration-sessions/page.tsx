"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { Plus, Play, Square, Camera } from "lucide-react";

interface RegSession {
  reg_session_id: number; title: string; start_date: string; end_date: string;
  is_active: boolean; computed_status: string;
}

const statusBadge: Record<string, { label: string; variant: any }> = {
  open: { label: "Đang mở", variant: "success" },
  closed: { label: "Đã đóng", variant: "secondary" },
  upcoming: { label: "Sắp mở", variant: "default" },
  expired: { label: "Hết hạn", variant: "destructive" },
};

const fmt = (s: string) => new Date(s).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

export default function RegistrationSessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<RegSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ title: "", start_date: "", end_date: "" });

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/registration-sessions");
      setSessions(res.data.sessions);
    } catch { toast("Không tải được danh sách đợt", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchSessions(); }, []);

  const createSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/api/admin/registration-sessions", form);
      toast("Tạo đợt đăng ký thành công", "success");
      setShowForm(false);
      setForm({ title: "", start_date: "", end_date: "" });
      fetchSessions();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setSubmitting(false); }
  };

  const toggle = async (id: number, isActive: boolean) => {
    try {
      const res = await api.patch(`/api/admin/registration-sessions/${id}/toggle`, { is_active: !isActive });
      toast(res.data.message, "success");
      fetchSessions();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Đợt đăng ký khuôn mặt</h1>
          <p className="text-slate-500">Mở/đóng các đợt cho sinh viên quét khuôn mặt</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-2 h-4 w-4" /> Tạo đợt
        </Button>
      </div>

      <p className="text-xs text-slate-400">Lưu ý: khi mở một đợt, các đợt đang mở khác sẽ tự động đóng (chỉ 1 đợt mở tại một thời điểm).</p>

      {showForm && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={createSession} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-3">
                <label className="text-sm font-medium">Tiêu đề đợt</label>
                <Input placeholder="Đợt đăng ký khuôn mặt học kỳ 2025-1" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Bắt đầu</label>
                <Input type="datetime-local" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Kết thúc</label>
                <Input type="datetime-local" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} required />
              </div>
              <div className="flex items-end justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Hủy</Button>
                <Button type="submit" loading={submitting}>Tạo đợt</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50">
              <tr>
                {["Tiêu đề", "Bắt đầu", "Kết thúc", "Trạng thái", "Thao tác"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : sessions.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">
                  <Camera className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có đợt đăng ký nào
                </td></tr>
              ) : sessions.map((s) => {
                const sb = statusBadge[s.computed_status] || statusBadge.closed;
                return (
                  <tr key={s.reg_session_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{s.title}</td>
                    <td className="px-4 py-3 text-slate-600">{fmt(s.start_date)}</td>
                    <td className="px-4 py-3 text-slate-600">{fmt(s.end_date)}</td>
                    <td className="px-4 py-3"><Badge variant={sb.variant}>{sb.label}</Badge></td>
                    <td className="px-4 py-3">
                      {s.is_active ? (
                        <Button size="sm" variant="warning" onClick={() => toggle(s.reg_session_id, s.is_active)}>
                          <Square className="mr-1 h-3 w-3" /> Đóng
                        </Button>
                      ) : (
                        <Button size="sm" variant="success" onClick={() => toggle(s.reg_session_id, s.is_active)}>
                          <Play className="mr-1 h-3 w-3" /> Mở
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
