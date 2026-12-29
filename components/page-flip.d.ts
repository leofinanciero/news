declare module "page-flip" {
  type PaperSettings = {
    width: number;
    height: number;
    size: "fixed";
    usePortrait: boolean;
    autoSize: boolean;
    showCover: boolean;
    useMouseEvents: boolean;
    flippingTime: number;
    maxShadowOpacity: number;
  };

  export class PageFlip {
    constructor(element: HTMLElement, settings: PaperSettings);
    loadFromHTML(pages: HTMLElement[]): void;
    updateFromHtml(pages: HTMLElement[]): void;
    getSettings(): PaperSettings;
    update(): void;
    turnToPage(index: number): void;
    getCurrentPageIndex(): number;
    getFlipController(): {
      fold(point: { x: number; y: number }): void;
      stopMove(): void;
      getCalculation(): { getPosition(): { x: number; y: number } } | null;
    };
    flipNext(corner: "top" | "bottom"): void;
    flipPrev(corner: "top" | "bottom"): void;
    on(event: "changeState", listener: (event: { data: string }) => void): void;
    on(event: "init", listener: () => void): void;
    off(event: "changeState" | "init"): void;
    destroy(): void;
  }
}
