import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-20 md:px-8 md:py-28">
      <div className="paper-ticket relative w-full max-w-2xl -rotate-[0.4deg]">
        <div className="relative overflow-hidden p-8 text-center md:p-12">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-6 -bottom-8 hidden font-display text-[9rem] leading-none font-black text-transparent opacity-25 select-none md:block"
            style={{ WebkitTextStroke: "3px var(--pc-primary)" }}
          >
            404
          </span>
          <div className="relative">
            <span className="paper-kicker mb-4">LOST TICKET</span>
            <p className="font-display text-7xl leading-none font-black tracking-tighter text-pc-primary drop-shadow-[3px_3px_0px_rgba(45,45,45,0.12)] md:text-8xl">
              404
            </p>
            <h1 className="mt-5 text-2xl font-black text-(--pc-ink)">这张票根没有找到</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-(--pc-slate)">
              页面可能已经被移走，或者链接的某一段写错了。回到首页重新出发吧。
            </p>
            <Button asChild size="lg" variant="primary" className="mt-7">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                返回首页
              </Link>
            </Button>
          </div>
          <span
            aria-hidden
            className="paper-ticket__notch paper-ticket__notch--left top-1/2 hidden md:block"
          />
          <span
            aria-hidden
            className="paper-ticket__notch paper-ticket__notch--right top-1/2 hidden md:block"
          />
        </div>
      </div>
    </div>
  );
}
