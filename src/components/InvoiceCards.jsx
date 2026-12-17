// v1.10.86 - New Invoice: each card opens and closes from its header and,
// while closed, says in one line what is in it ("Tax Invoice · Goods").
// A card moves by dragging its grip (mouse or finger; a blue line shows where
// it lands) or with Move up / Move down in its ⋯ menu. Only the screen
// changes: never the invoice, its numbers or the PDF. Requested by the
// maintainer (15 Nov 2026): "add accordion in this page ... the user can drag
// anything to top or bottom".
import { useRef } from 'react';
import { ChevronDown, GripVertical, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import ActionsMenu from './ActionsMenu';
import { toast } from './toastApi';


// One card. `cards` is what useInvoiceCards returned; `summary` is shown while
// the card is closed. A closed card's form is not drawn at all.
export function InvoiceCard({ id, title, help, summary, cards, children }) {
  const open = cards.isOpen(id);
  const at = cards.order.indexOf(id);
  const last = cards.order.length - 1;
  const { drag } = cards;
  const box = useRef(null);
  const bodyId = `inv-card-body-${id}`;
  const cls = ['glass-panel', 'inv-card', open && 'inv-card-open', at === 0 && 'inv-card-first',
    drag?.active && drag.id === id && 'inv-card-held',
    drag?.active && drag.slot === at && 'inv-card-drop-before',
    drag?.active && drag.slot === last + 1 && at === last && 'inv-card-drop-after'].filter(Boolean).join(' ');
  // A click anywhere on the header opens or closes the card, except on its
  // own buttons (help, ⋯) and the grip.
  const onHeadClick = (e) => {
    if (e.target.closest('.inv-card-grip, a, input, select, label') || (e.target.closest('button') && !e.target.closest('.inv-card-toggle'))) return;
    cards.toggle(id);
  };
  // After Move up / down the card stays in sight.
  const moveBy = (step) => { cards.move(id, step); requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })); };
  return (
    <section ref={box} data-inv-card={id} className={cls}>
      <div className="inv-card-head" onClick={onHeadClick}>
        <h3 className="section-title inv-card-title">
          <button type="button" className="inv-card-toggle" aria-expanded={open} aria-controls={open ? bodyId : undefined}
            title={open ? `Close ${title}` : `Open ${title}`}>{title}</button>
          {help}
        </h3>
        {!open && summary ? <span className="inv-card-summary" title={summary}>{summary}</span> : <span className="inv-card-space" />}
        <span className="inv-card-tools">
          <span className="inv-card-grip" aria-hidden="true" title={`Drag to move ${title} up or down`} {...cards.gripProps(id)}>
            <GripVertical size={16} />
          </span>
          <ActionsMenu label={`Move ${title}`} items={[
            { label: 'Move up', icon: ArrowUp, onClick: () => moveBy(-1), hidden: at === 0 },
            { label: 'Move down', icon: ArrowDown, onClick: () => moveBy(1), hidden: at === last },
            { label: 'Reset layout', icon: RotateCcw, title: 'The usual order, every card open',
              onClick: () => { cards.reset(); toast('Layout reset: the usual order, every card open.', 'success'); } },
          ]} />
          <ChevronDown size={18} className="inv-card-chevron" aria-hidden="true" />
        </span>
      </div>
      {open && <div id={bodyId} className="inv-card-body">{children}</div>}
    </section>
  );
}
