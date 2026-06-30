"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import api from "@/lib/axios";

interface AttendanceRecord {
  session_id: number;
  class_code: string;
  course_name: string;
  room: string;
  session_date: string;
  start_time: string;
  is_active: boolean;
  check_in_time: string | null;
  status: string;
}

interface Summary {
  present: number; late: number; absent: number; ongoing: number;
  total: number; attendance_rate: number | null;
}

const statusDisplay: { [key: string]: { label: string; variant: any } } = {
  present: { label: "Có mặt", variant: "success" },
  late:    { label: "Muộn",   variant: "warning" },
  absent:  { label: "Vắng",   variant: "destructive" },
  ongoing: { label: "Đang mở", variant: "secondary" },
};

export default function StudentAttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/api/student/attendance");
        setRecords(res.data.records);
        setSummary(res.data.summary);
      } catch (e: any) {
        setError(e.response?.data?.message || "Không tải được lịch sử điểm danh");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const stats = [
    { label: "Có mặt", value: summary?.present ?? 0, color: "text-green-600" },
    { label: "Muộn", value: summary?.late ?? 0, color: "text-yellow-600" },
    { label: "Vắng", value: summary?.absent ?? 0, color: "text-red-600" },
    {
      label: "Tỷ lệ tham dự",
      value: summary?.attendance_rate != null ? `${summary.attendance_rate}%` : "—",
      color: "text-blue-600",
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Lịch sử điểm danh</h1>
        <p className="text-gray-500">Tổng hợp điểm danh các buổi học bạn đã ghi danh</p>
      </div>

      {/* Thẻ thống kê */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="text-sm text-gray-500">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                {["Ngày", "Mã lớp", "Môn học", "Phòng", "Giờ điểm danh", "Trạng thái"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Đang tải...</td></tr>
              ) : error ? (
                <tr><td colSpan={6} className="py-8 text-center text-red-500">{error}</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Chưa có buổi học nào</td></tr>
              ) : records.map((r) => (
                <tr key={r.session_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-500">{new Date(r.session_date).toLocaleDateString("vi-VN")}</td>
                  <td className="px-4 py-3 font-mono text-xs font-medium">{r.class_code}</td>
                  <td className="px-4 py-3">{r.course_name}</td>
                  <td className="px-4 py-3 text-gray-500">{r.room}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {r.check_in_time ? new Date(r.check_in_time).toLocaleTimeString("vi-VN") : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusDisplay[r.status]?.variant}>
                      {statusDisplay[r.status]?.label ?? r.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
