import { create } from "zustand";

export type Role = "admin" | "manager" | "lecturer" | "student";

// Trang chủ theo vai trò. Super Admin (admin) và Quản trị viên (manager) dùng chung khu /admin.
export function roleHome(role: Role): string {
  return role === "admin" || role === "manager" ? "/admin" : `/${role}`;
}

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
  status: string;
  must_change_password?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  hydrated: boolean; // đã đọc xong localStorage chưa (tránh redirect nhầm khi tải lại trang)
  setAuth: (user: AuthUser, token: string) => void;
  clearMustChangePassword: () => void; // sau khi đổi mật khẩu lần đầu
  logout: () => void;
  init: () => void; // hydrate từ localStorage khi app mount
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  hydrated: false,

  setAuth: (user, token) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    set({ user, token });
  },

  clearMustChangePassword: () =>
    set((s) => {
      if (!s.user) return {};
      const user = { ...s.user, must_change_password: false };
      localStorage.setItem("user", JSON.stringify(user));
      return { user };
    }),

  logout: () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    set({ user: null, token: null });
  },

  init: () => {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    if (token && userStr) {
      try {
        set({ token, user: JSON.parse(userStr), hydrated: true });
        return;
      } catch {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      }
    }
    // Không có/parse lỗi → vẫn đánh dấu hydrated để layout quyết định redirect
    set({ hydrated: true });
  },
}));
