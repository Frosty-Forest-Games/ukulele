import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { setOfflineReady } from '../lib/offline';

// Starts the offline helper as soon as the app opens, and offers an update
// when a newer version of the app has been published.
export default function UpdateBanner() {
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (offlineReady) setOfflineReady();
  }, [offlineReady]);

  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span>A new version of the app is ready.</span>
      <button className="button" onClick={() => updateServiceWorker(true)}>
        Update
      </button>
      <button className="button ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
    </div>
  );
}
