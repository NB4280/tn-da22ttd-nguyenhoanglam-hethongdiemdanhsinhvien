"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { Plus, ClipboardList, Pencil, Trash2 } from "lucide-react";
import BulkAccountImport from "@/components/admin/BulkAccountImport";

const CLASS_FIELDS = [
  { key: "class_code", label: "Mã lớp" },
  { key: "course_code", label: "Mã môn" },
  { key: "lecturer_id", label: "Mã GV" },
  { key: "room", label: "Phòng" },
  { key: "semester", label: "Học kỳ" },
];
const CLASS_SAMPLE = { class_code: "IT001.02", course_code: "IT001", lecturer_id: "GV001", room: "A102", semester: "2025-1" };

interface ClassRow {
  class_code: string; course_code: string; course_name: string;
  lecturer_id: string; lecturer_name: string; room: string; semester: string; enrolled_count: number;
}
interface Course { course_code: string; course_name: string; }
interface Lecturer { lecturer_id: string; full_name: string; }

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

const emptyForm = { class_code: "", course_code: "", lecturer_id: "", room: "", semester: "" };

export default function ClassesPage() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const fetchClasses = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/classes");
      setClasses(res.data.classes);
    } catch { toast("Không tải được danh sách lớp", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchClasses();
    api.get("/api/admin/courses").then((r) => setCourses(r.data.courses)).catch(() => toast("Không tải được danh mục môn học", "error"));
    api.get("/api/admin/lecturers").then((r) => setLecturers(r.data.lecturers)).catch(() => toast("Không tải được danh sách giảng viên", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => { setEditingCode(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (c: ClassRow) => {
    setEditingCode(c.class_code);
    setForm({ class_code: c.class_code, course_code: c.course_code, lecturer_id: c.lecturer_id, room: c.room, semester: c.semester });
    setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setEditingCode(null); setForm(emptyForm); };

  const submitClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingCode) {
        const { course_code, lecturer_id, room, semester } = form;
        await api.patch(`/api/admin/classes/${editingCode}`, { course_code, lecturer_id, room, semester });
        toast("Cập nhật lớp học phần thành công", "success");
      } else {
        await api.post("/api/admin/classes", form);
        toast("Tạo lớp học phần thành công", "success");
      }
      closeForm();
      fetchClasses();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setSubmitting(false); }
  };

  const removeClass = async (c: ClassRow) => {
    if (!confirm(`Xóa lớp học phần "${c.class_code}"?`)) return;
    try {
      await api.delete(`/api/admin/classes/${c.class_code}`);
      toast("Đã xóa lớp học phần", "success");
      fetchClasses();
    } catch (e: any) { toast(e.response?.data?.message || "Xóa thất bại", "error"); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lớp học phần</h1>
          <p className="text-slate-500">Quản lý lớp học phần & phân công giảng viên</p>
        </div>
        <Button onClick={() => (showForm ? closeForm() : openCreate())} disabled={courses.length === 0 || lecturers.length === 0}>
          <Plus className="mr-2 h-4 w-4" /> Thêm lớp
        </Button>
      </div>

      {(courses.length === 0 || lecturers.length === 0) && !loading && (
        <p className="text-sm text-amber-600">Cần có ít nhất 1 môn học và 1 giảng viên trước khi tạo lớp.</p>
      )}

      {showForm && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={submitClass} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-sm font-medium">Mã lớp học phần</label>
                <Input placeholder="IT001.01" value={form.class_code} onChange={(e) => setForm({ ...form, class_code: e.target.value })} required disabled={!!editingCode} />
                {editingCode && <p className="text-xs text-slate-400">Mã lớp không thể đổi</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Môn học</label>
                <select className={selectCls} value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} required>
                  <option value="">-- Chọn môn --</option>
                  {courses.map((c) => <option key={c.course_code} value={c.course_code}>{c.course_code} — {c.course_name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Giảng viên</label>
                <select className={selectCls} value={form.lecturer_id} onChange={(e) => setForm({ ...form, lecturer_id: e.target.value })} required>
                  <option value="">-- Chọn giảng viên --</option>
                  {lecturers.map((l) => <option key={l.lecturer_id} value={l.lecturer_id}>{l.full_name} ({l.lecturer_id})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Phòng</label>
                  <Input placeholder="A101" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Học kỳ</label>
                  <Input placeholder="2025-1" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} required />
                </div>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={closeForm}>Hủy</Button>
                <Button type="submit" loading={submitting}>{editingCode ? "Lưu thay đổi" : "Tạo lớp"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {!editingCode && (
        <BulkAccountImport
          fields={CLASS_FIELDS}
          endpoint="/api/admin/classes/bulk"
          payloadKey="classes"
          sampleRow={CLASS_SAMPLE}
          templateName="mau-lop-hoc-phan.xlsx"
          noun="lớp học phần"
          onDone={fetchClasses}
        />
      )}

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50">
              <tr>
                {["Mã lớp", "Môn học", "Giảng viên", "Phòng", "Học kỳ", "Sĩ số", ""].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : classes.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">
                  <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có lớp học phần nào
                </td></tr>
              ) : classes.map((c) => (
                <tr key={c.class_code} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">{c.class_code}</td>
                  <td className="px-4 py-3 text-slate-800">{c.course_name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.lecturer_name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.room}</td>
                  <td className="px-4 py-3 text-slate-600">{c.semester}</td>
                  <td className="px-4 py-3 font-medium text-slate-700">{c.enrolled_count} SV</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(c)} title="Sửa">
                        <Pencil className="h-4 w-4 text-slate-500" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removeClass(c)} title="Xóa">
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
    </div>
  );
}
