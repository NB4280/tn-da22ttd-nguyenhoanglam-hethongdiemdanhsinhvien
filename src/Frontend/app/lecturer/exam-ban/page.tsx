"use client";
import ExamBanReport from "@/components/reports/ExamBanReport";

export default function LecturerExamBanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Danh sách cấm thi</h1>
        <p className="text-slate-500">Sinh viên vắng quá ngưỡng % số tiết (theo tín chỉ) trong các lớp bạn phụ trách — chỉ tính buổi đã diễn ra</p>
      </div>
      <ExamBanReport
        classesEndpoint="/api/lecturer/classes"
        reportEndpoint="/api/lecturer/reports/exam-ban"
        detailEndpoint="/api/lecturer/reports/attendance-detail"
      />
    </div>
  );
}
