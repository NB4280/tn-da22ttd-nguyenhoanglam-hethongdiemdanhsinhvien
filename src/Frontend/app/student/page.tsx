"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/axios";
import { Camera, CheckSquare, ArrowRight } from "lucide-react";
import Link from "next/link";

const statusMap: Record<string, { label: string; variant: any; desc: string }> = {
  not_registered: { label: "Chưa đăng ký", variant: "secondary", desc: "Bạn chưa đăng ký khuôn mặt" },
  pending:        { label: "Đang chờ duyệt", variant: "warning", desc: "Đã quét, chờ giảng viên duyệt" },
  approved:       { label: "Đã được duyệt", variant: "success", desc: "Khuôn mặt đã được xác nhận" },
  rejected:       { label: "Bị từ chối", variant: "destructive", desc: "Cần quét lại khuôn mặt" },
};

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const [regStatus, setRegStatus] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statusRes, activeRes] = await Promise.all([
          api.get("/api/registration/status"),
          api.get("/api/registration/active"),
        ]);
        setRegStatus(statusRes.data.registration_status);
        setRejectionReason(statusRes.data.rejection_reason || null);
        setHasActiveSession(activeRes.data.has_active_session);
      } catch {
        toast("Không tải được trạng thái đăng ký", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const st = regStatus ? statusMap[regStatus] : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Xin chào, {user?.username}</h1>
        <p className="text-gray-500">Hệ thống điểm danh khuôn mặt</p>
      </div>

      {/* Trạng thái đăng ký khuôn mặt */}
      <Card>
        <CardContent className="flex items-center gap-4 pt-6">
          <div className="rounded-full bg-blue-50 p-3"><Camera className="h-7 w-7 text-blue-600" /></div>
          <div className="flex-1">
            <p className="font-semibold">Đăng ký khuôn mặt</p>
            {loading ? (
              <Skeleton className="mt-2 h-5 w-48" />
            ) : st ? (
              <div className="flex items-center gap-2 mt-1">
                <Badge variant={st.variant}>{st.label}</Badge>
                <span className="text-sm text-gray-500">{st.desc}</span>
              </div>
            ) : (
              <p className="text-sm text-gray-400">Chưa có dữ liệu trạng thái</p>
            )}
          </div>
          {(regStatus === "not_registered" || regStatus === "rejected") && hasActiveSession && (
            <Link href="/student/registration">
              <Button size="sm"><ArrowRight className="mr-1 h-4 w-4" /> Đăng ký ngay</Button>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Lý do bị từ chối — nhắc SV sửa trước khi quét lại */}
      {regStatus === "rejected" && rejectionReason && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-medium text-red-800">Giảng viên yêu cầu đăng ký lại</p>
          <p className="mt-1 text-sm text-red-700">Lý do: {rejectionReason}</p>
        </div>
      )}

      {/* Thông báo nếu có đợt đăng ký mở */}
      {hasActiveSession && regStatus === "not_registered" && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm text-blue-800">
            📢 Hiện có đợt đăng ký khuôn mặt đang mở. Hãy đăng ký ngay!
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link href="/student/registration">
          <Card className="cursor-pointer transition-all hover:border-blue-200 hover:shadow-card-hover">
            <CardContent className="flex items-center gap-3 pt-6">
              <Camera className="h-6 w-6 text-blue-600" />
              <div>
                <p className="font-medium">Đăng ký khuôn mặt</p>
                <p className="text-sm text-gray-500">Quét khuôn mặt để điểm danh</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/student/attendance">
          <Card className="cursor-pointer transition-all hover:border-blue-200 hover:shadow-card-hover">
            <CardContent className="flex items-center gap-3 pt-6">
              <CheckSquare className="h-6 w-6 text-green-600" />
              <div>
                <p className="font-medium">Lịch sử điểm danh</p>
                <p className="text-sm text-gray-500">Xem kết quả điểm danh các buổi học</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
