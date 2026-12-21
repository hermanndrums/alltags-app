import { useState } from 'react';
import { useServices, useStore } from './useStore';
import { openInbox, boardNotes } from './inbox';
import { newId, type AppData, type ID, type InboxItem } from '../domain/types';
import { toISODate } from '../domain/dates';
import TaskEditor from './TaskEditor';
import { Icon } from './Icon';

const DEFAULT_LISTS = ['Einkauf', 'Ideen'];

const patchInbox = (id: ID, patch: Partial<InboxItem>) => (d: AppData, now: number): AppData => ({
  ...d, inbox: { ...d.inbox, [id]: { ...d.inbox[id], ...patch, updatedAt: now } },
});

function whenLabel(ts: number, today: Date): string {
  const d = new Date(ts);
  if (toISODate(d) === toISODate(today)) return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

export default function InboxView() {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const [editor, setEditor] = useState<InboxItem | null>(null);
  const [listFor, setListFor] = useState<ID | null>(null);
  const [newList, setNewList] = useState('');
  const items = openInbox(data);
  const board = boardNotes(data);
  const liveLists = Object.values(data.lists).filter((l) => !l.deleted);
  const listNames = [...new Set([...liveLists.map((l) => l.listName), ...DEFAULT_LISTS])];

  function toList(n: InboxItem, listName: string) {
    const name = listName.trim();
    if (!name) return;
    const id = newId();
    update((d, now) => patchInbox(n.id, { deleted: true })({ ...d, lists: { ...d.lists, [id]: { id, listName: name, text: n.text, done: false, updatedAt: now } } }, now));
    setListFor(null);
    setNewList('');
  }

  return (
    <>
      <p className="hint">Alles, was du schnell notiert hast. Sortiere es mit einem Tipp ein.</p>
      {items.length === 0 && <div className="empty">Eingang leer – alles einsortiert.</div>}
      {items.map((n) => (
        <article className="inbox-item" key={n.id}>
          <div className="head"><span>{n.text}</span><span className="when">{whenLabel(n.createdAt, today())}</span></div>
          <div className="actions">
            <button className="btn small" disabled={readOnly} onClick={() => setEditor(n)}>Aufgabe</button>
            <button className="btn small event" disabled={readOnly} onClick={() => setEditor(n)}>Termin</button>
            <button className="btn small" disabled={readOnly} aria-expanded={listFor === n.id} onClick={() => setListFor(listFor === n.id ? null : n.id)}>Liste</button>
            <button className="btn small lesson" disabled={readOnly} onClick={() => update(patchInbox(n.id, { boardNote: true }))}>Fürs Unterrichtsboard</button>
            <button className="iconbtn tiny" aria-label="Notiz löschen" disabled={readOnly} onClick={() => update(patchInbox(n.id, { deleted: true }))}>×</button>
          </div>
          {listFor === n.id && (
            <div className="confirm">
              <span>In welche Liste?</span>
              <div className="actions">
                {listNames.map((name) => <button key={name} className="btn small" onClick={() => toList(n, name)}>{name}</button>)}
              </div>
              <form className="actions" onSubmit={(e) => { e.preventDefault(); toList(n, newList); }}>
                <label className="field grow">Neue Liste<input value={newList} onChange={(e) => setNewList(e.target.value)} /></label>
                <button className="btn small" type="submit">Anlegen</button>
              </form>
            </div>
          )}
        </article>
      ))}

      {board.length > 0 && (
        <section className="card" aria-label="Fürs Unterrichtsboard">
          <h2>Fürs Unterrichtsboard <a className="btn small lesson" href={data.settings.boardUrl} target="_blank" rel="noreferrer">Unterrichtsboard öffnen</a></h2>
          {board.map((n) => (
            <div className="row" key={n.id}>
              <button className="check" aria-label={`Erledigt: ${n.text}`} disabled={readOnly} onClick={() => update(patchInbox(n.id, { deleted: true }))}>
                <span className="box" />
              </button>
              <span className="grow">{n.text}</span>
            </div>
          ))}
        </section>
      )}

      {[...new Set(liveLists.map((l) => l.listName))].sort().map((name) => (
        <section className="card" key={name} aria-label={name}>
          <h2>{name}</h2>
          {liveLists.filter((l) => l.listName === name).sort((a, b) => Number(a.done) - Number(b.done)).map((l) => (
            <div className="row" key={l.id}>
              <button className="check" aria-label={`Erledigt: ${l.text}`} aria-pressed={l.done} disabled={readOnly}
                onClick={() => update((d, now) => ({ ...d, lists: { ...d.lists, [l.id]: { ...l, done: !l.done, updatedAt: now } } }))}>
                <span className={`box${l.done ? ' done' : ''}`}>{l.done && <Icon name="check" size={14} />}</span>
              </button>
              <span className={`grow${l.done ? ' done-text' : ''}`}>{l.text}</span>
              <button className="iconbtn tiny" aria-label={`${l.text} entfernen`} disabled={readOnly}
                onClick={() => update((d, now) => ({ ...d, lists: { ...d.lists, [l.id]: { ...l, deleted: true, updatedAt: now } } }))}>×</button>
            </div>
          ))}
        </section>
      ))}

      {editor && (
        <TaskEditor
          initial={{ title: editor.text, date: toISODate(today()) }}
          onSaved={() => update(patchInbox(editor.id, { deleted: true }))}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}
