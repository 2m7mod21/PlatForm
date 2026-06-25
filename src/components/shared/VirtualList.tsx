"use client";

import React from "react";
// @ts-ignore
import { FixedSizeList as List } from "react-window";
// @ts-ignore
import AutoSizer from "react-virtualized-auto-sizer";

type VirtualListProps<T> = {
  items: T[];
  height?: number | string;
  itemSize: number;
  renderItem: (props: { data: T; index: number; style: React.CSSProperties }) => React.ReactNode;
  className?: string;
};

/**
 * A reusable virtualized list component using react-window.
 * Note: Requires 'react-virtualized-auto-sizer' to be installed for responsive heights,
 * but for now we'll implement a simpler version or assume fixed dimensions if preferred.
 * Since we want PageSpeed 90+, virtualization is key.
 */
export function VirtualList<T>({ items, height = 600, itemSize, renderItem, className }: VirtualListProps<T>) {
  const Row = ({ index, style }: { index: number; style: React.CSSProperties }) => {
    return <div style={style}>{renderItem({ data: items[index], index, style })}</div>;
  };

  return (
    <div style={{ height: height, width: "100%" }} className={className}>
      {/* @ts-ignore */}
      <AutoSizer>
        {({ height: autoHeight, width: autoWidth }: { height: number; width: number }) => (
          <List
            height={autoHeight}
            itemCount={items.length}
            itemSize={itemSize}
            width={autoWidth}
          >
            {Row}
          </List>
        )}
      </AutoSizer>
    </div>
  );
}
