import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

/** Small auto-hiding message in the corner: useToast() returns [toastElement, showToast]. */
export default function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((message, tone = 'success') => {
    clearTimeout(timer.current);
    setToast({ message, tone, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const element = toast ? (
    <div key={toast.id} className={`toast toast-${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
      <Icon name={toast.tone === 'error' ? 'alert' : 'checkCircle'} size={16} />
      <span>{toast.message}</span>
      <button type="button" className="icon-btn" onClick={() => setToast(null)} aria-label="Dismiss">
        <Icon name="x" size={14} />
      </button>
    </div>
  ) : null;

  return [element, show];
}
