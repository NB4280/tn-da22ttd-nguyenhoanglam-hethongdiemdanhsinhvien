"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { CheckCircle, XCircle } from "lucide-react";

interface Student {
  student_id: string; full_name: string; class_name: string;
  registration_status: string; updated_at: string; username: string;
}

const statusMap: Record<string, { label: string; variant: any }> = {
  not_registered: { label: "Chưa đăng ký", variant: "secondary" },
  pending:        { label: "Chờ duyệt",    variant: "warning" },
  approved:       { label: "Đã duyệt",     variant: "success" },
  rejected:       { label: "Từ chối",      variant: "destructive" },
};

export default function LecturerStudentsPage() {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [filter, setFilter] = useState("pending");
  const [loading, setLoading] = useState(true);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/lecturer/students?registration_status=${filter}`);
      setStudents(res.data.students);
    } catch { toast("Không tải được danh sách", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchStudents(); }, [filter]);

  const approve = async (id: string) => {
    try {
      await api.patch(`/api/lecturer/students/${id}/approve`);
      toast("Đã duyệt khuôn mặt thành công", "success");
      fetchStudents();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
  };

  const reject = async (id: string) => {
    try {
      await api.patch(`/api/lecturer/students/${id}/reject`);
      toast("Đã từ chối", "warning");
      fetchStudents();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý sinh viên</h1>

      {/* Filter tabs */}
      <div className="flex gap-2 border-b border-gray-200 pb-2">
        {Object.entries(statusMap).map(([key, { label }]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === key ? "bg-blue-100 text-blue-700" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                {["Mã SV", "Họ tên", "Lớp", "Trạng thái", "Cập nhật", "Thao tác"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Đang tải...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Không có sinh viên</td></tr>
              ) : students.map((s) => {
                const st = statusMap[s.registration_status] || { label: s.registration_status, variant: "secondary" };
                return (
                  <tr key={s.student_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs">{s.student_id}</td>
                    <td className="px-4 py-3 font-medium">{s.full_name}</td>
                    <td className="px-4 py-3 text-gray-500">{s.class_name}</td>
                    <td className="px-4 py-3"><Badge variant={st.variant}>{st.label}</Badge></td>
                    <td className="px-4 py-3 text-gray-500">{new Date(s.updated_at).toLocaleDateString("vi-VN")}</td>
                    <td className="px-4 py-3">
                      {s.registration_status === "pending" && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="success" onClick={() => approve(s.student_id)}>
                            <CheckCircle className="mr-1 h-3 w-3" /> Duyệt
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => reject(s.student_id)}>
                            <XCircle className="mr-1 h-3 w-3" /> Từ chối
                          </Button>
                        </div>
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
