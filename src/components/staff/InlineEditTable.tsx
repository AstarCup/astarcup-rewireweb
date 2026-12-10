import type { ReactNode } from "react";
import { PaperTable, Thead, Th } from "@/components/paper/table";

/** 带统一表头的编辑表格（表体行由各页面自行渲染，保持字段与操作按钮原样） */
export function InlineEditTable({
  minWidth,
  headers,
  children,
  className,
}: {
  minWidth: number;
  headers: { label: ReactNode; className?: string }[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <PaperTable minWidth={minWidth} className={className}>
      <Thead>
        <tr>
          {headers.map((h, i) => (
            <Th key={i} className={h.className}>
              {h.label}
            </Th>
          ))}
        </tr>
      </Thead>
      <tbody>{children}</tbody>
    </PaperTable>
  );
}
