// Tiện ích xử lý ảnh phía client.
// Ảnh hồ sơ được lưu base64 (data URI) trong Postgres nên phải thu nhỏ trước khi gửi,
// tránh payload quá lớn (backend giới hạn ~3MB, xem validateAvatar ở adminController).

/**
 * Đọc 1 file ảnh, thu nhỏ về tối đa `maxSize` px (cạnh dài), nén JPEG rồi trả data URI.
 * Giữ nguyên tỉ lệ; ảnh nhỏ hơn maxSize thì không phóng to.
 */
export function fileToResizedDataUrl(
  file: File,
  maxSize = 480,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Tệp không phải ảnh"));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được tệp ảnh"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Ảnh không hợp lệ"));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ canvas"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
