import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  headers: { "Content-Type": "application/json" },
});

// Gắn JWT token vào mỗi request
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Tự động logout khi PHIÊN hết hạn (token không hợp lệ/hết hạn).
// Bỏ qua endpoint login (để trang login tự hiển thị lỗi sai mật khẩu),
// và không redirect nếu đang ở trang login (tránh reload làm mất thông báo).
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url: string = err.config?.url || "";
    const isLoginRequest = url.includes("/api/auth/login");
    if (
      err.response?.status === 401 &&
      !isLoginRequest &&
      typeof window !== "undefined"
    ) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (!window.location.pathname.startsWith("/login")) {
        // ?expired=1 để trang login báo rõ "phiên đã hết hạn"
        window.location.href = "/login?expired=1";
      }
    }
    return Promise.reject(err);
  }
);

export default api;
