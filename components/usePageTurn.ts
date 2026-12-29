import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { PaperTurn } from "./PaperTurn";

const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

function fold(progress: number, direction: number) {
  return `rotateY(${-direction * progress * 90}deg)`;
}

export function usePageTurn(
  page: number,
  count: number,
  go: (page: number) => void,
  blocked: boolean,
) {
  const area = useRef<HTMLElement>(null);
  const locked = useRef(false);
  const paper = useRef<PaperTurn | null>(null);
  const suppressClick = useRef(0);
  const position = useRef({ page, count, blocked });
  position.current = { page, count, blocked };

  function prepare(direction: number, drag = true) {
    const { page, count, blocked } = position.current;
    const next = page + direction;
    if (blocked || locked.current || next < 0 || next >= count) return null;
    const book = area.current?.querySelector<HTMLElement>(".page-book");
    const sheet = book?.querySelector<HTMLElement>(`[data-page="${page + 1}"]`);
    const below = book?.querySelector<HTMLElement>(`[data-page="${next + 1}"]`);
    if (!book || !sheet || !below) return null;

    locked.current = true;
    const prepared = { book, sheet, below, page, next, direction };
    if (drag && !reducedMotion()) setupFold(prepared);
    return prepared;
  }

  function setupFold({
    book,
    sheet,
    below,
    direction,
  }: {
    book: HTMLElement;
    sheet: HTMLElement;
    below: HTMLElement;
    direction: number;
  }) {
    below.hidden = false;
    below.dataset.sheet = "below";
    sheet.dataset.sheet = "turning";
    book.dataset.direction = direction === 1 ? "forward" : "back";
  }

  type Turn = NonNullable<ReturnType<typeof prepare>>;

  function preview(turn: Turn, progress: number) {
    if (!turn.sheet.dataset.sheet) return;
    turn.sheet.style.transform = fold(progress, turn.direction);
    turn.sheet.style.setProperty("--fold-shadow", String(progress * 0.48));
  }

  async function finish(turn: Turn, progress: number, commit: boolean) {
    const animation = turn.sheet.dataset.sheet
      ? turn.sheet.animate(
          [
            { transform: fold(progress, turn.direction) },
            { transform: fold(commit ? 1 : 0, turn.direction) },
          ],
          {
            duration: commit ? 320 + 320 * (1 - progress) : 280,
            easing: commit ? "cubic-bezier(.35,.07,.32,1)" : "ease-out",
            fill: "forwards",
          },
        )
      : null;
    try {
      await animation?.finished;
      const current = position.current;
      if (
        commit &&
        !current.blocked &&
        current.page === turn.page &&
        turn.next < current.count &&
        turn.sheet.isConnected &&
        turn.book.isConnected
      ) {
        flushSync(() => go(turn.next));
        if (turn.book.getBoundingClientRect().top < 0)
          turn.book.scrollIntoView({ block: "start", behavior: "instant" });
      }
    } finally {
      animation?.cancel();
      delete turn.book.dataset.direction;
      delete turn.sheet.dataset.sheet;
      if (turn.below.dataset.sheet) {
        turn.below.hidden = position.current.page !== turn.next;
        delete turn.below.dataset.sheet;
      }
      turn.sheet.style.removeProperty("transform");
      turn.sheet.style.removeProperty("--fold-shadow");
      locked.current = false;
    }
  }

  async function turn(direction: number) {
    const prepared = prepare(direction, false);
    if (!prepared) return;
    if (reducedMotion()) return finish(prepared, 0, true);
    const engine = (paper.current ??= new PaperTurn());
    let completed = false;
    try {
      completed = await engine.animate(prepared);
    } catch {
      engine.destroy();
      paper.current = null;
    }
    if (!completed && prepared.book.isConnected && prepared.sheet.isConnected) {
      engine.hide();
      setupFold(prepared);
    }
    try {
      await finish(prepared, 0, true);
    } finally {
      engine.hide();
    }
  }

  function beginDrag(prepared: Turn, corner: "top" | "bottom") {
    if (reducedMotion()) return null;
    const engine = (paper.current ??= new PaperTurn());
    const ready = engine.beginDrag(prepared, corner).catch(() => {
      engine.destroy();
      paper.current = null;
      return null;
    });
    return { engine, ready };
  }

  const handlers = useRef({
    prepare,
    preview,
    finish,
    turn,
    beginDrag,
    setupFold,
  });
  handlers.current = { prepare, preview, finish, turn, beginDrag, setupFold };

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let start: { x: number; y: number; id: number; mouse: boolean } | null =
      null;
    let drag: Turn | null = null;
    let progress = 0;
    let distance = 0;
    type PaperDrag = Awaited<ReturnType<PaperTurn["beginDrag"]>>;
    let paperDrag: ReturnType<typeof beginDrag> = null;
    let liveDrag: PaperDrag = null;

    function down(event: PointerEvent) {
      // A new press begins a separate interaction from the drag's trailing click.
      if (event.isPrimary && event.button === 0) suppressClick.current = 0;
      if (
        (event.pointerType !== "touch" && event.pointerType !== "mouse") ||
        event.button !== 0 ||
        (event.pointerType === "mouse" &&
          (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)) ||
        !event.isPrimary ||
        locked.current ||
        !(event.target instanceof Element) ||
        !event.target.closest(".page-book")
      )
        return;
      start = {
        x: event.clientX,
        y: event.clientY,
        id: event.pointerId,
        mouse: event.pointerType === "mouse",
      };
    }
    function move(event: PointerEvent) {
      if (!start || start.id !== event.pointerId) return;
      const x = start.x - event.clientX;
      const y = Math.abs(start.y - event.clientY);
      if (!drag) {
        if (y > 12 && y >= Math.abs(x)) {
          start = null;
          return;
        }
        if (Math.abs(x) < 12 || Math.abs(x) < y * 1.4) return;
        drag = handlers.current.prepare(Math.sign(x), false);
        if (!drag) {
          start = null;
          return;
        }
        el.setPointerCapture(event.pointerId);
        if (start.mouse) drag.book.dataset.mouseDrag = "";
        const book = drag.book.getBoundingClientRect();
        paperDrag = handlers.current.beginDrag(
          drag,
          start.y < book.top + book.height / 2 ? "top" : "bottom",
        );
        liveDrag = null;
        const prepared = drag;
        paperDrag?.ready.then((session) => {
          if (drag !== prepared) return;
          liveDrag = session;
          if (session) session.move(distance);
          else if (!reducedMotion()) {
            handlers.current.setupFold(prepared);
            handlers.current.preview(prepared, progress);
          }
        });
      }
      distance = Math.max(0, x * drag.direction);
      progress = Math.min(0.8, distance / (drag.book.clientWidth * 0.8));
      if (liveDrag) liveDrag.move(distance);
      else handlers.current.preview(drag, progress);
    }
    function release(event: PointerEvent, cancelled: boolean) {
      if (start?.id !== event.pointerId) return;
      start = null;
      if (!drag) return;
      const commit =
        !cancelled && distance >= Math.min(85, drag.book.clientWidth * 0.19);
      suppressClick.current = performance.now() + 350;
      const prepared = drag;
      delete prepared.book.dataset.mouseDrag;
      const gesture = paperDrag;
      const lastDistance = distance;
      const lastProgress = progress;
      drag = null;
      paperDrag = null;
      liveDrag = null;
      void (async () => {
        try {
          const session = await gesture?.ready;
          if (session) {
            session.move(lastDistance);
            await session.end(commit);
          }
        } finally {
          await handlers.current.finish(prepared, lastProgress, commit);
          gesture?.engine.hide();
        }
      })();
    }
    const up = (event: PointerEvent) => release(event, false);
    const cancel = (event: PointerEvent) => release(event, true);
    // Touch starts with implicit capture on the card. Ignore its bubbled
    // capture-loss event when the magazine takes over the same pointer.
    const lostCapture = (event: PointerEvent) => {
      if (event.target === el) cancel(event);
    };
    function preventNativeDrag(event: Event) {
      if (start?.mouse || drag) event.preventDefault();
    }
    function click(event: MouseEvent) {
      if (
        event.detail &&
        (locked.current || performance.now() < suppressClick.current) &&
        event.target instanceof Element &&
        event.target.closest(".page-book")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    // Treat the inertial tail of a trackpad swipe as the same gesture.
    let last = -Infinity,
      delta = 0,
      consumed = false;
    function wheel(event: WheelEvent) {
      if (!locked.current && !el.contains(event.target as Node)) return;
      if (
        event.ctrlKey ||
        event.metaKey ||
        Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.4
      )
        return;
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      if (now - last > 230) {
        delta = 0;
        consumed = false;
      }
      last = now;
      if (locked.current) consumed = true;
      if (consumed) return;
      delta +=
        event.deltaX *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerWidth : 1);
      if (Math.abs(delta) >= 70) {
        consumed = true;
        handlers.current.turn(Math.sign(delta));
      }
    }

    window.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    el.addEventListener("dragstart", preventNativeDrag);
    el.addEventListener("selectstart", preventNativeDrag);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("lostpointercapture", lostCapture);
    el.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      el.removeEventListener("dragstart", preventNativeDrag);
      el.removeEventListener("selectstart", preventNativeDrag);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("lostpointercapture", lostCapture);
      el.removeEventListener("click", click, true);
      paper.current?.destroy();
      paper.current = null;
    };
  }, []);

  return { area, turn };
}
