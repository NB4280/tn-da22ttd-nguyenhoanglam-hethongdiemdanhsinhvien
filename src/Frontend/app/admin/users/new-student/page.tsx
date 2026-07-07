"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import api from "@/lib/axios";
import { fileToResizedDataUrl } from "@/lib/image";
import { ArrowLeft, UserPlus, ImagePlus, X } from "lucide-react";

interface Cohort { class_name: string; advisor_id: string | null; advisor_name: string | null; }
const empty = { id: "", username: "", password: "", full_name: "", class_name: "" };

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

export default function NewStudentPage() {
  const { toast } = useToast();
  const [form, setForm] = useState(empty);
  const [avatar, setAvatar] = useState<string>("");   // data URI ảnh hồ sơ (tùy chọn)
  const [submitting, setSubmitting] = useState(false);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  useEffect(() => {
    api.get("/api/admin/cohorts").then((r) => setCohorts(r.data.cohorts)).catch(() => toast("Không tải được danh sách lớp sinh hoạt", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k: keyof typeof empty) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value });

  const selectedCohort = cohorts.find((c) => c.class_name === form.class_name);

  const pickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";           // cho phép chọn lại cùng 1 file
    if (!file) return;
    try {
      setAvatar(await fileToResizedDataUrl(file));
    } catch (err: any) {
      toast(err.message || "Không xử lý được ảnh", "error");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/api/admin/students", { ...form, avatar_url: avatar || undefined });
      toast(`Đã tạo sinh viên ${form.full_name}`, "success");
      setForm(empty);
      setAvatar("");
    } catch (e: any) {
      toast(e.response?.data?.message || "Tạo sinh viên thất bại", "error");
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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Thêm sinh viên</h1>
        <p className="text-slate-500">Tạo một tài khoản, hoặc nhập hàng loạt từ file Excel</p>
      </div>

      {/* Tạo một SV */}
      <Card>
        <CardContent className="pt-5">
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">Mã SV <span className="text-red-500">*</span></label>
              <Input placeholder="SV002" value={form.id} onChange={set("id")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tên đăng nhập <span className="text-red-500">*</span></label>
              <Input placeholder="sv2" value={form.username} onChange={set("username")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Mật khẩu <span className="text-red-500">*</span></label>
              <Input type="password" placeholder="Tối thiểu 6 ký tự" value={form.password} onChange={set("password")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Họ tên <span className="text-red-500">*</span></label>
              <Input placeholder="Phạm Thị D" value={form.full_name} onChange={set("full_name")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Lớp sinh hoạt <span className="text-red-500">*</span></label>
              <select className={selectCls} value={form.class_name} onChange={set("class_name")} required>
                <option value="">-- Chọn lớp sinh hoạt --</option>
                {cohorts.map((c) => (
                  <option key={c.class_name} value={c.class_name}>{c.class_name}</option>
                ))}
              </select>
              {cohorts.length === 0 && (
                <p className="text-xs text-amber-600">
                  Chưa có lớp sinh hoạt nào. <Link href="/admin/cohorts" className="underline">Tạo lớp sinh hoạt trước</Link>.
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Cố vấn học tập</label>
              <Input
                value={selectedCohort ? `${selectedCohort.advisor_name || "(chưa gán)"}${selectedCohort.advisor_id ? ` (${selectedCohort.advisor_id})` : ""}` : ""}
                placeholder="Tự suy ra từ lớp sinh hoạt"
                disabled
                readOnly
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-sm font-medium">Ảnh hồ sơ <span className="text-slate-400">(tùy chọn)</span></label>
              <p className="text-xs text-slate-500">Dùng để giảng viên đối chiếu khi duyệt khuôn mặt. Ảnh sẽ được thu nhỏ tự động.</p>
              <div className="flex items-center gap-3 pt-1">
                {avatar ? (
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatar} alt="Ảnh hồ sơ" className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
                    <button
                      type="button"
                      onClick={() => setAvatar("")}
                      className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white shadow hover:bg-red-700"
                      title="Xóa ảnh"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-300">
                    <ImagePlus className="h-8 w-8" />
                  </div>
                )}
                <label className="cursor-pointer">
                  <span className="inline-flex h-8 items-center rounded-md bg-slate-100 px-3 text-xs font-medium text-slate-800 hover:bg-slate-200">
                    {avatar ? "Đổi ảnh" : "Chọn ảnh"}
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={pickAvatar} />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" loading={submitting}>
                <UserPlus className="mr-2 h-4 w-4" /> Tạo sinh viên
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Nhập hàng loạt */}
      <BulkAccountImport
        endpoint="/api/admin/students/bulk"
        payloadKey="students"
        templateName="mau-sinh-vien.xlsx"
        fields={[
          { key: "id", label: "Mã SV" },
          { key: "username", label: "Tên đăng nhập" },
          { key: "password", label: "Mật khẩu" },
          { key: "full_name", label: "Họ tên" },
          { key: "class_name", label: "Lớp SH (phải tồn tại)" },
        ]}
        sampleRow={{
          id: "SV100", username: "sv100", password: "matkhau123",
          full_name: "Trần Văn Y", class_name: "CNTT-K15",
        }}
      />
    </div>
  );
}
