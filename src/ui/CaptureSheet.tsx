import { useState } from 'react';
import { useStore } from './useStore';
import { newId } from '../domain/types';

export default function CaptureSheet({ onClose }: { onClose: () => void }) {
  const { update } = useStore();
  const [text, setText] = useState('');

  function save(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    const id = newId();
    update((d, now) => ({ ...d, inbox: { ...d.inbox, [id]: { id, text: t, createdAt: now, updatedAt: now, boardNote: false } } }));
    onClose();
  }

  return (
    <div className="backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sheet" role="dialog" aria-modal="true" aria-label="Schnell-Notiz erfassen" onSubmit={save}>
        <div className="sheet-head">
          <h2 id="cs-title">Schnell-Notiz</h2>
          <button type="button" className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
        </div>
        <label className="field">
          <span className="sr-only">Schnell-Notiz</span>
          <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Was ist gerade passiert? Was musst du noch erledigen?" />
        </label>
        <p className="hint">Tipp: Mit dem Mikrofon deiner Tastatur kannst du diktieren.</p>
        <div className="actions"><button type="submit" className="btn primary">In den Eingang</button></div>
      </form>
    </div>
  );
}
