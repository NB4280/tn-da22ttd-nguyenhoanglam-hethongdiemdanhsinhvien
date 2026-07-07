"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import api from "@/lib/axios";
import { Plus, GraduationCap, Pencil, Trash2 } from "lucide-react";

interface Cohort {
  class_name: string;
  advisor_id: string | null;
  advisor_name: string | null;
  student_count: number;
}
interface Lecturer { lecturer_id: string; full_name: string; }

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

const emptyForm = { class_name: "", advisor_id: "" };

export default function CohortsPage() {
  const { toast } = useToast();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const fetchCohorts = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/cohorts");
      setCohorts(res.data.cohorts);
    } catch { toast("Không tải được danh sách lớp sinh hoạt", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchCohorts();
    api.get("/api/admin/lecturers").then((r) => setLecturers(r.data.lecturers)).catch(() => toast("Không tải được danh sách giảng viên", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => { setEditingName(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (c: Cohort) => {
    setEditingName(c.class_name);
    setForm({ class_name: c.class_name, advisor_id: c.advisor_id || "" });
    setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setEditingName(null); setForm(emptyForm); };

  const submitCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingName) {
        await api.patch(`/api/admin/cohorts/${encodeURIComponent(editingName)}`, { advisor_id: form.advisor_id });
        toast("Đã cập nhật cố vấn", "success");
      } else {
        await api.post("/api/admin/cohorts", form);
        toast("Tạo lớp sinh hoạt thành công", "success");
      }
      closeForm();
      fetchCohorts();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setSubmitting(false); }
  };

  const removeCohort = async (c: Cohort) => {
    if (!confirm(`Xóa lớp sinh hoạt "${c.class_name}"?`)) return;
    try {
      await api.delete(`/api/admin/cohorts/${encodeURIComponent(c.class_name)}`);
      toast("Đã xóa lớp sinh hoạt", "success");
      fetchCohorts();
    } catch (e: any) { toast(e.response?.data?.message || "Xóa thất bại", "error"); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lớp sinh hoạt</h1>
          <p className="text-slate-500">Quản lý lớp sinh hoạt & cố vấn học tập (cố vấn duyệt khuôn mặt SV trong lớp)</p>
        </div>
        <Button onClick={() => (showForm ? closeForm() : openCreate())} disabled={lecturers.length === 0}>
          <Plus className="mr-2 h-4 w-4" /> Thêm lớp
        </Button>
      </div>

      {lecturers.length === 0 && !loading && (
        <p className="text-sm text-amber-600">Cần có ít nhất 1 giảng viên trước khi tạo lớp sinh hoạt.</p>
      )}

      {showForm && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={submitCohort} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-sm font-medium">Mã lớp sinh hoạt</label>
                <Input placeholder="CNTT-K15" value={form.class_name} onChange={(e) => setForm({ ...form, class_name: e.target.value })} required disabled={!!editingName} />
                {editingName && <p className="text-xs text-slate-400">Mã lớp không thể đổi</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Cố vấn học tập</label>
                <select className={selectCls} value={form.advisor_id} onChange={(e) => setForm({ ...form, advisor_id: e.target.value })} required>
                  <option value="">-- Chọn cố vấn --</option>
                  {lecturers.map((l) => <option key={l.lecturer_id} value={l.lecturer_id}>{l.full_name} ({l.lecturer_id})</option>)}
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={closeForm}>Hủy</Button>
                <Button type="submit" loading={submitting}>{editingName ? "Lưu thay đổi" : "Tạo lớp"}</Button>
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
                {["Mã lớp", "Cố vấn học tập", "Sĩ số", ""].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : cohorts.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-400">
                  <GraduationCap className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có lớp sinh hoạt nào
                </td></tr>
              ) : cohorts.map((c) => (
                <tr key={c.class_name} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">{c.class_name}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {c.advisor_name ? `${c.advisor_name} (${c.advisor_id})` : <span className="text-amber-600">Chưa gán cố vấn</span>}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{c.student_count} SV</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(c)} title="Đổi cố vấn">
                        <Pencil className="h-4 w-4 text-slate-500" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removeCohort(c)} title="Xóa">
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Nhập hàng loạt từ Excel */}
      <BulkAccountImport
        endpoint="/api/admin/cohorts/bulk"
        payloadKey="cohorts"
        templateName="mau-lop-sinh-hoat.xlsx"
        noun="lớp sinh hoạt"
        fields={[
          { key: "class_name", label: "Mã lớp SH" },
          { key: "advisor_id", label: "Mã cố vấn (GV)" },
        ]}
        sampleRow={{ class_name: "CNTT-K22", advisor_id: lecturers[0]?.lecturer_id || "GV01" }}
        onDone={fetchCohorts}
      />
    </div>
  );
}
