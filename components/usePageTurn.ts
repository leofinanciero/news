import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";

export function usePageTurn(
  page: number,
  count: number,
  go: (page: number) => void,
  blocked: boolean,
) {
  const area = useRef<HTMLElement>(null);
  const locked = useRef(false);
  const suppressClick = useRef(0);
  const position = useRef({ page, count, blocked });
  position.current = { page, count, blocked };

  async function turn(direction: number) {
    const { page, count, blocked } = position.current;
    const next = page + direction;
    const el = area.current;
    if (!el || blocked || locked.current || next < 0 || next >= count) return;
    locked.current = true;
    const root = document.documentElement;
    const update = () => {
      if (!el.isConnected) return;
      const top = el.getBoundingClientRect().top;
      flushSync(() => go(next));
      if (top < 0) el.scrollIntoView({ block: "start", behavior: "instant" });
    };
    try {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        update();
        return;
      }
      if (document.startViewTransition) {
        root.dataset.turn = direction > 0 ? "forward" : "back";
        const transition = document.startViewTransition(update);
        await transition.finished;
      } else {
        const move = (out: boolean) => {
          const angle = direction * (out ? -1 : 1);
          const frame = {
            transform:
              "perspective(1600px) translateX(" +
              angle * 58 +
              "%) rotateY(" +
              angle * 65 +
              "deg)",
            opacity: 0,
          };
          const flat = { transform: "none", opacity: 1 };
          return (el.parentElement ?? el).animate(
            out ? [flat, frame] : [frame, flat],
            {
              duration: 280,
              easing: out ? "ease-in" : "ease-out",
            },
          ).finished;
        };
        await move(true);
        update();
        await move(false);
      }
    } finally {
      delete root.dataset.turn;
      locked.current = false;
    }
  }
  const latest = useRef(turn);
  latest.current = turn;
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let start: { x: number; y: number; id: number } | null = null;
    function down(e: PointerEvent) {
      if (e.pointerType !== "touch") return;
      start = e.isPrimary
        ? { x: e.clientX, y: e.clientY, id: e.pointerId }
        : null;
    }
    function cancel() {
      start = null;
    }
    function move(e: PointerEvent) {
      if (!start || start.id !== e.pointerId) return;
      const x = Math.abs(e.clientX - start.x),
        y = Math.abs(e.clientY - start.y);
      if (y > 12 && y > x) cancel();
    }
    function up(e: PointerEvent) {
      if (!start || start.id !== e.pointerId) return;
      const x = start.x - e.clientX,
        y = start.y - e.clientY;
      cancel();
      if (
        Math.abs(x) < Math.min(80, innerWidth * 0.13) ||
        Math.abs(x) < Math.abs(y) * 1.45
      )
        return;
      suppressClick.current = performance.now() + 350;
      void latest.current(Math.sign(x));
    }
    function click(e: MouseEvent) {
      if (e.detail && performance.now() < suppressClick.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    // Keep the inertial tail of a trackpad swipe in the same gesture.
    let last = -Infinity,
      delta = 0,
      consumed = false;
    function wheel(e: WheelEvent) {
      if (!locked.current && !el?.contains(e.target as Node)) return;
      if (
        e.ctrlKey ||
        e.metaKey ||
        Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.4
      )
        return;
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      if (now - last > 230) {
        delta = 0;
        consumed = false;
      }
      last = now;
      if (locked.current) consumed = true;
      if (consumed) return;
      delta +=
        e.deltaX *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerWidth : 1);
      if (Math.abs(delta) >= 70) {
        consumed = true;
        void latest.current(Math.sign(delta));
      }
    }
    window.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("pointerup", up);
    el.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("click", click, true);
    };
  }, []);
  return { area, turn };
}
