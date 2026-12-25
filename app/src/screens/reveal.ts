/**
 * Moves keyboard and screen-reader focus to something new and brings it into view.
 * Some phones and embedded pages do not scroll when focus moves, so it scrolls separately.
 */
export function reveal(element: HTMLElement | null | undefined) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: 'nearest' });
}
