import { useState } from 'react';
import { addList, addListItem, clearDone, deleteList, listItems, listNames, patchListItem } from '../domain/lists';
import { Area } from './Area';
import { Icon } from './Icon';
import { useStore } from './useStore';

export default function ListsView() {
  const { data, update, readOnly } = useStore();
  const [name, setName] = useState('');
  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    update(addList(name.trim()));
    setName('');
  }
  return (
    <>
      <form className="newlist" onSubmit={add}>
        <label className="field grow">Neue Liste<input value={name} placeholder="z. B. Konzert" disabled={readOnly} onChange={(e) => setName(e.target.value)} /></label>
        <button className="btn primary" disabled={readOnly}>Liste anlegen</button>
      </form>
      <div className="areas lists">{listNames(data).map((n) => <List key={n} name={n} />)}</div>
    </>
  );
}

function List({ name }: { name: string }) {
  const { data, update, readOnly } = useStore();
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const items = listItems(data, name);
  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    update(addListItem(name, text.trim()));
    setText('');
  }
  return (
    <Area kind="notes" icon="list" title={name}>
      <form className="newlist" onSubmit={add}>
        <input className="input grow" aria-label={`Neuer Eintrag für ${name}`} placeholder="Neuer Eintrag" value={text} disabled={readOnly} onChange={(e) => setText(e.target.value)} />
        <button className="btn small" aria-label={`Eintragen in ${name}`} disabled={readOnly}><Icon name="plus" /></button>
      </form>
      {items.length === 0 && <p className="hint">Noch leer.</p>}
      {items.map((l) => (
        <div className="row" key={l.id}>
          <button className="check" aria-label={`Erledigt: ${l.text}`} aria-pressed={l.done} disabled={readOnly} onClick={() => update(patchListItem(l.id, { done: !l.done }))}>
            <span className={`box${l.done ? ' done' : ''}`}>{l.done && <Icon name="check" size={14} />}</span>
          </button>
          <span className={`grow${l.done ? ' done-text' : ''}`}>{l.text}</span>
          <button className="iconbtn tiny" aria-label={`${l.text} entfernen`} disabled={readOnly} onClick={() => update(patchListItem(l.id, { deleted: true }))}>×</button>
        </div>
      ))}
      {asking ? (
        <div className="confirm"><span>Liste „{name}“ mit {items.length} {items.length === 1 ? 'Eintrag' : 'Einträgen'} löschen?</span>
          <div className="actions"><button className="btn danger" onClick={() => update(deleteList(name))}>Ja, löschen</button><button className="btn" onClick={() => setAsking(false)}>Nein</button></div>
        </div>
      ) : (
        <div className="actions">
          {items.some((l) => l.done) && <button className="btn small" disabled={readOnly} onClick={() => update(clearDone(name))}>Erledigte entfernen</button>}
          <button className="btn small" aria-label={`Liste löschen: ${name}`} disabled={readOnly} onClick={() => setAsking(true)}>Liste löschen</button>
        </div>
      )}
    </Area>
  );
}
