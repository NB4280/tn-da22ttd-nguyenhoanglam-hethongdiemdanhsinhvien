"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import api from "@/lib/axios";
import { UserPlus, Trash2, Users } from "lucide-react";

interface ClassRow { class_code: string; course_name: string; enrolled_count: number; }
interface Student { student_id: string; full_name: string; class_name: string; registration_status: string; }
interface Enrolled {
  enrollment_id: number; student_id: string; full_name: string; class_name: string; registration_status: string;
}

const regBadge: Record<string, { label: string; variant: any }> = {
  not_registered: { label: "Chưa đăng ký", variant: "secondary" },
  pending: { label: "Chờ duyệt", variant: "warning" },
  approved: { label: "Đã duyệt", variant: "success" },
  rejected: { label: "Bị từ chối", variant: "destructive" },
};

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

export default function EnrollmentsPage() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [selected, setSelected] = useState("");
  const [enrolled, setEnrolled] = useState<Enrolled[]>([]);
  const [loadingEnrolled, setLoadingEnrolled] = useState(false);
  const [addId, setAddId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/api/admin/classes").then((r) => setClasses(r.data.classes)).catch(() => toast("Không tải được danh sách lớp", "error"));
    api.get("/api/admin/students").then((r) => setAllStudents(r.data.students)).catch(() => toast("Không tải được danh sách sinh viên", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadEnrolled = async (code: string) => {
    if (!code) { setEnrolled([]); return; }
    setLoadingEnrolled(true);
    try {
      const res = await api.get(`/api/admin/classes/${code}/students`);
      setEnrolled(res.data.students);
    } catch { toast("Không tải được sinh viên của lớp", "error"); }
    finally { setLoadingEnrolled(false); }
  };

  const onSelectClass = (code: string) => { setSelected(code); setAddId(""); loadEnrolled(code); };

  const available = allStudents.filter((s) => !enrolled.some((e) => e.student_id === s.student_id));

  const addStudent = async () => {
    if (!addId) return;
    setBusy(true);
    try {
      await api.post("/api/admin/enrollments", { class_code: selected, student_id: addId });
      toast("Đã ghi danh sinh viên", "success");
      setAddId("");
      loadEnrolled(selected);
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setBusy(false); }
  };

  const removeEnrollment = async (id: number, name: string) => {
    if (!confirm(`Hủy ghi danh "${name}" khỏi lớp ${selected}?`)) return;
    try {
      await api.delete(`/api/admin/enrollments/${id}`);
      toast("Đã hủy ghi danh", "success");
      loadEnrolled(selected);
    } catch { toast("Hủy ghi danh thất bại", "error"); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ghi danh</h1>
        <p className="text-slate-500">Thêm / gỡ sinh viên khỏi lớp học phần</p>
      </div>

      {/* Chọn lớp */}
      <Card>
        <CardContent className="pt-4">
          <label className="text-sm font-medium">Chọn lớp học phần</label>
          <select className={`${selectCls} mt-1 max-w-md`} value={selected} onChange={(e) => onSelectClass(e.target.value)}>
            <option value="">-- Chọn lớp --</option>
            {classes.map((c) => (
              <option key={c.class_code} value={c.class_code}>
                {c.class_code} — {c.course_name} ({c.enrolled_count} SV)
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {selected && (
        <>
          {/* Thêm sinh viên */}
          <Card>
            <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1">
                <label className="text-sm font-medium">Thêm sinh viên vào lớp</label>
                <select className={selectCls} value={addId} onChange={(e) => setAddId(e.target.value)}>
                  <option value="">{available.length ? "-- Chọn sinh viên --" : "(Tất cả SV đã ghi danh)"}</option>
                  {available.map((s) => (
                    <option key={s.student_id} value={s.student_id}>{s.full_name} ({s.student_id})</option>
                  ))}
                </select>
              </div>
              <Button onClick={addStudent} loading={busy} disabled={!addId}>
                <UserPlus className="mr-2 h-4 w-4" /> Ghi danh
              </Button>
            </CardContent>
          </Card>

          {/* Import danh sách SV vào lớp bằng Excel (theo mã SV) */}
          <BulkAccountImport
            fields={[{ key: "student_id", label: "Mã SV" }]}
            endpoint="/api/admin/enrollments/import"
            payloadKey="students"
            extraPayload={{ class_code: selected }}
            sampleRow={{ student_id: "SV001" }}
            templateName={`mau-ghi-danh-${selected}.xlsx`}
            noun="lượt ghi danh"
            onDone={() => loadEnrolled(selected)}
          />

          {/* Danh sách đã ghi danh */}
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead className="border-b bg-slate-50">
                  <tr>
                    {["Mã SV", "Họ tên", "Lớp SH", "Đăng ký KM", ""].map((h, i) => (
                      <th key={i} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingEnrolled ? (
                    <tr><td colSpan={5} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
                  ) : enrolled.length === 0 ? (
                    <tr><td colSpan={5} className="py-10 text-center text-slate-400">
                      <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />Lớp chưa có sinh viên
                    </td></tr>
                  ) : enrolled.map((s) => {
                    const rb = regBadge[s.registration_status] || regBadge.not_registered;
                    return (
                      <tr key={s.enrollment_id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">{s.student_id}</td>
                        <td className="px-4 py-3 text-slate-800">{s.full_name}</td>
                        <td className="px-4 py-3 text-slate-600">{s.class_name}</td>
                        <td className="px-4 py-3"><Badge variant={rb.variant}>{rb.label}</Badge></td>
                        <td className="px-4 py-3 text-right">
                          <Button size="sm" variant="ghost" onClick={() => removeEnrollment(s.enrollment_id, s.full_name)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
