/**
 * Resets scroll offsets immediately to top (y = 0) across window,
 * document root, and any internal scrollable containers.
 */
export function resetScrollTop(containers?: Array<HTMLElement | null>): void {
  if (typeof window === "undefined") return;

  const performReset = () => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }

    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
    }

    const tracked = document.querySelectorAll<HTMLElement>(
      "main, [data-scroll-container]"
    );
    tracked.forEach((el) => {
      el.scrollTop = 0;
      el.scrollLeft = 0;
    });

    if (containers) {
      containers.forEach((el) => {
        if (el) {
          el.scrollTop = 0;
          el.scrollLeft = 0;
        }
      });
    }
  };

  performReset();
  requestAnimationFrame(performReset);
}
