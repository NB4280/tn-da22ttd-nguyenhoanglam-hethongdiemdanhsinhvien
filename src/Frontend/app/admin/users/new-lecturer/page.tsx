"use client";
import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import api from "@/lib/axios";
import { ArrowLeft, UserPlus } from "lucide-react";

const empty = { id: "", username: "", password: "", full_name: "", email: "", department: "" };

export default function NewLecturerPage() {
  const { toast } = useToast();
  const [form, setForm] = useState(empty);
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/api/admin/lecturers", form);
      toast(`Đã tạo giảng viên ${form.full_name}`, "success");
      setForm(empty);
    } catch (e: any) {
      toast(e.response?.data?.message || "Tạo giảng viên thất bại", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Quay lại danh sách tài khoản
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Thêm giảng viên</h1>
        <p className="text-slate-500">Tạo một tài khoản, hoặc nhập hàng loạt từ file Excel</p>
      </div>

      {/* Tạo một GV */}
      <Card>
        <CardContent className="pt-5">
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">Mã GV <span className="text-red-500">*</span></label>
              <Input placeholder="GV002" value={form.id} onChange={set("id")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tên đăng nhập <span className="text-red-500">*</span></label>
              <Input placeholder="gv2" value={form.username} onChange={set("username")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Mật khẩu <span className="text-red-500">*</span></label>
              <Input type="password" placeholder="Tối thiểu 6 ký tự" value={form.password} onChange={set("password")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Họ tên <span className="text-red-500">*</span></label>
              <Input placeholder="Lê Văn C" value={form.full_name} onChange={set("full_name")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Email <span className="text-red-500">*</span></label>
              <Input type="email" placeholder="c@edu.vn" value={form.email} onChange={set("email")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Khoa/Bộ môn <span className="text-red-500">*</span></label>
              <Input placeholder="Công nghệ thông tin" value={form.department} onChange={set("department")} required />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" loading={submitting}>
                <UserPlus className="mr-2 h-4 w-4" /> Tạo giảng viên
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Nhập hàng loạt */}
      <BulkAccountImport
        endpoint="/api/admin/lecturers/bulk"
        payloadKey="lecturers"
        templateName="mau-giang-vien.xlsx"
        fields={[
          { key: "id", label: "Mã GV" },
          { key: "username", label: "Tên đăng nhập" },
          { key: "password", label: "Mật khẩu" },
          { key: "full_name", label: "Họ tên" },
          { key: "email", label: "Email" },
          { key: "department", label: "Khoa/Bộ môn" },
        ]}
        sampleRow={{
          id: "GV010", username: "gv010", password: "matkhau123",
          full_name: "Nguyễn Văn X", email: "x@edu.vn", department: "Công nghệ thông tin",
        }}
      />
    </div>
  );
}
