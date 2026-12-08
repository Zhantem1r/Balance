import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../services/api';

export function useData<T>(url: string | null) {
  const [data, setData] = useState<T>();
  const [loading,setLoading] = useState(Boolean(url));
  const [error,setError] = useState('');
  const [revision,setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(old => old + 1), []);
  useEffect(() => {
    setError('');
    if (!url) { setData(undefined); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    api.get<T>(url,{signal:controller.signal}).then(response => setData(response.data))
      .catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [url, revision]);
  return { data, loading, error, refresh, setData };
}

