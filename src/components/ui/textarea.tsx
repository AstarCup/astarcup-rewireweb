import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-[80px] w-full rounded-[6px_6px_14px_6px] bg-(--pc-white) px-3 py-3 text-[16px] sm:text-sm text-foreground " +
          "border-2 border-(--pc-border) transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 " +
          "focus:border-pc-primary focus:outline-none focus:shadow-[0_0_0_3px_rgba(232,93,117,0.15)] " +
          "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
