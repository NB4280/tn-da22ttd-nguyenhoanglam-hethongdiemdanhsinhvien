"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { Users, BookOpen, ClipboardList } from "lucide-react";

export default function AdminDashboard() {
  const { toast } = useToast();
  const [stats, setStats] = useState({ lecturers: 0, students: 0, courses: 0, classes: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [usersRes, coursesRes, classesRes] = await Promise.all([
          api.get("/api/admin/users"),
          api.get("/api/admin/courses"),
          api.get("/api/admin/classes"),
        ]);
        const users = usersRes.data.users;
        setStats({
          lecturers: users.filter((u: any) => u.role === "lecturer").length,
          students: users.filter((u: any) => u.role === "student").length,
          courses: coursesRes.data.count,
          classes: classesRes.data.count,
        });
      } catch {
        toast("Không tải được thống kê tổng quan", "error");
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cards = [
    { label: "Giảng viên", value: stats.lecturers, icon: Users, color: "text-blue-600 bg-blue-50" },
    { label: "Sinh viên", value: stats.students, icon: Users, color: "text-green-600 bg-green-50" },
    { label: "Môn học", value: stats.courses, icon: BookOpen, color: "text-purple-600 bg-purple-50" },
    { label: "Lớp học phần", value: stats.classes, icon: ClipboardList, color: "text-orange-600 bg-orange-50" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Tổng quan hệ thống điểm danh</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="hover:shadow-card-hover">
            <CardContent className="flex items-center gap-4 pt-6">
              <div className={`rounded-xl p-2.5 ring-1 ring-inset ring-black/5 ${color}`}>
                <Icon className="h-6 w-6" />
              </div>
              <div>
                {loading ? (
                  <Skeleton className="mb-1 h-8 w-12" />
                ) : (
                  <p className="text-3xl font-bold tracking-tight text-slate-900">{value}</p>
                )}
                <p className="text-sm text-slate-500">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
