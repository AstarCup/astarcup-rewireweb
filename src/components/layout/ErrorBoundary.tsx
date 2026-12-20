import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * 根级兜底：渲染异常或懒加载 chunk 失败时，避免整页白屏。
 * 这里不依赖 Router / AppProvider，确保它们本身出错时也能显示。
 */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: unknown) {
    console.error("AstarCup 页面渲染失败", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="paper-texture grid min-h-dvh place-items-center bg-(--pc-paper) px-4 py-12">
        <section className="paper-ticket mx-auto w-full max-w-xl p-8 text-center md:p-10">
          <span className="paper-kicker mb-3">PAGE ERROR</span>
          <h1 className="font-display text-3xl font-black text-(--pc-ink)">这张纸片折坏了</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-(--pc-slate)">
            页面加载遇到了一点问题，可以重新加载试试；如果仍然失败，请返回首页后再进入。
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="stamp-button stamp-button--primary h-10 px-5 text-sm font-bold text-pc-cream"
            >
              重新加载
            </button>
            <a
              href="/"
              className="stamp-button stamp-button--outline inline-flex h-10 items-center px-5 text-sm font-bold text-(--pc-ink)"
            >
              返回首页
            </a>
          </div>
        </section>
      </main>
    );
  }
}
