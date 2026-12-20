import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        data-slot="input"
        type={type}
        className={cn(
          "flex h-10 w-full min-w-0 rounded-[6px_6px_14px_6px] bg-(--pc-white) px-3 py-3 text-[16px] sm:text-sm text-foreground " +
            "border-2 border-(--pc-border) transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 " +
            "shadow-[inset_0_2px_0_rgba(45,45,45,0.03)] " +
            "focus:border-pc-primary focus:outline-none focus:shadow-[inset_0_2px_0_rgba(45,45,45,0.05),0_0_0_3px_rgba(232,93,117,0.15)] " +
            "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
