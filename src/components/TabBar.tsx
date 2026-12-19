'use client';
import type { LucideIcon } from 'lucide-react';

export interface TabDef<T extends string> { key: T; label: string; Icon?: LucideIcon }

export function TabBar<T extends string>({
  tabs, value, onChange, className = '', iconOnly = false,
}: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; className?: string; iconOnly?: boolean }) {
  return (
    <div role="tablist" className={`flex border-b border-white/10 ${className}`}>
      {tabs.map(({ key, label, Icon }) => {
        const active = value === key;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={active}
            aria-label={label}
            title={label}
            onClick={() => onChange(key)}
            className={`relative flex min-w-0 flex-1 items-center justify-center transition-colors hover:bg-white/5 ${iconOnly ? 'py-3.5' : 'px-1 py-3.5 text-[13px] font-bold min-[380px]:text-[15px]'} ${active ? 'text-white' : 'text-white/45'}`}
          >
            {iconOnly && Icon ? (
              <>
                <Icon size={22} strokeWidth={active ? 2.5 : 2} />
                {active && <span className="absolute bottom-0 left-1/2 h-[3px] w-14 -translate-x-1/2 rounded-full bg-white" />}
              </>
            ) : (
              <span className="relative max-w-full truncate">
                {label}
                {active && <span className="absolute -bottom-3.5 left-0 right-0 h-1 rounded-full bg-white" />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}