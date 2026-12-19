import { portraitSize, type Size } from "../shared/appearance";
import { composer } from "./composer-glow";

// Keep the React Native portrait mounted to preload frames and retain its
// state machine. Mirror the current frame in the web editor's own pane.
export function dockPortrait(
  anchor: unknown,
  preset: Size,
  activate: () => void,
  onDock: (img: HTMLImageElement | null) => void,
) {
  if (
    typeof HTMLElement === "undefined" ||
    !(anchor instanceof HTMLElement) ||
    typeof ResizeObserver === "undefined"
  )
    return;
  const footer = anchor;
  let release: (() => void) | undefined, current: HTMLElement | undefined;
  function sync() {
    if (current?.isConnected) return;
    release?.();
    release = undefined;
    current = undefined;
    const target = composer(footer);
    if (!target || target.root.closest('[data-testid="composer-fullscreen"]'))
      return;
    const { box, field } = target;
    let row = field.parentElement;
    while (row && row.parentElement !== box) row = row.parentElement;
    if (
      !row ||
      row.querySelector('button,[role="button"]') ||
      row.querySelector("[data-companion-portrait]") ||
      getComputedStyle(row).position === "static"
    )
      return;
    const editor = row;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.companionPortrait = "";
    button.style.cssText =
      "appearance:none;position:absolute;padding:0;margin:0;background:transparent;border:none;border-radius:50%;cursor:pointer;z-index:2;touch-action:manipulation";
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.style.cssText =
      "display:block;width:100%;height:100%;object-fit:contain;pointer-events:none";
    button.appendChild(img);
    const down = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    const click = (e: Event) => {
      down(e);
      activate();
    };
    button.addEventListener("mousedown", down);
    button.addEventListener("click", click);
    const savedZ = editor.style.zIndex,
      savedMargin = editor.style.marginRight,
      savedHeight = editor.style.minHeight;
    function layout() {
      const compact = box.clientWidth < 510;
      // Keep the feet clear of the toolbar. With a short prompt the head
      // can peek above the border unless the attachment tray needs that space.
      const toolbar = editor.nextElementSibling;
      const gap =
        toolbar && toolbar.tagName !== "CANVAS"
          ? toolbar.getBoundingClientRect().top -
            editor.getBoundingClientRect().bottom
          : 12;
      const room = editor.clientHeight + Math.max(0, Math.min(10, gap - 5));
      const tray = target?.root.querySelector(
        '[data-testid="composer-attachment-tray"]',
      );
      const size = Math.min(
        portraitSize(preset, compact),
        Math.max(40, box.clientWidth - 200),
        tray ? room + 10 : Infinity,
      );
      editor.style.marginRight = size + 5 + "px";
      editor.style.minHeight = (compact ? 30 : 36) + "px";
      button.style.width = button.style.height = size + "px";
      button.style.right = -(size + 4) + "px";
      button.style.top = Math.min(0, room - size) + "px";
    }
    editor.style.zIndex = "2";
    editor.appendChild(button);
    const observer = new ResizeObserver(layout);
    observer.observe(box);
    observer.observe(editor);
    const attachments = new MutationObserver(layout);
    attachments.observe(target.root, { childList: true, subtree: true });
    layout();
    current = button;
    onDock(img);
    release = () => {
      observer.disconnect();
      attachments.disconnect();
      button.remove();
      editor.style.zIndex = savedZ;
      editor.style.marginRight = savedMargin;
      editor.style.minHeight = savedHeight;
      onDock(null);
    };
  }
  sync();
  const retry = setInterval(sync, 1000);
  return () => {
    clearInterval(retry);
    release?.();
  };
}
