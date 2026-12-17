import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CARD_LAYOUT, readCardLayout, saveCardLayout, placeCard, moveCardBy, setCardOpen, slotAt, isSameSlot } from '../utils/invoiceCards';

// The nearest box that scrolls the form: the form's own pane on a wide
// screen, the page on a phone.
function scrollerOf(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return document.scrollingElement || document.documentElement;
}

export function useInvoiceCards() {
  const [layout, setLayout] = useState(readCardLayout);
  const update = useCallback((fn) => setLayout((prev) => {
    const next = fn(prev);
    if (next !== prev) saveCardLayout(next);
    return next;
  }), []);

  // Drag by the grip. Pointer capture keeps the moves coming to the grip; the
  // form scrolls by itself near its top and bottom edges.
  const [drag, setDrag] = useState(null); // { id, slot, active }
  const dragRef = useRef(null); // { id, startY, y, active, slot, el }
  const frame = useRef(0);

  const stop = useCallback((commit) => {
    const d = dragRef.current;
    cancelAnimationFrame(frame.current);
    dragRef.current = null;
    document.body.classList.remove('inv-card-drag-on');
    setDrag(null);
    if (commit && d?.active && d.slot !== null) update((l) => placeCard(l, d.id, d.slot));
  }, [update]);

  // Esc while dragging puts the card back.
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); stop(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dragging, stop]);
  // Leaving the screen mid-drag leaves nothing behind.
  useEffect(() => () => { cancelAnimationFrame(frame.current); document.body.classList.remove('inv-card-drag-on'); }, []);

  const tick = useCallback(function tick() {
    const d = dragRef.current;
    if (!d?.active) return;
    const box = scrollerOf(d.el);
    const isPage = box === document.scrollingElement || box === document.documentElement;
    const r = isPage ? { top: 0, bottom: window.innerHeight } : box.getBoundingClientRect();
    // The sticky button bar covers the top of the form.
    const top = Math.max(r.top, document.querySelector('.generator-toolbar')?.getBoundingClientRect().bottom || 0);
    const edge = 56;
    const speed = d.y < top + edge ? -Math.ceil((top + edge - d.y) / 4) : d.y > r.bottom - edge ? Math.ceil((d.y - (r.bottom - edge)) / 4) : 0;
    if (speed) box.scrollTop += Math.max(-24, Math.min(24, speed));
    const cards = [...document.querySelectorAll('[data-inv-card]')];
    const mids = cards.map((c) => { const b = c.getBoundingClientRect(); return b.top + b.height / 2; });
    const order = cards.map((c) => c.getAttribute('data-inv-card'));
    const slot = slotAt(mids, d.y);
    d.slot = isSameSlot(order, d.id, slot) ? null : slot;
    setDrag((cur) => (cur && (cur.slot !== d.slot || !cur.active) ? { ...cur, slot: d.slot, active: true } : cur));
    frame.current = requestAnimationFrame(tick);
  }, []);

  const gripProps = (id) => ({
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browser: drag still works over the grip */ }
      dragRef.current = { id, startY: e.clientY, y: e.clientY, active: false, slot: null, el: e.currentTarget };
      setDrag({ id, slot: null, active: false });
    },
    onPointerMove: (e) => {
      const d = dragRef.current;
      if (!d) return;
      d.y = e.clientY;
      if (!d.active && Math.abs(e.clientY - d.startY) > 4) {
        d.active = true;
        document.body.classList.add('inv-card-drag-on');
        frame.current = requestAnimationFrame(tick);
      }
    },
    onPointerUp: () => stop(true),
    onPointerCancel: () => stop(false),
  });

  return {
    order: layout.order,
    isOpen: (id) => !layout.closed.includes(id),
    toggle: (id) => update((l) => setCardOpen(l, id, l.closed.includes(id))),
    open: (id) => update((l) => (l.closed.includes(id) ? setCardOpen(l, id, true) : l)),
    move: (id, step) => update((l) => moveCardBy(l, id, step)),
    reset: () => update(() => DEFAULT_CARD_LAYOUT),
    drag,
    gripProps,
  };
}

