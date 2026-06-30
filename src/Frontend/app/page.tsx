"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

// Trang gốc: redirect theo role
export default function HomePage() {
  const router = useRouter();
  const { user, hydrated, init } = useAuthStore();

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    // Chỉ điều hướng SAU khi đã đọc xong localStorage (tránh đá ra /login dù có token)
    if (!hydrated) return;
    if (user) {
      router.replace(`/${user.role}`);
    } else {
      router.replace("/login");
    }
  }, [hydrated, user, router]);

  return null;
}
