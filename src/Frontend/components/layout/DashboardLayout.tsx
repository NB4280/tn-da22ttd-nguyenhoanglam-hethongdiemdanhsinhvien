"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore, roleHome, type Role } from "@/store/authStore";
import Sidebar from "./Sidebar";
import ChangePasswordModal from "./ChangePasswordModal";

interface Props {
  children: React.ReactNode;
  requiredRole?: Role | Role[]; // 1 role hoặc danh sách role được phép
}

export default function DashboardLayout({ children, requiredRole }: Props) {
  const router = useRouter();
  const { user, hydrated, init, clearMustChangePassword } = useAuthStore();

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    // Chờ đọc xong localStorage rồi mới quyết định — tránh đá ra /login khi
    // tải lại trang (lúc đầu user còn null trước khi hydrate xong).
    if (!hydrated) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    const allowed = requiredRole
      ? Array.isArray(requiredRole) ? requiredRole : [requiredRole]
      : null;
    if (allowed && !allowed.includes(user.role)) {
      router.replace(roleHome(user.role));
    }
  }, [hydrated, user, requiredRole, router]);

  // Chưa hydrate xong hoặc chưa có user → chưa render nội dung (tránh nháy trang)
  if (!hydrated || !user) return null;

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl animate-fade-in p-6 lg:p-8">{children}</div>
      </main>

      {/* Buộc đổi mật khẩu lần đăng nhập đầu — chặn toàn bộ cho tới khi đổi xong */}
      <ChangePasswordModal
        open={!!user.must_change_password}
        forced
        onClose={() => {}}
        onSuccess={clearMustChangePassword}
      />
    </div>
  );
}
