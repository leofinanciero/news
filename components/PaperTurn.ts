import type { PageFlip } from "page-flip";

type Sheets = {
  book: HTMLElement;
  sheet: HTMLElement;
  below: HTMLElement;
  direction: number;
};

function copySheet(original: HTMLElement) {
  const copy = original.cloneNode(true) as HTMLElement;
  copy.hidden = false;
  copy.removeAttribute("data-page");
  copy.removeAttribute("data-sheet");
  copy.removeAttribute("style");
  copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  return copy;
}

export class PaperTurn {
  private host?: HTMLElement;
  private flip?: PageFlip;
  private complete?: () => void;
  private disposed = false;

  private async load({ book, sheet, below, direction }: Sheets) {
    const { PageFlip } = await import("page-flip");
    if (this.disposed || !book.isConnected || !sheet.isConnected) return null;
    const width = book.clientWidth;
    const height = book.clientHeight;
    if (!width || !height) return null;

    const forward = direction > 0;
    const start = forward ? 0 : 1;
    const target = 1 - start;
    const pages = (forward ? [sheet, below] : [below, sheet]).map(copySheet);
    if (!this.host) {
      this.host = document.createElement("div");
      this.host.className = "paper-turn";
      this.host.inert = true;
      this.host.setAttribute("aria-hidden", "true");
    }
    const host = this.host;
    book.append(host);

    if (!this.flip) {
      this.flip = new PageFlip(host, {
        width,
        height,
        size: "fixed",
        usePortrait: true,
        autoSize: false,
        showCover: false,
        useMouseEvents: false,
        flippingTime: 850,
        maxShadowOpacity: 0.52,
      });
      const initialFlip = this.flip;
      await new Promise<void>((resolve) => {
        initialFlip.on("init", () => {
          initialFlip.off("init");
          resolve();
        });
        initialFlip.loadFromHTML(pages);
      });
      if (this.disposed) return null;
    } else {
      const settings = this.flip.getSettings();
      settings.width = width;
      settings.height = height;
      host.style.minWidth = width + "px";
      host.style.minHeight = height + "px";
      this.flip.updateFromHtml(pages);
      this.flip.update();
    }
    const flip = this.flip;
    flip.turnToPage(start);

    return { flip, forward, start, target, width, height };
  }

  private settle(flip: PageFlip, target: number, start: () => void) {
    return new Promise<boolean>((resolve) => {
      const done = () => {
        clearTimeout(timeout);
        flip.off("changeState");
        this.complete = undefined;
        resolve(!this.disposed && flip.getCurrentPageIndex() === target);
      };
      const timeout = setTimeout(done, 1400);
      this.complete = done;
      flip.on("changeState", ({ data }) => {
        if (data === "read" && flip.getCurrentPageIndex() === target) done();
      });
      start();
    });
  }

  async animate(sheets: Sheets) {
    const turn = await this.load(sheets);
    if (!turn) return false;
    return this.settle(turn.flip, turn.target, () => {
      if (turn.forward) turn.flip.flipNext("bottom");
      else turn.flip.flipPrev("bottom");
    });
  }

  async beginDrag(sheets: Sheets, corner: "top" | "bottom") {
    const turn = await this.load(sheets);
    if (!turn) return null;
    const { flip, forward, width, height, start, target } = turn;
    const controller = flip.getFlipController();
    const y = corner === "top" ? 2 : height - 2;
    function foldAt(pageX: number) {
      // In portrait mode the spine sits at the left edge.
      controller.fold({ x: forward ? pageX : -pageX, y });
    }
    foldAt(width - 2);
    return {
      move(distance: number) {
        const threshold = Math.min(85, width * 0.19);
        const remaining = width * (1 - distance / threshold);
        foldAt(Math.max(-width + 2, Math.min(width - 2, remaining)));
      },
      end: (commit: boolean) =>
        this.settle(flip, commit ? target : start, () => {
          // StPageFlip decides whether to complete based on the side of its spine.
          const x = controller.getCalculation()?.getPosition().x;
          if (x === undefined || (commit ? x > 0 : x <= 0))
            foldAt(commit ? -2 : 2);
          controller.stopMove();
        }),
    };
  }

  hide() {
    this.host?.remove();
  }

  destroy() {
    this.disposed = true;
    this.complete?.();
    this.flip?.destroy();
  }
}
