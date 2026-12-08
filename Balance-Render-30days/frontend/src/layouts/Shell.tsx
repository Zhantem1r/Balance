import { Activity, Apple, Bell, BookOpen, Calculator, CalendarDays, ChevronDown, Droplet, Globe2, Heart, House, LayoutGrid, Menu, Moon, Settings, ShieldCheck, ShoppingBasket, Sparkles, Sun, TrendingUp, Utensils, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, localDate } from '../services/api';
import type { Notice } from '../types';

const groups=[
  {label:'home',items:[['/','dashboard',House],['/diet','diet',Utensils],['/diary','diary',BookOpen],['/catalog','catalog',Apple],['/assistant','chat',Sparkles]]},
  {label:'tracking',items:[['/plans','plans',CalendarDays],['/water','water',Droplet],['/activity','activity',Activity],['/progress','progress',TrendingUp]]},
  {label:'tools',items:[['/calculators','calculators',Calculator],['/shopping','shopping',ShoppingBasket],['/favorites','favorites',Heart],['/settings','settings',Settings]]},
] as const;

export function Shell() {
  const {t,i18n}=useTranslation();
  const {user}=useSession();
  const [theme,setTheme]=useState(()=>localStorage.getItem('balance-theme') ?? 'light');
  const [menu,setMenu]=useState(false);
  const [bell,setBell]=useState(false);
  const [online,setOnline]=useState(navigator.onLine);
  const [clock,setClock]=useState(()=>new Date());
  const date=localDate(clock);
  const time=clock.toTimeString().slice(0,5);
  const notices=useData<Notice[]>(user ? '/notifications?date='+date+'&time='+time : null);
  useEffect(()=>{ document.documentElement.dataset.theme=theme; localStorage.setItem('balance-theme',theme); },[theme]);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    window.addEventListener('online',update); window.addEventListener('offline',update);
    const timer=window.setInterval(()=>setClock(new Date()),30000);
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);window.clearInterval(timer);};
  },[]);
  const unread=notices.data?.filter(n=>!n.isRead).length || 0;
  const initials=user?.fullName.trim().split(/\s+/).slice(0,2).map(word=>word[0]?.toUpperCase()).join('') || 'Д';
  return <div className="shell">
    {menu && <button aria-label="Закрыть меню" className="scrim" onClick={()=>setMenu(false)}/>}
    <aside className={'sidebar '+(menu?'open':'')}>
      <div className="brand-row"><Link to="/" className="brand" onClick={()=>setMenu(false)}><img width="36" height="36" src="/balance.svg" alt=""/><span>Balance<span className="brand-dot">.</span></span></Link><button className="icon-button mobile-close" onClick={()=>setMenu(false)} aria-label="Закрыть меню"><X size={20}/></button></div>
      <nav className="side-nav">{groups.map((group,index)=><div className="nav-group" key={group.label}>
        {index>0 && <div className="nav-label">{t(group.label)}</div>}
        {group.items.map(([to,key,Icon])=><NavLink end={to==='/'} to={to} key={to} onClick={()=>setMenu(false)}><Icon size={18} strokeWidth={1.8}/><span>{t(key)}</span></NavLink>)}
      </div>)}
      {user?.role==='Admin'&&<NavLink to="/admin" onClick={()=>setMenu(false)}><ShieldCheck size={18}/>{t('admin')}</NavLink>}</nav>
      <Link className="sidebar-profile" to={user?'/settings':'/auth'} onClick={()=>setMenu(false)}><span className="avatar">{initials}</span><span><b>{user?.fullName || t('guest')}</b><small>{user?.email || t('demo')}</small></span><ChevronDown size={15}/></Link>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumbs"><button className="icon-button menu-toggle" aria-label={t("Меню")} onClick={()=>setMenu(true)}><Menu size={21}/></button><Link to="/" className="mobile-brand">Balance<span className="brand-dot">.</span></Link><span className="top-date"><CalendarDays size={17}/>{new Intl.DateTimeFormat(i18n.language,{weekday:'long',day:'numeric',month:'long'}).format(clock)}</span></div>
        <div className="top-actions"><label className="language"><Globe2 size={17}/><select aria-label="Language" value={i18n.language} onChange={event=>void i18n.changeLanguage(event.target.value)}><option value="ru">RU</option><option value="kk">KK</option><option value="en">EN</option></select><ChevronDown size={12}/></label>
          <button className="icon-button top-theme" aria-label={t('theme')} title={t('theme')} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button>
          <div className="notification-wrap"><button className="icon-button notification-button" onClick={()=>setBell(!bell)} aria-label={t('notifications')} aria-expanded={bell}><Bell size={19}/>{unread>0&&<i/>}</button>
          {bell&&<div className="popover"><strong>{t('notifications')}</strong>{(!notices.data?.length)&&<p>{t('noNotifications')}</p>}{notices.data?.map(n=><button key={n.id} className={'notice '+(n.isRead?'':'unread')} onClick={async()=>{try{await api.put('/notifications/'+n.id); notices.refresh();}catch{notices.refresh();}}}><b>{n.title}</b><span>{n.message}</span></button>)}</div>}</div>
          <Link className="avatar header-avatar" aria-label={t('account')} to={user?'/settings':'/auth'}>{initials}</Link>
        </div>
      </header>
      {!online&&<div className="offline" role="status">{t("Нет подключения к интернету")}</div>}
      <main className="content"><Outlet/></main>
    </div>
    <nav className="bottom-nav">{[['/','dashboard',House],['/diary','diary',BookOpen],['/water','water',Droplet],['/assistant','chat',Sparkles]].map(([to,key,Icon])=><NavLink key={to as string} to={to as string} end={to==='/'}><Icon size={21}/><span>{t(key as string)}</span></NavLink>)}<button onClick={()=>setMenu(true)}><LayoutGrid size={21}/><span>{t("Меню")}</span></button></nav>
  </div>;
}

