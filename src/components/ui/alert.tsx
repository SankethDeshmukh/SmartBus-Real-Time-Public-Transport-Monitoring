import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative w-full rounded-xl border p-4 text-sm flex gap-3 items-start",
  {
    variants: {
      variant: {
        default: "bg-card text-foreground border-border",
        info: "bg-sky-50/80 text-sky-900 border-sky-200",
        warning: "bg-amber-50/90 text-amber-950 border-amber-200",
        destructive: "bg-rose-50/90 text-rose-950 border-rose-200",
        success: "bg-emerald-50/90 text-emerald-950 border-emerald-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}
