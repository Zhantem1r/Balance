import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './locales/i18n';
import './styles.css';
import { SessionProvider, useSession } from './contexts/Session';
import { Shell } from './layouts/Shell';
import { Dashboard } from './pages/Dashboard';
import { Auth, Calculators, Settings } from './pages/Account';
import { Catalog, Diary, Favorites } from './pages/Food';
import { Water, Activity, Progress } from './pages/Tracking';
import { Plans, Shopping } from './pages/Plans';
import { Assistant } from './pages/Assistant';
import { Admin } from './pages/Admin';

function App() {
  const {ready}=useSession();
  if (!ready) return <div className="app-loading"><img width="42" height="42" src="/balance.svg" alt=""/> Balance</div>;
  return <Routes>
    <Route path="/auth" element={<Auth/>}/>
    <Route element={<Shell/>}>
      <Route index element={<Dashboard/>}/>
      <Route path="diary" element={<Diary/>}/>
      <Route path="catalog" element={<Catalog/>}/>
      <Route path="diet" element={<Plans today/>}/>
      <Route path="plans" element={<Plans/>}/>
      <Route path="assistant" element={<Assistant/>}/>
      <Route path="water" element={<Water/>}/>
      <Route path="activity" element={<Activity/>}/>
      <Route path="progress" element={<Progress/>}/>
      <Route path="calculators" element={<Calculators/>}/>
      <Route path="shopping" element={<Shopping/>}/>
      <Route path="favorites" element={<Favorites/>}/>
      <Route path="settings" element={<Settings/>}/>
      <Route path="admin" element={<Admin/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Route>
  </Routes>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><SessionProvider><App/></SessionProvider></BrowserRouter>);

