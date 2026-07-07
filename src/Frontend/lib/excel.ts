import * as XLSX from "xlsx";

// Xuất một mảng object ra file .xlsx và tải về ngay ở trình duyệt.
// - rows: mỗi phần tử là 1 dòng; KEY của object là tiêu đề cột (tiếng Việt).
// - Tự canh độ rộng cột theo nội dung.
export function exportToExcel(filename: string, sheetName: string, rows: Record<string, any>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);

  // Canh độ rộng cột (giới hạn 10–40 ký tự)
  const keys = Object.keys(rows[0] || {});
  ws["!cols"] = keys.map((k) => {
    const maxLen = Math.max(k.length, ...rows.map((r) => String(r[k] ?? "").length));
    return { wch: Math.min(Math.max(maxLen + 2, 10), 40) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31)); // tên sheet tối đa 31 ký tự
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}
