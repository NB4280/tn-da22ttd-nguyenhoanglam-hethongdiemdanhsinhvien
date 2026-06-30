"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { Plus, Lock, Unlock, Search } from "lucide-react";

interface User {
  id: string; username: string; role: string; status: string; created_at: string;
}

export default function UsersPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/users");
      setUsers(res.data.users);
    } catch { toast("Không tải được danh sách người dùng", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUsers(); }, []);

  const toggleStatus = async (id: string, current: string) => {
    const newStatus = current === "active" ? "locked" : "active";
    try {
      await api.patch(`/api/admin/users/${id}/status`, { status: newStatus });
      setUsers((prev) => prev.map((u) => u.id === id ? { ...u, status: newStatus } : u));
      toast(`Đã ${newStatus === "active" ? "mở" : "khóa"} tài khoản`, "success");
    } catch { toast("Cập nhật thất bại", "error"); }
  };

  const filtered = users.filter((u) => {
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchSearch = u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.id.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Quản lý tài khoản</h1>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => router.push("/admin/users/new-lecturer")}>
            <Plus className="mr-1 h-4 w-4" /> Thêm Giảng viên
          </Button>
          <Button size="sm" variant="secondary" onClick={() => router.push("/admin/users/new-student")}>
            <Plus className="mr-1 h-4 w-4" /> Thêm Sinh viên
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <Input className="pl-9" placeholder="Tìm theo username, ID..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 rounded-md border border-gray-300 px-3 text-sm"
        >
          <option value="all">Tất cả</option>
          <option value="admin">Admin</option>
          <option value="lecturer">Giảng viên</option>
          <option value="student">Sinh viên</option>
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                {["ID", "Username", "Vai trò", "Trạng thái", "Ngày tạo", "Thao tác"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Không có dữ liệu</td></tr>
              ) : filtered.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{u.id}</td>
                  <td className="px-4 py-3 font-medium">{u.username}</td>
                  <td className="px-4 py-3">
                    <Badge variant={u.role === "admin" ? "default" : u.role === "lecturer" ? "secondary" : "outline"}>
                      {u.role === "admin" ? "Admin" : u.role === "lecturer" ? "Giảng viên" : "Sinh viên"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.status === "active" ? "success" : "destructive"}>
                      {u.status === "active" ? "Hoạt động" : "Bị khóa"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{new Date(u.created_at).toLocaleDateString("vi-VN")}</td>
                  <td className="px-4 py-3">
                    {u.role !== "admin" && (
                      <Button size="sm" variant={u.status === "active" ? "warning" : "success"} onClick={() => toggleStatus(u.id, u.status)}>
                        {u.status === "active" ? <><Lock className="mr-1 h-3 w-3" /> Khóa</> : <><Unlock className="mr-1 h-3 w-3" /> Mở</>}
                      </Button>
                    )}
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
