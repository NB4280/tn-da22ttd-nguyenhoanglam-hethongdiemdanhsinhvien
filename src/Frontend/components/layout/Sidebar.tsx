"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/lib/utils";
import ChangePasswordModal from "./ChangePasswordModal";
import {
  Users, BookOpen, ClipboardList, Camera, CheckSquare,
  LayoutDashboard, LogOut, UserCheck, BarChart3, ScanFace, KeyRound, GraduationCap, CalendarClock, Ban, IdCard, ScrollText,
} from "lucide-react";

const adminNav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/profile", label: "Thông tin cá nhân", icon: IdCard },
  { href: "/admin/users", label: "Tài khoản", icon: Users },
  { href: "/admin/cohorts", label: "Lớp sinh hoạt", icon: GraduationCap },
  { href: "/admin/courses", label: "Môn học", icon: BookOpen },
  { href: "/admin/classes", label: "Lớp học phần", icon: ClipboardList },
  { href: "/admin/enrollments", label: "Ghi danh", icon: UserCheck },
  { href: "/admin/sessions", label: "Lịch buổi học", icon: CalendarClock },
  { href: "/admin/exam-ban", label: "Cấm thi", icon: Ban },
  { href: "/admin/registration-sessions", label: "Đợt đăng ký", icon: Camera },
  { href: "/admin/activity", label: "Nhật ký hoạt động", icon: ScrollText, superAdminOnly: true },
];

const lecturerNav = [
  { href: "/lecturer", label: "Dashboard", icon: LayoutDashboard },
  { href: "/lecturer/profile", label: "Thông tin cá nhân", icon: IdCard },
  { href: "/lecturer/classes", label: "Quản lý lớp", icon: ClipboardList },
  { href: "/lecturer/cohorts", label: "Lớp sinh hoạt", icon: GraduationCap },
  { href: "/lecturer/students", label: "Sinh viên", icon: Users },
  { href: "/lecturer/sessions", label: "Buổi điểm danh", icon: CheckSquare },
  { href: "/lecturer/reports", label: "Báo cáo", icon: BarChart3 },
  { href: "/lecturer/exam-ban", label: "Cấm thi", icon: Ban },
];

const studentNav = [
  { href: "/student", label: "Dashboard", icon: LayoutDashboard },
  { href: "/student/profile", label: "Thông tin cá nhân", icon: IdCard },
  { href: "/student/schedule", label: "Thời khóa biểu", icon: CalendarClock },
  { href: "/student/registration", label: "Đăng ký khuôn mặt", icon: Camera },
  { href: "/student/attendance", label: "Lịch sử điểm danh", icon: ClipboardList },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [showChangePw, setShowChangePw] = useState(false);

  const navItems = (
    user?.role === "admin" || user?.role === "manager" ? adminNav :
    user?.role === "lecturer" ? lecturerNav :
    studentNav
  ).filter((item: any) => !item.superAdminOnly || user?.role === "admin");

  const roleLabel =
    user?.role === "admin" ? "Quản trị hệ thống" :
    user?.role === "manager" ? "Quản trị viên" :
    user?.role === "lecturer" ? "Giảng viên" : "Sinh viên";

  const initials = (user?.username || "?").slice(0, 2).toUpperCase();

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-sm">
          <ScanFace className="h-5 w-5 text-white" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-slate-900">Face Attendance</p>
          <p className="text-[11px] text-slate-400">Điểm danh khuôn mặt</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Menu
        </p>
        <ul className="space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-blue-50 font-semibold text-blue-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-blue-600" />
                  )}
                  <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600")} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* User + Logout */}
      <div className="border-t border-slate-100 p-3">
        <div className="mb-1 flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-xs font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-medium text-slate-900">{user?.username}</p>
            <p className="text-xs text-slate-400">{roleLabel}</p>
          </div>
        </div>
        <button
          onClick={() => setShowChangePw(true)}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <KeyRound className="h-[18px] w-[18px]" />
          Đổi mật khẩu
        </button>
        <button
          onClick={() => { logout(); window.location.href = "/login"; }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut className="h-[18px] w-[18px]" />
          Đăng xuất
        </button>
      </div>

      <ChangePasswordModal open={showChangePw} onClose={() => setShowChangePw(false)} />
    </aside>
  );
}
