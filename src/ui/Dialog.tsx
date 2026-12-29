import { useEffect, useRef, type ReactNode } from 'react';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)';

/** Fenster über der Seite: Esc schließt, Tab bleibt darin, danach steht der Fokus wieder am Auslöser. */
export function Dialog({ onClose, children, ...aria }: { onClose: () => void; children: ReactNode; 'aria-label'?: string; 'aria-labelledby'?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Schon beim ersten Zeichnen merken: autoFocus im Fenster greift vor useEffect.
  const opener = useRef<Element | null>(document.activeElement);
  useEffect(() => {
    const el = ref.current!;
    const back = opener.current;
    if (!el.contains(document.activeElement)) el.focus();
    return () => { if (back instanceof HTMLElement && back.isConnected) back.focus(); };
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { e.stopPropagation(); return onClose(); }
    if (e.key !== 'Tab') return;
    e.stopPropagation();
    const items = [...ref.current!.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0], last = items[items.length - 1];
    const at = document.activeElement;
    if (e.shiftKey ? at === first || at === ref.current : at === last) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
  }

  return (
    <div className="backdrop" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={onKeyDown}>
      <div className="sheet" role="dialog" aria-modal="true" tabIndex={-1} ref={ref} {...aria}>{children}</div>
    </div>
  );
}
