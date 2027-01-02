export const REVEAL_EVENT = 'wms:reveal';

let timer: ReturnType<typeof setInterval> | undefined;

/** Scrolls to a row and outlines it for a moment, waiting for its page to load first. */
export function revealRow(id: string) {
  clearInterval(timer);
  window.dispatchEvent(new CustomEvent(REVEAL_EVENT, { detail: id }));
  const until = Date.now() + 8000;
  timer = setInterval(() => {
    const row = document.getElementById(id);
    if (!row) {
      if (Date.now() > until) clearInterval(timer);
      return;
    }
    clearInterval(timer);
    row.scrollIntoView({ block: 'center' });
    row.tabIndex = -1;
    row.focus({ preventScroll: true });
    row.setAttribute('data-found', '');
    setTimeout(() => row.removeAttribute('data-found'), 3000);
  }, 100);
}
