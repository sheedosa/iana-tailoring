import { useEffect, useRef, type RefObject } from "react";

/** What the menu and the filter sheet need while open: the page behind stays still (html.locked), the phone's Back
    closes the sheet instead of leaving the page (one history entry, taken out again when it is closed another way),
    Escape closes it, Tab stays inside it, and focus goes back to the button that opened it.
    `close` is called once the history has settled on the page again, so it may navigate. */
export function useSheet(open: boolean, close: () => void, id: string, box: RefObject<HTMLElement | null>) {
  const closeRef = useRef(close);
  closeRef.current = close;
  const pushed = useRef(false);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const opener = document.activeElement as HTMLElement | null;
    const gap = window.innerWidth - root.clientWidth;
    root.classList.add("locked");
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;

    // One history entry for the open sheet. It copies the router's own state, so the router sees the same page.
    window.history.pushState({ ...window.history.state, sheet: id }, "");
    pushed.current = true;
    const onPop = () => { if (!pushed.current) return; pushed.current = false; closeRef.current(); };
    window.addEventListener("popstate", onPop);

    const focusables = () => [...(box.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])') ?? [])].filter((el) => el.offsetParent !== null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); shut(); return; }
      if (e.key !== "Tab") return;
      const f = focusables(); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(() => (box.current?.querySelector<HTMLElement>("[data-autofocus]") ?? focusables()[0])?.focus());

    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("keydown", onKey);
      root.classList.remove("locked");
      document.body.style.paddingRight = "";
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [open, id, box]);

  /** Close from a button, Escape or a tap outside: step back out of the sheet's history entry, then close. */
  const shut = () => {
    if (pushed.current && (window.history.state as { sheet?: string } | null)?.sheet === id) window.history.back();
    else { pushed.current = false; closeRef.current(); }
  };
  /** A link inside the sheet that leaves the page replaces the sheet's entry: no step back needed. */
  const leave = () => { pushed.current = false; closeRef.current(); };
  return { shut, leave };
}
