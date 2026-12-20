import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[5px_5px_14px_5px] font-bold text-sm transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-pc-primary/70",
  {
    variants: {
      variant: {
        primary: "stamp-button stamp-button--primary text-pc-cream",
        secondary: "stamp-button stamp-button--secondary text-foreground",
        teal: "stamp-button stamp-button--teal text-pc-cream",
        yellow: "stamp-button stamp-button--yellow text-(--pc-on-light)",
        outline: "stamp-button stamp-button--outline text-foreground",
        ghost: "text-foreground hover:bg-secondary/60",
        destructive: "stamp-button stamp-button--destructive text-destructive-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        /** 特殊悬浮控件（视频遮罩、圆形工具按钮等）保留调用方自己的外观 */
        custom: "",
      },
      size: {
        default:
          "h-10 px-6 py-3 [--stamp-notch:2.5px] [--stamp-step:9px] [--stamp-frame-inset:4px]",
        sm: "h-9 rounded-[4px_4px_12px_4px] px-3 text-xs [--stamp-notch:2px] [--stamp-step:8px] [--stamp-frame-inset:3px]",
        lg: "h-12 rounded-[6px_6px_16px_6px] px-8 text-base [--stamp-notch:3px] [--stamp-step:11px] [--stamp-frame-inset:5px]",
        icon: "h-10 w-10 rounded-[4px_4px_12px_4px] [--stamp-notch:2.5px] [--stamp-step:9px] [--stamp-frame-inset:4px]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
