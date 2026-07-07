"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import api from "@/lib/axios";
import { Plus, BookOpen, Pencil, Trash2 } from "lucide-react";

interface Course {
  course_code: string; course_name: string; credits: number; class_count: number;
}

const emptyForm = { course_code: "", course_name: "", credits: 3 };

export default function CoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/courses");
      setCourses(res.data.courses);
    } catch { toast("Không tải được danh sách môn học", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCourses(); }, []);

  const openCreate = () => { setEditingCode(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (c: Course) => {
    setEditingCode(c.course_code);
    setForm({ course_code: c.course_code, course_name: c.course_name, credits: c.credits });
    setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setEditingCode(null); setForm(emptyForm); };

  const submitCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingCode) {
        await api.patch(`/api/admin/courses/${editingCode}`, { course_name: form.course_name, credits: form.credits });
        toast("Cập nhật môn học thành công", "success");
      } else {
        await api.post("/api/admin/courses", form);
        toast("Tạo môn học thành công", "success");
      }
      closeForm();
      fetchCourses();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setSubmitting(false); }
  };

  const removeCourse = async (c: Course) => {
    if (!confirm(`Xóa môn học "${c.course_name}" (${c.course_code})?`)) return;
    try {
      await api.delete(`/api/admin/courses/${c.course_code}`);
      toast("Đã xóa môn học", "success");
      fetchCourses();
    } catch (e: any) { toast(e.response?.data?.message || "Xóa thất bại", "error"); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Môn học</h1>
          <p className="text-slate-500">Quản lý danh mục môn học</p>
        </div>
        <Button onClick={() => (showForm ? closeForm() : openCreate())}>
          <Plus className="mr-2 h-4 w-4" /> Thêm môn học
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={submitCourse} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-sm font-medium">Mã môn</label>
                <Input placeholder="IT001" value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} required disabled={!!editingCode} />
                {editingCode && <p className="text-xs text-slate-400">Mã môn không thể đổi</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Tên môn</label>
                <Input placeholder="Nhập môn lập trình" value={form.course_name} onChange={(e) => setForm({ ...form, course_name: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Số tín chỉ</label>
                <Input type="number" min={1} max={12} value={form.credits} onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })} required />
              </div>
              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={closeForm}>Hủy</Button>
                <Button type="submit" loading={submitting}>{editingCode ? "Lưu thay đổi" : "Tạo môn học"}</Button>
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
                {["Mã môn", "Tên môn học", "Tín chỉ", "Số lớp", ""].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : courses.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">
                  <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có môn học nào
                </td></tr>
              ) : courses.map((c) => (
                <tr key={c.course_code} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">{c.course_code}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{c.course_name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.credits}</td>
                  <td className="px-4 py-3 text-slate-600">{c.class_count}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(c)} title="Sửa">
                        <Pencil className="h-4 w-4 text-slate-500" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removeCourse(c)} title="Xóa">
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
        endpoint="/api/admin/courses/bulk"
        payloadKey="courses"
        templateName="mau-mon-hoc.xlsx"
        noun="môn học"
        fields={[
          { key: "course_code", label: "Mã môn" },
          { key: "course_name", label: "Tên môn học" },
          { key: "credits", label: "Số tín chỉ" },
        ]}
        sampleRow={{ course_code: "IT101", course_name: "Nhập môn lập trình", credits: 3 }}
        onDone={fetchCourses}
      />
    </div>
  );
}
