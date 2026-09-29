/** Horizontal scroll math for the mobile board (column row and column-nav chip row). Pure so it's
 * testable without mocking layout: pass the two elements' `left` from getBoundingClientRect(). */

const INSET = 16; // matches the row's p-4 / scroll-px-4

export function scrollOffsetFor(containerLeft: number, targetLeft: number, currentScrollLeft: number): number {
  return currentScrollLeft + (targetLeft - containerLeft) - INSET;
}

/** Share of `target`'s own width currently inside `container` — the same ratio an
 * IntersectionObserver would report, so a resync after a jump agrees with the observer. */
export function intersectionRatio(
  containerLeft: number,
  containerRight: number,
  targetLeft: number,
  targetRight: number,
): number {
  const overlap = Math.max(0, Math.min(containerRight, targetRight) - Math.max(containerLeft, targetLeft));
  const width = targetRight - targetLeft;
  return width > 0 ? overlap / width : 0;
}
