"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = React.createContext<ToastContextValue>({ toast: () => {} });

const styles: Record<ToastType, { accent: string; icon: React.ElementType; iconColor: string }> = {
  success: { accent: "border-l-emerald-500", icon: CheckCircle2, iconColor: "text-emerald-600" },
  error: { accent: "border-l-red-500", icon: XCircle, iconColor: "text-red-600" },
  warning: { accent: "border-l-amber-500", icon: AlertTriangle, iconColor: "text-amber-600" },
  info: { accent: "border-l-blue-500", icon: Info, iconColor: "text-blue-600" },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  const remove = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    (message: string, type: ToastType = "info") => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, message, type }]);
      // Lỗi giữ lâu hơn để người dùng kịp đọc
      const ttl = type === "error" ? 6000 : 3800;
      setTimeout(() => remove(id), ttl);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5">
        {toasts.map((t) => {
          const s = styles[t.type];
          const Icon = s.icon;
          return (
            <div
              key={t.id}
              role="alert"
              className={cn(
                "flex items-start gap-3 rounded-xl border border-slate-200 border-l-4 bg-white px-4 py-3",
                "shadow-card-hover animate-slide-in-right",
                s.accent
              )}
            >
              <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", s.iconColor)} />
              <p className="flex-1 text-sm leading-snug text-slate-700">{t.message}</p>
              <button
                onClick={() => remove(t.id)}
                className="shrink-0 rounded-md p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return React.useContext(ToastContext);
}
