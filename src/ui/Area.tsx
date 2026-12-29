import { useId, type ReactNode } from 'react';
import { Icon } from './Icon';

/** Farbiger Bereich mit Kopfzeile und optionalem Knopf rechts. */
export function Area({ kind, icon, title, action, actionIcon = 'plus', disabled, onAction, children }: {
  kind: string; icon: string; title: string; action?: string; actionIcon?: string; disabled?: boolean; onAction?: () => void; children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={`area ${kind}`} aria-labelledby={id}>
      <div className="area-head">
        <Icon name={icon} size={24} />
        <h2 id={id}>{title}</h2>
        {action && <button className="area-add" aria-label={action} title={action} disabled={disabled} onClick={onAction}><Icon name={actionIcon} size={24} /></button>}
      </div>
      <div className="area-body">{children}</div>
    </section>
  );
}
