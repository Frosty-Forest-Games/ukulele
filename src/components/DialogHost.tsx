import { useEffect, useRef, useState } from 'react';
import { useDialog, type DialogRequest } from '../lib/dialog';

/** Shows the question asked with askConfirm or askName. */
export default function DialogHost() {
  const req = useDialog();
  if (!req) return null;
  return <Dialog key={req.message + req.kind} req={req} />;
}

function Dialog({ req }: { req: DialogRequest }) {
  const [text, setText] = useState(req.initial ?? '');
  const boxRef = useRef<HTMLDivElement>(null);
  const cancel = () => req.resolve(req.kind === 'confirm' ? false : null);
  const ok = () => {
    if (req.kind === 'name') {
      if (text.trim()) req.resolve(text.trim());
    } else req.resolve(true);
  };

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = boxRef.current?.querySelector<HTMLElement>(req.kind === 'name' ? 'input' : '.dialog-ok');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        cancel();
      }
      // Keep Tab inside the box.
      if (e.key === 'Tab' && boxRef.current) {
        const items = [...boxRef.current.querySelectorAll<HTMLElement>('input, button')];
        const i = items.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (!e.shiftKey && i === items.length - 1) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      opener?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="popup-backdrop dialog-backdrop" onClick={cancel}>
      <div
        ref={boxRef}
        className="dialog"
        role={req.kind === 'confirm' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby="dialog-message"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ok();
          }}
        >
          <p id="dialog-message" className="dialog-message">
            {req.message}
          </p>
          {req.kind === 'name' && (
            <input
              className="dialog-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={req.placeholder}
              aria-labelledby="dialog-message"
              maxLength={80}
            />
          )}
          <div className="dialog-buttons">
            <button type="button" className="chip-button" onClick={cancel}>
              Cancel
            </button>
            <button
              type="submit"
              className={req.danger ? 'button danger dialog-ok' : 'button dialog-ok'}
              disabled={req.kind === 'name' && !text.trim()}
            >
              {req.ok}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
