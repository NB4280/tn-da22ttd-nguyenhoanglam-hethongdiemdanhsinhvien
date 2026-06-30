"use client";
import { useState } from "react";
import * as XLSX from "xlsx";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { FileDown, FileSpreadsheet, Upload, CheckCircle2, AlertTriangle } from "lucide-react";

interface Field {
  key: string;
  label: string;
  required?: boolean;
}

interface BulkResult {
  message: string;
  created_count: number;
  created: { id: string; username: string }[];
  errors?: { row: number; id: string | null; reason: string }[];
}

interface Props {
  fields: Field[];
  endpoint: string;        // ví dụ: /api/admin/lecturers/bulk
  payloadKey: string;      // "lecturers" | "students" | "classes"
  sampleRow: Record<string, string | number>;
  templateName: string;    // ví dụ: mau-giang-vien.xlsx
  noun?: string;           // danh từ hiển thị: "tài khoản" | "lớp học phần" ...
  extraPayload?: Record<string, any>; // gửi kèm ngoài rows, vd: { class_code }
  onDone?: () => void;
}

export default function BulkAccountImport({
  fields, endpoint, payloadKey, sampleRow, templateName, noun = "tài khoản", extraPayload, onDone,
}: Props) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BulkResult | null>(null);

  // Tải file mẫu .xlsx có sẵn header + 1 dòng ví dụ
  const downloadTemplate = () => {
    const header = fields.map((f) => f.key);
    const ws = XLSX.utils.json_to_sheet([sampleRow], { header });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Mau");
    XLSX.writeFile(wb, templateName);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target!.result as ArrayBuffer), { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "" });
        setRows(json);
        if (!json.length) toast("File không có dòng dữ liệu nào", "warning");
      } catch {
        toast("Không đọc được file. Hãy dùng file .xlsx/.csv đúng định dạng.", "error");
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = ""; // cho phép chọn lại cùng file
  };

  const submit = async () => {
    if (!rows.length) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await api.post(endpoint, { ...extraPayload, [payloadKey]: rows });
      setResult(res.data);
      toast(res.data.message, res.data.errors?.length ? "warning" : "success");
      if (res.data.created_count > 0) onDone?.();
    } catch (e: any) {
      toast(e.response?.data?.message || "Tạo hàng loạt thất bại", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-900">Nhập từ Excel</p>
            <p className="text-sm text-slate-500">
              Tải file mẫu, điền dữ liệu rồi tải lên để tạo nhiều {noun} cùng lúc.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <FileDown className="mr-2 h-4 w-4" /> Tải file mẫu
          </Button>
        </div>

        {/* Cột yêu cầu */}
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Cột yêu cầu:{" "}
          {fields.map((f) => (
            <code key={f.key} className="mx-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-slate-700 ring-1 ring-slate-200">
              {f.key}{f.required === false ? " (tùy chọn)" : ""}
            </code>
          ))}
        </div>

        {/* Chọn file */}
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-600 transition-colors hover:border-blue-400 hover:bg-blue-50/40">
          <Upload className="h-5 w-5 text-slate-400" />
          {fileName ? <span className="font-medium text-slate-800">{fileName}</span> : "Chọn file .xlsx / .csv"}
          <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={onFile} />
        </label>

        {/* Preview */}
        {rows.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-slate-600">
              Đã đọc <strong>{rows.length}</strong> dòng. Xem trước {Math.min(rows.length, 5)} dòng đầu:
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    {fields.map((f) => (
                      <th key={f.key} className="px-3 py-2 text-left font-medium text-slate-600">{f.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      {fields.map((f) => (
                        <td key={f.key} className="px-3 py-1.5 text-slate-700">
                          {f.key === "password" ? "••••••" : String(r[f.key] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <Button onClick={submit} loading={submitting}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Tạo {rows.length} {noun}
              </Button>
            </div>
          </div>
        )}

        {/* Kết quả */}
        {result && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> {result.message}
            </p>
            {result.errors && result.errors.length > 0 && (
              <div className="space-y-1">
                <p className="flex items-center gap-2 text-sm font-medium text-amber-700">
                  <AlertTriangle className="h-4 w-4" /> {result.errors.length} dòng lỗi:
                </p>
                <ul className="max-h-40 space-y-0.5 overflow-y-auto text-xs text-slate-600">
                  {result.errors.map((er, i) => (
                    <li key={i}>
                      Dòng {er.row}{er.id ? ` (${er.id})` : ""}: <span className="text-red-600">{er.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
