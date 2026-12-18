"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; count?: number };
type Group = { label?: string; options: Option[] };

export function SearchFilterMenu({ label, icon: Icon, value, groups, onChange }: {
  label: string;
  icon: LucideIcon;
  value: string;
  groups: Group[];
  onChange: (value: string) => void;
}) {
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ text: "", time: 0 });
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const open = position !== null;
  const selected = groups.flatMap((group) => group.options).find((option) => option.value === value);

  useLayoutEffect(() => {
    if (!open) return;
    const option = menu.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      ?? menu.current?.querySelector<HTMLButtonElement>('[role="option"]');
    option?.focus({ preventScroll: true });
    option?.scrollIntoView({ block: "nearest" });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setPosition(null);
    };
    const collapse = () => {
      setPosition(null);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    window.addEventListener("resize", collapse);
    window.addEventListener("scroll", collapse, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      window.removeEventListener("resize", collapse);
      window.removeEventListener("scroll", collapse);
    };
  }, [open]);

  function show() {
    const anchor = trigger.current?.getBoundingClientRect();
    if (!anchor) return;
    const width = Math.min(280, document.documentElement.clientWidth - 24);
    const below = window.innerHeight - anchor.bottom - 16;
    const above = anchor.top - 16;
    const opensUpward = below < 280 && above > below;
    typeahead.current = { text: "", time: 0 };
    setPosition({
      width,
      left: Math.max(12, Math.min(anchor.left, document.documentElement.clientWidth - width - 12)),
      maxHeight: Math.min(360, opensUpward ? above : below),
      ...(opensUpward ? { bottom: window.innerHeight - anchor.top + 6 } : { top: anchor.bottom + 6 }),
    });
  }

  function close() {
    setPosition(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    const options = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    switch (event.key) {
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      case "ArrowDown":
        next = options[Math.min(options.length - 1, index + 1)];
        break;
      case "ArrowUp":
        next = options[Math.max(0, index - 1)];
        break;
      case "Home":
        next = options[0];
        break;
      case "End":
        next = options.at(-1);
        break;
      default: {
        if (event.key.length !== 1 || event.key === " " || event.ctrlKey || event.metaKey || event.altKey) return;
        const time = Date.now();
        const key = event.key.toLocaleLowerCase();
        const prefix = time - typeahead.current.time < 600 ? typeahead.current.text + key : key;
        const ordered = [...options.slice(index + 1), ...options.slice(0, index + 1)];
        next = ordered.find((option) => option.dataset.label?.startsWith(prefix));
        typeahead.current = { text: next ? prefix : key, time };
        next ??= ordered.find((option) => option.dataset.label?.startsWith(key));
      }
    }
    event.preventDefault();
    next?.focus();
  }

  return (
    <div ref={root} className="min-w-0 max-w-full">
      <button ref={trigger} type="button" aria-haspopup="listbox" aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label + ": " + (selected?.label ?? "")}
        onClick={() => { if (open) close(); else show(); }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            close();
          }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) show();
          }
        }}
        className={cn("inline-flex h-10 max-w-[min(17rem,85vw)] items-center gap-2.5 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium text-heading transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          value && "border-accent-border bg-accent-subtle",
          open && "border-accent bg-card")}>
        <Icon size={15} aria-hidden="true" className="shrink-0 text-accent" />
        <span className="truncate">{selected?.label}</span>
        <ChevronDown size={15} aria-hidden="true" className={cn("ml-0.5 shrink-0 text-fg/70 motion-safe:transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div ref={menu} id={menuId} role="listbox" aria-label={label} style={position} onKeyDown={handleKeys}
          className="fixed z-40 overflow-y-auto overscroll-contain rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,.38)]">
          {groups.map((group) => group.options.length > 0 && (
            <div key={group.label ?? "all"} role="group" aria-label={group.label}>
              {group.label && <div aria-hidden="true" className="mx-1 mb-0.5 mt-1 border-t border-line px-2 pb-1 pt-2 text-xs font-semibold text-fg/70">{group.label}</div>}
              {group.options.map((option) => {
                const active = option.value === value;
                return (
                  <button key={option.value} type="button" role="option" aria-selected={active} tabIndex={-1}
                    data-label={option.label.toLocaleLowerCase()}
                    onClick={() => { close(); onChange(option.value); }}
                    className={cn("flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-heading outline-none hover:bg-card focus:bg-card focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent",
                      active && "bg-accent-subtle font-semibold")}>
                    <span className="grid size-4 shrink-0 place-items-center text-accent">{active && <Check size={14} aria-hidden="true" />}</span>
                    <span className="min-w-0 flex-1 truncate" title={option.label}>{option.label}</span>
                    {option.count !== undefined && <span className="shrink-0 rounded bg-card px-1.5 py-0.5 font-mono text-[11px] font-normal tabular-nums text-fg/75" aria-label={option.count + " files"}>{option.count}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
