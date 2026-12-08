import { useEffect, useRef, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function PageTitle({title,subtitle,actions}: {title:string;subtitle?:string;actions?:ReactNode}) {
  return <div className="page-title"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions}</div>;
}
export function ErrorText({message}: {message:string}) { return message ? <div className="error-note" role="alert"><AlertCircle size={17}/>{message}</div> : null; }
export function Status({loading,error,empty}: {loading?:boolean;error?:string;empty?:string}) {
  const {t}=useTranslation();
  if (error) return <ErrorText message={error}/>;
  if (loading) return <p role="status" className="empty">{t('loading')}</p>;
  return empty ? <p className="empty">{empty}</p> : null;
}
export function Field({label,children}: {label:string;children:ReactNode}) { return <label className="field"><span>{label}</span>{children}</label>; }
export function Modal({title,children,close}: {title:string;children:ReactNode;close:()=>void}) {
  const {t}=useTranslation();
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ const element=dialog.current; element?.showModal(); return ()=>element?.close(); },[]);
  return <dialog ref={dialog} className="modal" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target===event.currentTarget) close();}}>
    <div className="modal-body"><div className="section-title"><h2>{title}</h2><button className="icon-button" type="button" onClick={close} aria-label={t("Закрыть")}><X size={19}/></button></div>{children}</div>
  </dialog>;
}
export function SignInCard() {
  const {t}=useTranslation();
  return <div className="card empty"><p>{t('loginForChanges')}</p><Link className="button primary" to="/auth">{t('signIn')}</Link></div>;
}
export function BackLink() { const {t}=useTranslation(); return <Link to="/" className="text-button"><ArrowLeft size={17}/> {t("На главную")}</Link>; }
export function Ring({value,size=142,stroke=11,tone='green',children}: {value:number;size?:number;stroke?:number;tone?:string;children?:ReactNode}) {
  return <div className={'progress-ring '+tone} style={{width:size,height:size}} role="img" aria-label={Math.round(value)+'%'}>
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="ring-track" cx="50" cy="50" r="43" pathLength="100" strokeWidth={stroke}/>
      <circle className="ring-fill" cx="50" cy="50" r="43" pathLength="100" strokeWidth={stroke} strokeDasharray={Math.max(0,Math.min(100,value))+' 100'} transform="rotate(-90 50 50)"/></svg>
    <div className="ring-label">{children}</div>
  </div>;
}

