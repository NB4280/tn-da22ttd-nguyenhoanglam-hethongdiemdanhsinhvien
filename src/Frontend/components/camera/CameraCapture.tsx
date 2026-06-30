"use client";
import { useRef, useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Camera, CameraOff, SwitchCamera, ScanLine } from "lucide-react";

interface Props {
  onCapture: (base64: string) => void;
  loading?: boolean;
  captureLabel?: string;
  /** Bật quét tự động liên tục (cho màn điểm danh GV) — không cần nhấn nút chụp */
  autoCapture?: boolean;
  /** Khoảng thời gian giữa các lần quét tự động (ms) */
  autoIntervalMs?: number;
}

const selectCls =
  "h-9 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

export default function CameraCapture({
  onCapture,
  loading = false,
  captureLabel = "Chụp ảnh",
  autoCapture = false,
  autoIntervalMs = 2500,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Danh sách camera + camera đang chọn (cho thiết bị nhiều camera)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [currentDeviceId, setCurrentDeviceId] = useState<string>("");
  const [tick, setTick] = useState(0); // tăng mỗi khi có stream mới → kích hoạt gắn lại

  // Mirror `loading` vào ref để vòng quét tự động đọc giá trị mới nhất (tránh stale closure)
  const loadingRef = useRef(loading);
  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  // Liệt kê camera (label chỉ có sau khi đã được cấp quyền)
  const refreshDevices = useCallback(async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((d) => d.kind === "videoinput"));
    } catch {
      /* bỏ qua — không liệt kê được thiết bị */
    }
  }, []);

  // deviceId: chỉ định camera cụ thể; bỏ trống = camera mặc định (mặt trước)
  const startCamera = useCallback(
    async (deviceId?: string) => {
      setError(null);
      try {
        // Dừng stream cũ trước khi mở stream mới (quan trọng khi ĐỔI camera)
        streamRef.current?.getTracks().forEach((t) => t.stop());

        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: 640, height: 480 }
            : { width: 640, height: 480, facingMode: "user" },
        });
        streamRef.current = stream;
        setActive(true);
        setTick((t) => t + 1); // báo cho useEffect gắn stream vào <video>

        // Cập nhật danh sách camera + camera đang dùng (giờ đã có quyền → có label)
        await refreshDevices();
        const realId = stream.getVideoTracks()[0]?.getSettings().deviceId;
        setCurrentDeviceId(realId || deviceId || "");
      } catch (err: any) {
        setError(
          err.name === "NotAllowedError"
            ? "Bị từ chối quyền camera. Vui lòng cho phép truy cập camera trong trình duyệt."
            : err.name === "NotReadableError"
            ? "Camera đang bị ứng dụng khác chiếm dụng (Zoom/Teams/tab khác). Hãy đóng ứng dụng đó rồi thử lại."
            : err.name === "NotFoundError"
            ? "Không tìm thấy camera trên thiết bị."
            : "Không thể khởi động camera. Kiểm tra thiết bị."
        );
      }
    },
    [refreshDevices]
  );

  // Gắn MediaStream vào <video> SAU khi thẻ video đã mount / khi đổi stream.
  // Sửa lỗi "màn đen": trước đây srcObject được gán khi video chưa render → ref null.
  useEffect(() => {
    const v = videoRef.current;
    if (active && v && streamRef.current) {
      v.srcObject = streamRef.current;
      v.play().catch(() => {/* autoplay bị chặn — đã có muted+playsInline nên hiếm khi xảy ra */});
    }
  }, [active, tick]);

  const switchCamera = useCallback(
    (deviceId: string) => {
      if (deviceId && deviceId !== currentDeviceId) startCamera(deviceId);
    },
    [currentDeviceId, startCamera]
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
  }, []);

  const capture = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video.videoWidth) return; // video chưa sẵn sàng khung hình
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const base64 = canvas.toDataURL("image/jpeg", 0.85);
    onCapture(base64);
  }, [onCapture]);

  // Quét tự động liên tục: cứ mỗi autoIntervalMs chụp 1 khung gửi đi,
  // BỎ QUA nếu frame trước còn đang xử lý (loadingRef) để không dồn request.
  useEffect(() => {
    if (!autoCapture || !active) return;
    const timer = setInterval(() => {
      if (!loadingRef.current) capture();
    }, autoIntervalMs);
    return () => clearInterval(timer);
  }, [autoCapture, active, autoIntervalMs, capture]);

  // Dọn dẹp khi unmount
  useEffect(() => () => stopCamera(), [stopCamera]);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Preview */}
      <div className="relative w-full max-w-md overflow-hidden rounded-xl border-2 border-gray-200 bg-gray-900 aspect-[4/3]">
        {active ? (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="h-full w-full object-cover scale-x-[-1]" // mirror
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Camera className="h-16 w-16 text-gray-600" />
          </div>
        )}

        {/* Overlay hướng dẫn (khung oval) */}
        {active && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              className={`h-48 w-40 rounded-full border-2 border-dashed ${
                autoCapture
                  ? loading
                    ? "border-emerald-400 animate-pulse"
                    : "border-white/70"
                  : "border-white/60"
              }`}
            />
          </div>
        )}

        {/* Chip trạng thái quét tự động */}
        {active && autoCapture && (
          <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  loading ? "bg-emerald-400 animate-ping" : "bg-emerald-400 animate-pulse"
                }`}
              />
              {loading ? "Đang nhận diện…" : "Đang quét tự động…"}
            </span>
          </div>
        )}
      </div>
      <canvas ref={canvasRef} className="hidden" />

      {/* Chọn nguồn camera (chỉ hiện khi đang bật & có >1 camera) */}
      {active && devices.length > 1 && (
        <div className="flex w-full max-w-md items-center gap-2">
          <SwitchCamera className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            className={selectCls}
            value={currentDeviceId}
            onChange={(e) => switchCamera(e.target.value)}
            disabled={loading}
            aria-label="Chọn camera"
          >
            {devices.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Lỗi */}
      {error && (
        <p className="text-sm text-red-600 text-center max-w-sm">{error}</p>
      )}

      {/* Buttons */}
      <div className="flex gap-3">
        {!active ? (
          <Button onClick={() => startCamera()} variant="outline">
            <Camera className="mr-2 h-4 w-4" />
            {autoCapture ? "Bật camera quét" : "Bật camera"}
          </Button>
        ) : autoCapture ? (
          // Chế độ tự động: không có nút chụp, chỉ tắt camera
          <Button onClick={stopCamera} variant="ghost" size="sm">
            <CameraOff className="mr-2 h-4 w-4" />
            Tắt camera
          </Button>
        ) : (
          <>
            <Button onClick={stopCamera} variant="ghost" size="sm">
              <CameraOff className="mr-2 h-4 w-4" />
              Tắt
            </Button>
            <Button onClick={capture} loading={loading} disabled={loading}>
              <Camera className="mr-2 h-4 w-4" />
              {captureLabel}
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-gray-400">
        {autoCapture
          ? "Đưa từng sinh viên vào khung hình — hệ thống tự nhận diện & điểm danh"
          : "Nhìn thẳng vào camera, đủ ánh sáng"}
      </p>
    </div>
  );
}
