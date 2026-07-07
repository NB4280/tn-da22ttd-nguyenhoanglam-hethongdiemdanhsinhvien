"use client";
import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { CheckCircle, XCircle, ScanFace, X, ImageOff, History } from "lucide-react";

interface Student {
  student_id: string; full_name: string; class_name: string;
  registration_status: string; updated_at: string; username: string;
}

const statusMap: Record<string, { label: string; variant: any }> = {
  not_registered: { label: "Chưa đăng ký", variant: "secondary" },
  pending:        { label: "Chờ duyệt",    variant: "warning" },
  approved:       { label: "Đã duyệt",     variant: "success" },
  rejected:       { label: "Từ chối",      variant: "destructive" },
};

// Nhãn tiếng Việt cho từng góc mặt (khớp FACE_ANGLES ở backend)
const angleLabel: Record<string, string> = {
  front: "Chính diện", left: "Nghiêng trái", right: "Nghiêng phải", up: "Ngẩng lên", down: "Cúi xuống",
};

export default function LecturerStudentsPage() {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [filter, setFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<Student | null>(null);   // SV đang mở modal đối chiếu

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/lecturer/students?registration_status=${filter}`);
      setStudents(res.data.students);
    } catch { toast("Không tải được danh sách", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchStudents(); }, [filter]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý sinh viên</h1>

      {/* Filter tabs */}
      <div className="flex gap-2 border-b border-gray-200 pb-2">
        {Object.entries(statusMap).map(([key, { label }]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === key ? "bg-blue-100 text-blue-700" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                {["Mã SV", "Họ tên", "Lớp", "Trạng thái", "Cập nhật", "Thao tác"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Đang tải...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-gray-400">Không có sinh viên</td></tr>
              ) : students.map((s) => {
                const st = statusMap[s.registration_status] || { label: s.registration_status, variant: "secondary" };
                return (
                  <tr key={s.student_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs">{s.student_id}</td>
                    <td className="px-4 py-3 font-medium">{s.full_name}</td>
                    <td className="px-4 py-3 text-gray-500">{s.class_name}</td>
                    <td className="px-4 py-3"><Badge variant={st.variant}>{st.label}</Badge></td>
                    <td className="px-4 py-3 text-gray-500">{new Date(s.updated_at).toLocaleDateString("vi-VN")}</td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" onClick={() => setReviewing(s)}>
                        <ScanFace className="mr-1 h-3 w-3" /> Xem &amp; duyệt
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {reviewing && (
        <FaceReviewModal
          student={reviewing}
          onClose={() => setReviewing(null)}
          onDone={() => { setReviewing(null); fetchStudents(); }}
        />
      )}
    </div>
  );
}

interface FaceData {
  student: { student_id: string; full_name: string; class_name: string; registration_status: string };
  avatar_url: string | null;
  images: { angle: string; image: string; bbox: number[] | null }[];
  match_score: number | null;   // % khớp AI giữa ảnh hồ sơ và ảnh đăng ký (null = không tính được)
}

interface ReviewLog {
  action: string; note: string | null; created_at: string; lecturer_name: string;
}

// Hiển thị VÙNG MẶT đã cắt từ ảnh đăng ký: crop theo bbox (kèm lề) và vẽ lên canvas vuông.
// bbox=null (dữ liệu cũ / AI không trả) → cắt vuông giữa ảnh làm phương án dự phòng.
function FaceCrop({ image, bbox, alt }: { image: string; bbox: number[] | null; alt: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const OUT = 256;
    canvas.width = OUT;
    canvas.height = OUT;

    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth, ih = img.naturalHeight;
      let side: number, sx: number, sy: number;
      if (bbox && bbox.length === 4) {
        const [x1, y1, x2, y2] = bbox;
        const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
        // Lề 50% quanh mặt cho thoáng, giới hạn không vượt kích thước ảnh
        side = Math.min(Math.max(x2 - x1, y2 - y1) * 1.5, iw, ih);
        sx = Math.min(Math.max(cx - side / 2, 0), iw - side);
        sy = Math.min(Math.max(cy - side / 2, 0), ih - side);
      } else {
        side = Math.min(iw, ih);
        sx = (iw - side) / 2;
        sy = (ih - side) / 2;
      }
      ctx.clearRect(0, 0, OUT, OUT);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT);
    };
    img.src = image;
  }, [image, bbox]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      className="aspect-square w-full rounded-lg border border-slate-200 bg-slate-50 object-cover"
    />
  );
}

// Badge "Độ khớp AI" (tham khảo) — màu theo mức khớp. null → giải thích vì sao không tính được.
function MatchScoreBadge({ score, hasAvatar }: { score: number | null; hasAvatar: boolean }) {
  if (score === null) {
    return (
      <span className="text-xs text-slate-400" title="Cần ảnh hồ sơ + ảnh đăng ký và AI Service đang chạy">
        Độ khớp AI: {hasAvatar ? "không tính được" : "chưa có ảnh hồ sơ"}
      </span>
    );
  }
  const variant = score >= 45 ? "success" : score >= 30 ? "warning" : "destructive";
  return (
    <span className="inline-flex items-center gap-1">
      <Badge variant={variant}>Độ khớp AI: {score}%</Badge>
      <span className="text-xs text-slate-400">(tham khảo)</span>
    </span>
  );
}

// Modal đối chiếu: ảnh hồ sơ (trái) vs 5 ảnh đăng ký (phải) → Duyệt / Yêu cầu đăng ký lại
function FaceReviewModal({ student, onClose, onDone }: { student: Student; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [data, setData] = useState<FaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [rejectMode, setRejectMode] = useState(false);
  const [note, setNote] = useState("");
  const [logs, setLogs] = useState<ReviewLog[]>([]);
  const [showLogs, setShowLogs] = useState(false);

  useEffect(() => {
    api.get(`/api/lecturer/students/${student.student_id}/faces`)
      .then((r) => setData(r.data))
      .catch((e) => toast(e.response?.data?.message || "Không tải được ảnh", "error"))
      .finally(() => setLoading(false));
    api.get(`/api/lecturer/students/${student.student_id}/review-history`)
      .then((r) => setLogs(r.data.logs))
      .catch(() => { /* lịch sử là phụ, lỗi thì bỏ qua */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPending = student.registration_status === "pending";

  const approve = async () => {
    setActing(true);
    try {
      await api.patch(`/api/lecturer/students/${student.student_id}/approve`);
      toast("Đã duyệt khuôn mặt thành công", "success");
      onDone();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setActing(false); }
  };

  const reject = async () => {
    if (!note.trim()) { toast("Vui lòng nhập lý do yêu cầu đăng ký lại", "warning"); return; }
    setActing(true);
    try {
      await api.patch(`/api/lecturer/students/${student.student_id}/reject`, { note: note.trim() });
      toast("Đã yêu cầu sinh viên đăng ký lại", "warning");
      onDone();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setActing(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Đối chiếu khuôn mặt</h2>
            <p className="text-sm text-slate-500">{student.full_name} · <span className="font-mono text-xs">{student.student_id}</span> · {student.class_name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-400">Đang tải ảnh...</div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[220px_1fr]">
            {/* Trái: ảnh hồ sơ */}
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Ảnh hồ sơ (admin)</p>
              {data?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.avatar_url} alt="Ảnh hồ sơ" className="aspect-square w-full rounded-lg border border-slate-200 object-cover" />
              ) : (
                <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 text-slate-400">
                  <ImageOff className="h-8 w-8" />
                  <span className="text-xs">Chưa có ảnh hồ sơ</span>
                </div>
              )}
            </div>

            {/* Phải: 5 ảnh đăng ký */}
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Ảnh sinh viên gửi khi đăng ký</p>
                <MatchScoreBadge score={data?.match_score ?? null} hasAvatar={!!data?.avatar_url} />
              </div>
              {data && data.images.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {data.images.map((img) => (
                    <div key={img.angle}>
                      <FaceCrop image={img.image} bbox={img.bbox} alt={img.angle} />
                      <p className="mt-1 text-center text-xs text-slate-500">{angleLabel[img.angle] || img.angle}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-400">
                  Chưa có ảnh đăng ký (sinh viên đăng ký trước khi có tính năng này)
                </div>
              )}
            </div>
          </div>
        )}

        {/* Lịch sử duyệt/từ chối */}
        {logs.length > 0 && (
          <div className="mt-4 border-t pt-3">
            <button
              type="button"
              onClick={() => setShowLogs((v) => !v)}
              className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <History className="h-4 w-4" /> Lịch sử duyệt ({logs.length})
              <span className="text-xs text-slate-400">{showLogs ? "▲" : "▼"}</span>
            </button>
            {showLogs && (
              <ul className="mt-2 space-y-1.5">
                {logs.map((lg, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm">
                    {lg.action === "approve" ? (
                      <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    )}
                    <div className="flex-1">
                      <span className="font-medium text-slate-700">
                        {lg.action === "approve" ? "Đã duyệt" : "Yêu cầu đăng ký lại"}
                      </span>
                      <span className="text-slate-500"> · {lg.lecturer_name} · {new Date(lg.created_at).toLocaleString("vi-VN")}</span>
                      {lg.note && <p className="text-slate-600">Lý do: {lg.note}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Hành động */}
        {isPending ? (
          rejectMode ? (
            <div className="mt-5 space-y-2 border-t pt-4">
              <label className="text-sm font-medium text-slate-700">Lý do yêu cầu đăng ký lại</label>
              <textarea
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                rows={3}
                placeholder="VD: Ảnh mờ, không khớp ảnh hồ sơ, thiếu ánh sáng..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRejectMode(false)} disabled={acting}>Quay lại</Button>
                <Button variant="destructive" onClick={reject} loading={acting}>
                  <XCircle className="mr-1 h-4 w-4" /> Gửi yêu cầu đăng ký lại
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex justify-end gap-2 border-t pt-4">
              <Button variant="destructive" onClick={() => setRejectMode(true)} disabled={acting}>
                <XCircle className="mr-1 h-4 w-4" /> Yêu cầu đăng ký lại
              </Button>
              <Button variant="success" onClick={approve} loading={acting}>
                <CheckCircle className="mr-1 h-4 w-4" /> Duyệt
              </Button>
            </div>
          )
        ) : (
          <div className="mt-5 flex justify-end border-t pt-4">
            <Button variant="outline" onClick={onClose}>Đóng</Button>
          </div>
        )}
      </div>
    </div>
  );
}
