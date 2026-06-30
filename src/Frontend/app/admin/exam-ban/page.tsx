"use client";
import ExamBanReport from "@/components/reports/ExamBanReport";

export default function AdminExamBanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Danh sách cấm thi (toàn trường)</h1>
        <p className="text-slate-500">Sinh viên vắng quá ngưỡng % số tiết (theo tín chỉ) ở tất cả lớp học phần — chỉ tính buổi đã diễn ra</p>
      </div>
      <ExamBanReport
        classesEndpoint="/api/admin/classes"
        reportEndpoint="/api/admin/reports/exam-ban"
        showLecturer
      />
    </div>
  );
}
