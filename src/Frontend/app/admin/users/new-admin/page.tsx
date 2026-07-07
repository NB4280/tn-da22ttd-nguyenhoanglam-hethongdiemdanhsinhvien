"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/axios";
import { ArrowLeft, ShieldCheck } from "lucide-react";

const empty = { id: "", username: "", password: "", role: "manager" as "admin" | "manager" };

export default function NewAdminAccountPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { user: me, hydrated } = useAuthStore();
  const [form, setForm] = useState(empty);
  const [submitting, setSubmitting] = useState(false);

  // Chỉ Super Admin được vào trang này — người khác đá về danh sách.
  useEffect(() => {
    if (hydrated && me && me.role !== "admin") router.replace("/admin/users");
  }, [hydrated, me, router]);

  const set = (k: "id" | "username" | "password") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/api/admin/admin-accounts", form);
      const label = form.role === "admin" ? "Quản trị hệ thống" : "Quản trị viên";
      toast(`Đã tạo tài khoản ${label}: ${form.username}`, "success");
      setForm(empty);
    } catch (e: any) {
      toast(e.response?.data?.message || "Tạo tài khoản thất bại", "error");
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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Thêm tài khoản quản trị</h1>
        <p className="text-slate-500">
          Tạo <b>Quản trị viên</b> (quản lý GV/SV/lớp) hoặc <b>Quản trị hệ thống</b> (toàn quyền).
          Chỉ Quản trị hệ thống mới thực hiện được thao tác này.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Chọn cấp quyền */}
            <div className="space-y-1 sm:col-span-2">
              <label className="text-sm font-medium">Cấp quyền <span className="text-red-500">*</span></label>
              <div className="flex flex-col gap-2 sm:flex-row">
                {[
                  { v: "manager", t: "Quản trị viên", d: "Quản lý GV, SV, lớp, ghi danh... Không tạo/khóa được tài khoản quản trị." },
                  { v: "admin", t: "Quản trị hệ thống", d: "Toàn quyền, kể cả tạo tài khoản quản trị khác." },
                ].map((o) => (
                  <button
                    type="button"
                    key={o.v}
                    onClick={() => setForm({ ...form, role: o.v as "admin" | "manager" })}
                    className={`flex-1 rounded-lg border p-3 text-left transition-colors ${
                      form.role === o.v ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">{o.t}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{o.d}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium">Mã tài khoản <span className="text-red-500">*</span></label>
              <Input placeholder={form.role === "admin" ? "ADMIN02" : "MANAGER01"} value={form.id} onChange={set("id")} required />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tên đăng nhập <span className="text-red-500">*</span></label>
              <Input placeholder="quantri1" value={form.username} onChange={set("username")} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-sm font-medium">Mật khẩu <span className="text-red-500">*</span></label>
              <Input type="password" placeholder="Tối thiểu 6 ký tự" value={form.password} onChange={set("password")} required />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" loading={submitting}>
                <ShieldCheck className="mr-2 h-4 w-4" /> Tạo tài khoản
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
