import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '../types';
import { api } from '../services/api';

const storage = 'balance-access';
const existingToken = sessionStorage.getItem(storage);
if (existingToken) api.defaults.headers.common.Authorization = 'Bearer ' + existingToken;
type Session = { user: User | null; ready: boolean; setSession: (result: {user: User; token: string}) => void; logout: () => void };
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({children}: {children:ReactNode}) {
  const [user,setUser] = useState<User | null>(null);
  const [ready,setReady] = useState(!existingToken);
  function logout() {
    sessionStorage.removeItem(storage);
    delete api.defaults.headers.common.Authorization;
    setUser(null);
  }
  useEffect(() => {
    const interceptor = api.interceptors.response.use(value => value, error => {
      if (error.response?.status === 401 && api.defaults.headers.common.Authorization) logout();
      return Promise.reject(error);
    });
    if (existingToken) api.get<User>('/auth/me').then(r => setUser(r.data)).catch(() => undefined).finally(() => setReady(true));
    return () => api.interceptors.response.eject(interceptor);
  }, []);
  return <SessionContext.Provider value={{user,ready,logout,setSession: result => {
    sessionStorage.setItem(storage,result.token);
    api.defaults.headers.common.Authorization = 'Bearer ' + result.token;
    setUser(result.user);
  }}}>{children}</SessionContext.Provider>;
}
export function useSession() { return useContext(SessionContext)!; }

