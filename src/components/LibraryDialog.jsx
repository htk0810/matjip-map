import { useEffect, useId, useRef } from 'react';

export default function LibraryDialog({ title, subtitle, onClose, children }) {
  const dialog = useRef(null);
  const id = useId();

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="library-dialog" aria-labelledby={id} onClose={onClose}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="library-dialog__card">
        <header className="library-dialog__header">
          <div>
            <h2 id={id}>{title}</h2>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          <button type="button" className="tool tool--icon" aria-label="창 닫기"
            onClick={() => dialog.current.close()}>✕</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
