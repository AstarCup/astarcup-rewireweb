import { cn } from "@/lib/utils";

export default function Logo({ className, full }: { className?: string; full?: boolean }) {
  return (
    <img
      src={full ? "/assets/NewLogo/newLogo.svg" : "/assets/NewLogo/newSmLogo.svg"}
      alt="AstarCup"
      className={cn(full ? "h-12 w-auto" : "h-9 w-9", className)}
    />
  );
}
