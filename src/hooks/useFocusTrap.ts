import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const trapStack: symbol[] = [];

/**
 * حيّز تركيز موحّد للنوافذ والأدراج:
 * - ينقل التركيز إلى داخل الحوار عند فتحه ويعيده إلى العنصر السابق عند إغلاقه.
 * - يحبس Tab/Shift+Tab داخل الحوار.
 * - يغلق الحوار بزر Escape عند تمرير onEscape.
 */
export function useFocusTrap<T extends HTMLElement>(
  active: boolean,
  containerRef: RefObject<T>,
  onEscape?: () => void,
  initialFocusSelector?: string,
) {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  const initialSelectorRef = useRef(initialFocusSelector);
  initialSelectorRef.current = initialFocusSelector;

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;
    const trapId = Symbol('focus-trap');
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const getFocusable = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) =>
          !el.hasAttribute('hidden') &&
          el.getAttribute('aria-hidden') !== 'true' &&
          el.getAttribute('tabindex') !== '-1' &&
          el.getClientRects().length > 0,
      );

    const selector = initialSelectorRef.current;
    const initial =
      (selector ? container.querySelector<HTMLElement>(selector) : null) || getFocusable()[0] || container;
    if (initial === container && !container.hasAttribute('tabindex')) {
      container.setAttribute('tabindex', '-1');
    }
    const focusTimer = window.setTimeout(() => {
      if (document.contains(initial)) initial.focus({ preventScroll: true });
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (trapStack[trapStack.length - 1] !== trapId) return;
      if (event.key === 'Escape') {
        if (onEscapeRef.current) {
          event.preventDefault();
          onEscapeRef.current();
        }
        return;
      }
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (!items.length) {
        event.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const activeEl = document.activeElement;
      if (event.shiftKey) {
        if (activeEl === first || !container.contains(activeEl)) {
          event.preventDefault();
          last.focus();
        }
      } else if (activeEl === last || !container.contains(activeEl)) {
        event.preventDefault();
        first.focus();
      }
    };

    trapStack.push(trapId);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      const index = trapStack.indexOf(trapId);
      if (index !== -1) trapStack.splice(index, 1);
      if (previous && document.contains(previous) && typeof previous.focus === 'function') {
        previous.focus({ preventScroll: true });
      }
    };
  }, [active, containerRef]);
}
