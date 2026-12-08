import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** MOD 位的常用值（1~6），超出的位号点「＋」后在组内手填 */
const POSITION_PRESETS = ["1", "2", "3", "4", "5", "6"];

/**
 * MOD 位单选：1~6 按钮组 + 「＋」自定义输入（输入框嵌在按钮组内，始终单行）。
 * 受控组件，值为字符串，空串表示不设位号。再次点击已选中的按钮可取消。
 */
export default function ModPositionPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  // 当前值不在预设里（如 7）时自动进入自定义模式
  const [customMode, setCustomMode] = useState(
    () => value !== "" && !POSITION_PRESETS.includes(value),
  );
  const isCustom = customMode || (value !== "" && !POSITION_PRESETS.includes(value));

  const pick = (p: string) => {
    setCustomMode(false);
    onChange(value === p ? "" : p); // toggle：再点一次取消
  };

  const toggleCustom = () => {
    if (isCustom) {
      inputRef.current?.focus();
      return;
    }
    setCustomMode(true);
    onChange("");
  };

  const btnClass = (active: boolean) =>
    cn(
      "grid h-8 w-8 place-items-center rounded-lg text-sm font-bold transition-colors",
      active
        ? "bg-pc-blue text-pc-cream shadow-[2px_2px_0px_rgba(0,0,0,0.08)]"
        : "text-(--pc-slate) hover:bg-(--pc-paper) hover:text-(--pc-ink)",
    );

  return (
    <div className="inline-flex min-w-0 items-center gap-1 rounded-xl border-2 border-(--pc-border) bg-(--pc-white) p-1">
      {POSITION_PRESETS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => pick(p)}
          title={`MOD 位 ${p}`}
          className={btnClass(!customMode && value === p)}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        onClick={toggleCustom}
        title="自定义位号"
        className={btnClass(isCustom)}
      >
        +
      </button>
      {isCustom && (
        <Input
          ref={inputRef}
          type="number"
          min="1"
          step="1"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="位号"
          className="h-8 w-14 shrink-0 border-0 bg-transparent px-1 py-0 text-center text-sm font-bold text-(--pc-ink) shadow-none outline-none focus:border-0 focus:shadow-none focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      )}
    </div>
  );
}
