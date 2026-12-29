import { toISODate } from '../domain/dates';
import { useServices } from './useStore';
import { Dialog } from './Dialog';
import QuickEntry from './QuickEntry';

export default function CaptureSheet({ onClose }: { onClose: () => void }) {
  const { today } = useServices();
  return (
    <Dialog onClose={onClose} aria-labelledby="cs-title">
      <div className="sheet-head">
        <h2 id="cs-title">Schnell notieren</h2>
        <button type="button" className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
      </div>
      <QuickEntry defaultDate={toISODate(today())} autoFocus onDone={onClose} />
      <p className="hint">Tipp: Mit dem Mikrofon deiner Tastatur kannst du diktieren.</p>
    </Dialog>
  );
}
