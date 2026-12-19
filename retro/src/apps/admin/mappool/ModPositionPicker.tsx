import { useState } from "react";

const POSITIONS = ["1", "2", "3", "4", "5", "6"];

/** MOD 位选择：1~6 快捷按钮 + 自定义位号。值为空表示不设位号。 */
export default function ModPositionPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const custom = value !== "" && !POSITIONS.includes(value);
  const [customMode, setCustomMode] = useState(custom);
  const isCustom = customMode || custom;

  return (
    <div className="mp-pospicker">
      {POSITIONS.map((pos) => (
        <button
          key={pos}
          type="button"
          className={`mp-posbtn${!isCustom && value === pos ? " is-active" : ""}`}
          title={`MOD 位 ${pos}`}
          onClick={() => {
            setCustomMode(false);
            onChange(value === pos ? "" : pos);
          }}
        >
          {pos}
        </button>
      ))}
      <button
        type="button"
        className={`mp-posbtn${isCustom ? " is-active" : ""}`}
        title="自定义位号"
        onClick={() => {
          if (isCustom) return;
          setCustomMode(true);
          onChange("");
        }}
      >
        +
      </button>
      {isCustom && (
        <input
          className="xp-input mp-pos-input"
          type="number"
          min={1}
          step={1}
          placeholder="位号"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}
