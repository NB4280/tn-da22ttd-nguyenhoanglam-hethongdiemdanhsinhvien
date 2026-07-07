"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import CameraCapture from "@/components/camera/CameraCapture";
import api from "@/lib/axios";
import { CheckCircle, XCircle, Clock, RotateCcw } from "lucide-react";

// 5 góc mặt cần chụp — thứ tự cũng là thứ tự hướng dẫn (khớp FACE_ANGLES ở backend)
const ANGLES = [
  { key: "front", label: "Nhìn thẳng", hint: "Nhìn thẳng vào camera, giữ khuôn mặt trong khung" },
  { key: "left", label: "Quay trái", hint: "Quay mặt nhẹ sang TRÁI (~30°)" },
  { key: "right", label: "Quay phải", hint: "Quay mặt nhẹ sang PHẢI (~30°)" },
  { key: "up", label: "Ngẩng lên", hint: "Ngẩng đầu nhẹ LÊN" },
  { key: "down", label: "Cúi xuống", hint: "Cúi đầu nhẹ XUỐNG" },
] as const;

export default function RegistrationPage() {
  const { toast } = useToast();
  const [activeSession, setActiveSession] = useState<any>(null);
  const [myStatus, setMyStatus] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);

  // Ảnh đã chụp theo góc { front: base64, ... } + góc đang yêu cầu chụp
  const [captured, setCaptured] = useState<Record<string, string>>({});
  const [currentAngle, setCurrentAngle] = useState<string>(ANGLES[0].key);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/api/registration/active");
        setActiveSession(res.data.has_active_session ? res.data.session : null);
        setMyStatus(res.data.my_registration_status);
        setRejectionReason(res.data.my_rejection_reason || null);
      } catch {
        toast("Không tải được thông tin đợt đăng ký", "error");
      }
      finally { setLoadingSession(false); }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mỗi lần bấm chụp: lưu ảnh cho góc hiện tại rồi nhảy tới góc chưa chụp kế tiếp
  const handleCapture = (base64: string) => {
    const next = { ...captured, [currentAngle]: base64 };
    setCaptured(next);
    const remaining = ANGLES.filter((a) => !(a.key in next));
    if (remaining.length) setCurrentAngle(remaining[0].key);
    setResult(null);
  };

  // Chụp lại 1 góc cụ thể
  const retake = (angle: string) => {
    setCurrentAngle(angle);
    setCaptured((prev) => {
      const n = { ...prev };
      delete n[angle];
      return n;
    });
    setResult(null);
  };

  const allCaptured = ANGLES.every((a) => a.key in captured);
  const capturedCount = ANGLES.filter((a) => a.key in captured).length;

  // Gửi cả 5 góc lên backend
  const handleSubmit = async () => {
    setSubmitting(true);
    setResult(null);
    try {
      const images = ANGLES.map((a) => ({ angle: a.key, image: captured[a.key] }));
      const res = await api.post("/api/registration/scan", { images });
      setResult({ success: true, message: res.data.message });
      setMyStatus("pending");
      setRejectionReason(null);
      setCaptured({});
      setCurrentAngle(ANGLES[0].key);
      toast("Đăng ký khuôn mặt thành công!", "success");
    } catch (e: any) {
      const data = e.response?.data || {};
      const msg = data.message || "Lỗi khi đăng ký";
      // Backend báo góc nào lỗi → bỏ ảnh góc đó, quay lại chụp lại đúng góc
      if (data.failed_angle && ANGLES.some((a) => a.key === data.failed_angle)) {
        retake(data.failed_angle);
        const lbl = ANGLES.find((a) => a.key === data.failed_angle)?.label;
        setResult({ success: false, message: `${msg} (góc: ${lbl})` });
      } else {
        setResult({ success: false, message: msg });
      }
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Không thể đăng ký lại
  const canScan = myStatus === "not_registered" || myStatus === "rejected";
  const currentInfo = ANGLES.find((a) => a.key === currentAngle) || ANGLES[0];

  return (
    <div className="space-y-4 max-w-xl">
      <div>
        <h1 className="text-2xl font-bold">Đăng ký khuôn mặt</h1>
        <p className="text-gray-500">Chụp đủ 5 góc mặt theo hướng dẫn để hệ thống nhận diện chính xác hơn</p>
      </div>

      {/* Trạng thái đợt đăng ký */}
      {loadingSession ? (
        <Card><CardContent className="py-6 text-center text-gray-400">Đang kiểm tra đợt đăng ký...</CardContent></Card>
      ) : !activeSession ? (
        <Card>
          <CardContent className="py-8 text-center space-y-2">
            <XCircle className="mx-auto h-10 w-10 text-gray-400" />
            <p className="font-medium text-gray-700">Hiện không có đợt đăng ký nào đang mở</p>
            <p className="text-sm text-gray-400">Vui lòng liên hệ giảng viên hoặc admin để biết lịch đăng ký</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="py-3 px-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-blue-800">{activeSession.title}</p>
                <p className="text-xs text-blue-600">
                  Hạn đến: {new Date(activeSession.end_date).toLocaleDateString("vi-VN")}
                </p>
              </div>
              <Badge variant="success">Đang mở</Badge>
            </CardContent>
          </Card>

          {/* Trạng thái của bản thân */}
          {myStatus === "pending" && (
            <Card className="border-yellow-200 bg-yellow-50">
              <CardContent className="flex items-center gap-3 py-4 px-5">
                <Clock className="h-6 w-6 text-yellow-600" />
                <div>
                  <p className="font-medium text-yellow-800">Đang chờ giảng viên duyệt</p>
                  <p className="text-sm text-yellow-600">Khuôn mặt của bạn đã được ghi nhận</p>
                </div>
              </CardContent>
            </Card>
          )}

          {myStatus === "approved" && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="flex items-center gap-3 py-4 px-5">
                <CheckCircle className="h-6 w-6 text-green-600" />
                <div>
                  <p className="font-medium text-green-800">Khuôn mặt đã được duyệt</p>
                  <p className="text-sm text-green-600">Bạn có thể tham gia điểm danh</p>
                </div>
              </CardContent>
            </Card>
          )}

          {canScan && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Chụp khuôn mặt 5 góc</CardTitle>
                <CardDescription>
                  {myStatus === "rejected"
                    ? "Đăng ký trước đã bị từ chối — hãy chụp lại đủ 5 góc"
                    : "Bật camera và làm theo hướng dẫn từng góc bên dưới"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Lý do bị từ chối lần trước — nhắc SV khắc phục */}
                {myStatus === "rejected" && rejectionReason && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm">
                    <span className="font-medium text-red-800">Lý do bị từ chối:</span>{" "}
                    <span className="text-red-700">{rejectionReason}</span>
                  </div>
                )}

                {/* Thanh tiến độ 5 góc */}
                <div className="flex flex-wrap gap-2">
                  {ANGLES.map((a) => {
                    const done = a.key in captured;
                    const isCurrent = a.key === currentAngle && !allCaptured;
                    return (
                      <button
                        key={a.key}
                        type="button"
                        onClick={() => done && retake(a.key)}
                        disabled={submitting}
                        className="focus:outline-none"
                        title={done ? "Bấm để chụp lại góc này" : a.hint}
                      >
                        <Badge
                          variant={done ? "success" : isCurrent ? "default" : "secondary"}
                          className={isCurrent ? "ring-2 ring-blue-400" : ""}
                        >
                          {done ? <CheckCircle className="mr-1 h-3 w-3" /> : null}
                          {a.label}
                        </Badge>
                      </button>
                    );
                  })}
                </div>

                {/* Hướng dẫn góc hiện tại */}
                {!allCaptured && (
                  <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
                    <span className="font-medium">Bước {capturedCount + 1}/{ANGLES.length}: {currentInfo.label}</span>
                    {" — "}{currentInfo.hint}
                  </div>
                )}

                <CameraCapture
                  onCapture={handleCapture}
                  loading={submitting}
                  captureLabel={allCaptured ? "Chụp lại" : `Chụp: ${currentInfo.label}`}
                />

                {/* Nút hoàn tất khi đã đủ 5 góc */}
                {allCaptured && (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-green-50 px-3 py-2">
                    <p className="text-sm text-green-800">Đã chụp đủ 5 góc. Bấm để gửi đăng ký.</p>
                    <Button onClick={handleSubmit} loading={submitting} disabled={submitting} variant="success">
                      Hoàn tất đăng ký
                    </Button>
                  </div>
                )}

                {/* Chụp lại từ đầu */}
                {capturedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => { setCaptured({}); setCurrentAngle(ANGLES[0].key); setResult(null); }}
                    disabled={submitting}
                    className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" /> Chụp lại từ đầu
                  </button>
                )}

                {result && (
                  <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
                    result.success ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"
                  }`}>
                    {result.success
                      ? <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                    {result.message}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
