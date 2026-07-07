"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { fileToResizedDataUrl } from "@/lib/image";
import { useAuthStore } from "@/store/authStore";
import { Plus, Lock, Unlock, Search, ImagePlus, X, ShieldCheck } from "lucide-react";

// Nhãn + màu badge theo vai trò
const ROLE_LABEL: Record<string, string> = {
  admin: "Quản trị hệ thống", manager: "Quản trị viên", lecturer: "Giảng viên", student: "Sinh viên",
};
const ROLE_BADGE: Record<string, any> = {
  admin: "default", manager: "warning", lecturer: "secondary", student: "outline",
};

interface User {
  id: string; username: string; role: string; status: string; created_at: string;
}

export default function UsersPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { user: me } = useAuthStore();
  const isSuperAdmin = me?.role === "admin";
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [avatarFor, setAvatarFor] = useState<User | null>(null);   // SV đang sửa ảnh hồ sơ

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
        <div className="flex flex-wrap gap-2">
          {/* Chỉ Super Admin mới tạo được tài khoản cấp quản trị */}
          {isSuperAdmin && (
            <Button size="sm" variant="outline" onClick={() => router.push("/admin/users/new-admin")}>
              <ShieldCheck className="mr-1 h-4 w-4" /> Thêm Quản trị
            </Button>
          )}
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
          {isSuperAdmin && <option value="admin">Quản trị hệ thống</option>}
          {isSuperAdmin && <option value="manager">Quản trị viên</option>}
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
                    <Badge variant={ROLE_BADGE[u.role] || "outline"}>
                      {ROLE_LABEL[u.role] || u.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.status === "active" ? "success" : "destructive"}>
                      {u.status === "active" ? "Hoạt động" : "Bị khóa"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{new Date(u.created_at).toLocaleDateString("vi-VN")}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {u.role === "student" && (
                        <Button size="sm" variant="outline" onClick={() => setAvatarFor(u)}>
                          <ImagePlus className="mr-1 h-3 w-3" /> Ảnh hồ sơ
                        </Button>
                      )}
                      {u.id !== me?.id && (u.role === "lecturer" || u.role === "student" || isSuperAdmin) && (
                        <Button size="sm" variant={u.status === "active" ? "warning" : "success"} onClick={() => toggleStatus(u.id, u.status)}>
                          {u.status === "active" ? <><Lock className="mr-1 h-3 w-3" /> Khóa</> : <><Unlock className="mr-1 h-3 w-3" /> Mở</>}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {avatarFor && (
        <AvatarModal
          user={avatarFor}
          onClose={() => setAvatarFor(null)}
          onSaved={() => { setAvatarFor(null); toast("Đã cập nhật ảnh hồ sơ", "success"); }}
        />
      )}
    </div>
  );
}

// Modal tải/thay ảnh hồ sơ cho 1 sinh viên → PATCH /api/admin/students/:id
function AvatarModal({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [avatar, setAvatar] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setAvatar(await fileToResizedDataUrl(file));
    } catch (err: any) {
      toast(err.message || "Không xử lý được ảnh", "error");
    }
  };

  const save = async (value: string | null) => {
    setSaving(true);
    try {
      await api.patch(`/api/admin/students/${user.id}`, { avatar_url: value });
      onSaved();
    } catch (e: any) {
      toast(e.response?.data?.message || "Cập nhật thất bại", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Ảnh hồ sơ sinh viên</h2>
            <p className="text-xs text-slate-500">{user.id} — {user.username}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex flex-col items-center gap-3">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="Ảnh hồ sơ" className="h-40 w-40 rounded-lg border border-slate-200 object-cover" />
          ) : (
            <div className="flex h-40 w-40 items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-300">
              <ImagePlus className="h-10 w-10" />
            </div>
          )}
          <label className="cursor-pointer">
            <span className="inline-flex h-9 items-center rounded-md bg-slate-100 px-4 text-sm font-medium text-slate-800 hover:bg-slate-200">
              {avatar ? "Chọn ảnh khác" : "Chọn ảnh"}
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={pick} />
          </label>
        </div>

        <div className="mt-5 flex justify-between gap-2">
          <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => save(null)} disabled={saving}>
            Xóa ảnh hiện tại
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Hủy</Button>
            <Button onClick={() => save(avatar)} loading={saving} disabled={!avatar}>Lưu</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
