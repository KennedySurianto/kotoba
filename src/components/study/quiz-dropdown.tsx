"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

type DropdownOption = { value: string; label: string; lang: string };
type OpenList = { activeIndex: number; opensUp: boolean; maxHeight: number };

export function QuizDropdown({ id, labelId, value, options, placeholder, onChange, correct }: {
  id: string;
  labelId: string;
  value: string;
  options: DropdownOption[];
  placeholder: string;
  onChange: (value: string) => void;
  correct?: boolean;
}) {
  const [menu, setMenu] = useState<OpenList | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef({ text: "", time: 0 });
  const listId = `${id}-options`;
  const valueId = `${id}-value`;
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];
  const activeIndex = menu?.activeIndex ?? -1;
  const open = menu !== null && correct === undefined;

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setMenu(null);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const panel = list.current;
    const option = panel?.children.item(activeIndex);
    if (!panel || !(option instanceof HTMLElement)) return;
    if (option.offsetTop < panel.scrollTop) panel.scrollTop = option.offsetTop;
    const bottom = option.offsetTop + option.offsetHeight;
    if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
  }, [open, activeIndex]);

  function show(index: number) {
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds) return;
    const maxHeight = 230;
    const spaceAbove = bounds.top - 10;
    const spaceBelow = window.innerHeight - bounds.bottom - 10;
    const opensUp = spaceBelow < Math.min(maxHeight, 43 * options.length + 2) && spaceAbove > spaceBelow;
    setMenu({ activeIndex: index, opensUp, maxHeight: Math.max(42, Math.min(maxHeight, opensUp ? spaceAbove : spaceBelow)) });
  }

  function moveTo(index: number) {
    if (menu) setMenu({ ...menu, activeIndex: index });
    else show(index);
  }

  function choose(index: number) {
    const option = options[index];
    if (option) onChange(option.value);
    setMenu(null);
    search.current.text = "";
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.nativeEvent.isComposing) return;
    const lastIndex = options.length - 1;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const firstIndex = selectedIndex >= 0 ? selectedIndex : direction === 1 ? 0 : lastIndex;
        moveTo(open && activeIndex >= 0 ? Math.max(0, Math.min(lastIndex, activeIndex + direction)) : firstIndex);
        return;
      }
      case "Home":
      case "End":
        event.preventDefault();
        moveTo(event.key === "Home" ? 0 : lastIndex);
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        if (open) choose(activeIndex);
        else show(selectedIndex);
        return;
      case "Escape":
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          setMenu(null);
          search.current.text = "";
        }
        return;
      case "Tab":
        if (open) choose(activeIndex);
        return;
    }

    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
    const character = event.key.normalize("NFKC").toLowerCase();
    const previous = event.timeStamp - search.current.time < 600 ? search.current.text : "";
    const query = previous === character ? character : previous + character;
    search.current = { text: query, time: event.timeStamp };

    const start = previous === character ? activeIndex + 1 : 0;
    const matches = (option: DropdownOption) => option.label.normalize("NFKC").toLowerCase().startsWith(query);
    const next = options.findIndex((option, index) => index >= start && matches(option));
    const match = next < 0 ? options.findIndex(matches) : next;
    if (match >= 0) {
      event.preventDefault();
      moveTo(match);
    }
  }

  return (
    <div className="quiz-dropdown" ref={wrapper} data-open={open} data-side={menu?.opensUp ? "above" : "below"}>
      <button type="button" role="combobox" id={id} ref={trigger} className="quiz-dropdown-trigger"
        aria-labelledby={labelId} aria-describedby={valueId} aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        aria-invalid={correct === false || undefined} disabled={correct !== undefined}
        data-result={correct === undefined ? undefined : correct ? "correct" : "incorrect"}
        onClick={() => {
          search.current.text = "";
          if (open) setMenu(null);
          else {
            trigger.current?.focus({ preventScroll: true });
            show(selectedIndex);
          }
        }}
        onBlur={() => setMenu(null)} onKeyDown={handleKeyDown}>
        <span id={valueId} lang={selected?.lang ?? "en"} data-placeholder={!selected}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={listId} role="listbox" aria-labelledby={labelId} className="quiz-dropdown-list" ref={list}
        hidden={!open} style={menu ? { maxHeight: menu.maxHeight } : undefined} data-lenis-prevent>
        {options.map((option, index) => (
          <div role="option" id={`${listId}-${index}`} key={option.value} lang={option.lang}
            aria-selected={index === selectedIndex} data-active={index === activeIndex}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              choose(index);
              trigger.current?.focus({ preventScroll: true });
            }}>
            <span>{option.label}</span>
            {index === selectedIndex && <Check size={15} aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}
