import { useState, useEffect } from 'react';

export function useAppStatus() {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    fetch('/api/control-panel/status')
      .then(r => r.json())
      .then(setStatus)
      .catch(() => setStatus({ error: 'Could not reach server' }));
  }, []);
  return status;
}
