"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { X, KeyRound } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  forced?: boolean;          // buộc đổi (lần đăng nhập đầu): không cho đóng
  onSuccess?: () => void;    // gọi sau khi đổi thành công
}

export default function ChangePasswordModal({ open, onClose, forced = false, onSuccess }: Props) {
  const { toast } = useToast();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const reset = () => { setOldPassword(""); setNewPassword(""); setConfirm(""); };
  const close = () => { if (forced) return; reset(); onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast("Mật khẩu mới phải có ít nhất 6 ký tự", "warning");
      return;
    }
    if (newPassword !== confirm) {
      toast("Xác nhận mật khẩu không khớp", "warning");
      return;
    }
    if (forced && oldPassword === newPassword) {
      toast("Mật khẩu mới phải khác mật khẩu mặc định", "warning");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/api/auth/change-password", { oldPassword, newPassword });
      toast("Đổi mật khẩu thành công", "success");
      reset();
      onSuccess?.();
      if (!forced) onClose();
    } catch (e: any) {
      toast(e.response?.data?.message || "Đổi mật khẩu thất bại", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Overlay */}
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={close} />

      {/* Dialog */}
      <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-card-hover animate-fade-in">
        {!forced && (
          <button
            onClick={close}
            className="absolute right-4 top-4 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{forced ? "Đổi mật khẩu lần đầu" : "Đổi mật khẩu"}</h2>
            <p className="text-xs text-slate-500">{forced ? "Vì bảo mật, hãy đổi mật khẩu mặc định trước khi dùng hệ thống" : "Cập nhật mật khẩu tài khoản của bạn"}</p>
          </div>
        </div>

        {forced && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
            Tài khoản đang dùng mật khẩu mặc định do quản trị viên cấp. Bạn phải đổi mật khẩu để tiếp tục.
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Mật khẩu hiện tại</label>
            <Input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} autoComplete="current-password" required />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Mật khẩu mới</label>
            <Input type="password" placeholder="Tối thiểu 6 ký tự" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Xác nhận mật khẩu mới</label>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            {!forced && <Button type="button" variant="outline" onClick={close}>Hủy</Button>}
            <Button type="submit" loading={submitting} className={forced ? "w-full" : ""}>Đổi mật khẩu</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
