import * as React from "react";
import { cn } from "@/lib/utils";

// Khối giả lập trong lúc tải dữ liệu (animate-pulse có sẵn trong Tailwind)
const Skeleton = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("animate-pulse rounded-md bg-slate-200", className)}
      {...props}
    />
  )
);
Skeleton.displayName = "Skeleton";

export { Skeleton };
