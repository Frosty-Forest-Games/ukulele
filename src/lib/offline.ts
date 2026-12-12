import { useEffect, useState } from 'react';

let ready = false;
const listeners = new Set<() => void>();

export function setOfflineReady() {
  ready = true;
  listeners.forEach((l) => l());
}

/** True once the app is saved on this device and can run without internet. */
export function useOfflineReady(): boolean {
  const [value, setValue] = useState(ready || !!navigator.serviceWorker?.controller);
  useEffect(() => {
    const update = () => setValue(true);
    listeners.add(update);
    navigator.serviceWorker?.addEventListener('controllerchange', update);
    return () => {
      listeners.delete(update);
      navigator.serviceWorker?.removeEventListener('controllerchange', update);
    };
  }, []);
  return value;
}
