let lockCount = 0;
let restoreLock: (() => void) | null = null;

/** iOS-safe body scroll lock: pins the body with position:fixed and restores scrollY on release. Ref-counted. */
export function lockBodyScroll(): () => void {
  if (lockCount++ === 0) {
    const body = document.body;
    const scrollY = window.scrollY;
    const prev = { position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width, overflow: body.style.overflow };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    restoreLock = () => {
      Object.assign(body.style, prev);
      window.scrollTo(0, scrollY);
    };
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--lockCount === 0) {
      restoreLock?.();
      restoreLock = null;
    }
  };
}
