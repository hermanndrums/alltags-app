import { useState } from 'react';
import { useServices, useStore } from './useStore';
import { openInbox, boardNotes } from './inbox';
import { addListItem, listNames } from '../domain/lists';
import { type AppData, type ID, type InboxItem } from '../domain/types';
import { toISODate } from '../domain/dates';
import TaskEditor from './TaskEditor';

const patchInbox = (id: ID, patch: Partial<InboxItem>) => (d: AppData, now: number): AppData => ({
  ...d, inbox: { ...d.inbox, [id]: { ...d.inbox[id], ...patch, updatedAt: now } },
});

function whenLabel(ts: number, today: Date): string {
  const d = new Date(ts);
  if (toISODate(d) === toISODate(today)) return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

/** Die Notizen selbst mit allen Knöpfen zum Einsortieren. */
export function InboxItems() {
  const { today } = useServices();
  const { data, update, readOnly } = useStore();
  const [editor, setEditor] = useState<InboxItem | null>(null);
  const [listFor, setListFor] = useState<ID | null>(null);
  const [newList, setNewList] = useState('');
  const items = openInbox(data);

  function toList(n: InboxItem, listName: string) {
    const name = listName.trim();
    if (!name) return;
    update((d, now) => patchInbox(n.id, { deleted: true })(addListItem(name, n.text)(d, now), now));
    setListFor(null);
    setNewList('');
  }

  return (
    <>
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
                {listNames(data).map((name) => <button key={name} className="btn small" onClick={() => toList(n, name)}>{name}</button>)}
              </div>
              <form className="actions" onSubmit={(e) => { e.preventDefault(); toList(n, newList); }}>
                <label className="field grow">Neue Liste<input value={newList} onChange={(e) => setNewList(e.target.value)} /></label>
                <button className="btn small" type="submit">Anlegen</button>
              </form>
            </div>
          )}
        </article>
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

export default function InboxView() {
  const { data, update, readOnly } = useStore();
  const board = boardNotes(data);
  return (
    <>
      <p className="hint">Alles, was du schnell notiert hast. Sortiere es mit einem Tipp ein.</p>
      <InboxItems />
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
    </>
  );
}
