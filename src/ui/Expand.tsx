import { useId, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

/** Zeile, die nur das Wichtigste zeigt; Antippen klappt die selteneren Aktionen auf. */
export function Expand({ head, before, side, arrow, className = '', children }: {
  head: ReactNode; before?: ReactNode; side?: ReactNode; arrow?: boolean; className?: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`xrow ${className}`}>
      <div className="xline">
        {before}
        <button className="xhead" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
          <span className="grow">{head}</span>
          {arrow && <Icon name={open ? 'up' : 'down'} />}
        </button>
        {side}
      </div>
      {open && <div className="actions xbody" id={id}>{children}</div>}
    </div>
  );
}

/** Ganzer Bereich als eine Zeile, der sich bei Bedarf öffnet. */
export function Fold({ kind, icon, title, sub, startOpen = false, children }: {
  kind: string; icon: string; title: string; sub: string; startOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <section className={`area fold ${kind}`} aria-label={title}>
      <h2>
        <button className="fold-head" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
          <Icon name={icon} size={22} /><span>{title}</span> <span className="sub">{sub}</span><Icon name={open ? 'up' : 'down'} />
        </button>
      </h2>
      {open && <div className="area-body" id={id}>{children}</div>}
    </section>
  );
}
