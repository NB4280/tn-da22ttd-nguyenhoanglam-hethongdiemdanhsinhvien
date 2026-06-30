import { create } from "zustand";

export type Role = "admin" | "lecturer" | "student";

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
  status: string;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  hydrated: boolean; // đã đọc xong localStorage chưa (tránh redirect nhầm khi tải lại trang)
  setAuth: (user: AuthUser, token: string) => void;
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
