'use client';

import React, { useRef, useEffect } from 'react';

interface WheelPickerProps {
  items: number[];
  value: number;
  onChange: (val: number) => void;
  unit?: string;
  label?: string;
}

export const WheelPicker: React.FC<WheelPickerProps> = ({
  items,
  value,
  onChange,
  unit = '',
  label,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemHeight = 40;

  useEffect(() => {
    const index = items.indexOf(value);
    if (index !== -1 && containerRef.current) {
      containerRef.current.scrollTop = index * itemHeight;
    }
  }, [items, value]);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const scrollTop = containerRef.current.scrollTop;
    const index = Math.round(scrollTop / itemHeight);
    if (index >= 0 && index < items.length) {
      const selected = items[index];
      if (selected !== value) {
        onChange(selected);
      }
    }
  };

  return (
    <div className="flex flex-col items-center w-full">
      {label && (
        <span className="text-[10px] uppercase tracking-editorial text-aurel-muted mb-1.5">
          {label}
        </span>
      )}
      <div className="relative w-full h-[120px] rounded-xl bg-aurel-bg border border-aurel-border overflow-hidden">
        <div className="pointer-events-none absolute top-[40px] left-2 right-2 h-[40px] rounded-lg border border-aurel-gold/40 bg-aurel-gold/10 z-10" />

        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="h-full overflow-y-scroll wheel-container no-scrollbar relative z-20"
          style={{ paddingTop: `${itemHeight}px`, paddingBottom: `${itemHeight}px` }}
        >
          {items.map((item) => {
            const isSelected = item === value;
            return (
              <div
                key={item}
                onClick={() => {
                  onChange(item);
                  const index = items.indexOf(item);
                  if (containerRef.current) {
                    containerRef.current.scrollTo({
                      top: index * itemHeight,
                      behavior: 'smooth',
                    });
                  }
                }}
                style={{ height: `${itemHeight}px` }}
                className={`wheel-item flex items-center justify-center cursor-pointer transition-all tabular-figures ${
                  isSelected
                    ? 'font-serif text-lg text-aurel-gold font-semibold'
                    : 'text-xs text-aurel-muted/70'
                }`}
              >
                {item} {unit && <span className="text-[10px] ml-1 opacity-75">{unit}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
