import { MessageSquare, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorText, PageTitle, SignInCard, Status } from '../components/UI';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, localDate } from '../services/api';
import type { ChatMessage, ChatSession, Product } from '../types';
import { FoodModal } from './Food';

const questions={ru:['Что приготовить на завтрак?','Какие продукты богаты белком?','Как питаться с небольшим бюджетом?'],en:['What can I cook for breakfast?','Which foods are high in protein?','How can I eat on a budget?'],kk:['Таңғы асқа не дайындауға болады?','Қай тағамдарда ақуыз көп?','Шағын бюджетпен қалай тамақтанамын?']};
const labels={ru:['Локальный режим','AI-режим','Введите вопрос','Новый диалог','Готовлю ответ…'],en:['Local mode','AI mode','Type a question','New conversation','Preparing an answer…'],kk:['Жергілікті режим','AI режимі','Сұрақ жазыңыз','Жаңа әңгіме','Жауап дайындалып жатыр…']};
export function Assistant() {
  const {t,i18n}=useTranslation();const {user}=useSession();
  const language=(['ru','en','kk'].includes(i18n.language)?i18n.language:'ru') as keyof typeof questions;
  const history=useData<ChatSession[]>(user?'/ai/history':null);
  const status=useData<{mode:string}>(user?'/ai/status':null);
  const [id,setId]=useState<number>();
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [error,setError]=useState('');const [text,setText]=useState('');const [mode,setMode]=useState('');
  const [busy,setBusy]=useState(false);
  const [product,setProduct]=useState<Product|null>(null);const [saved,setSaved]=useState(false);
  const end=useRef<HTMLDivElement>(null);
  useEffect(()=>{end.current?.scrollIntoView({block:'nearest'});},[messages,busy]);
  function clear(){setId(undefined);setMessages([]);setText('');setError('');setSaved(false);}
  async function open(session:number){setBusy(true);setError('');try{const data=await api.get<ChatMessage[]>('/ai/history/'+session);setId(session);setMessages(data.data);}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  async function remove(session:number){setBusy(true);setError('');try{await api.delete('/ai/history/'+session);if(id===session)clear();history.refresh();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  async function send(question:string) {
    if(busy||!question.trim())return;
    setText('');setBusy(true);setError('');
    const previous=messages;
    setMessages([...previous,{role:'user',message:question.trim(),suggestions:[]}]);
    try{
      const result=(await api.post<{sessionId:number;mode:string;message:ChatMessage}>('/ai/chat',{message:question,sessionId:id,date:localDate(),language})).data;
      setId(result.sessionId);setMode(result.mode);setMessages(old=>[...old,result.message]);history.refresh();
    }catch(e){setMessages(previous);setText(question);setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function submit(e:FormEvent){e.preventDefault();void send(text);}
  return <><PageTitle title={t('chat')} actions={user&&<span className="mode">{labels[language][(mode||status.data?.mode)==='ai'?1:0]}</span>}/>
  {!user?<SignInCard/>:<div className="chat-grid"><aside className="card chat-history"><button className="button primary" disabled={busy} onClick={clear}><Plus size={17}/>{labels[language][3]}</button>
    <Status loading={history.loading&&!history.data} error={history.error}/>
    {history.data?.map(s=><div key={s.id} className="line-item"><button className="text-button line-item-main" disabled={busy} aria-pressed={id===s.id} onClick={()=>void open(s.id)}>{s.title}</button><button className="icon-button" disabled={busy} aria-label={t('remove')} onClick={()=>void remove(s.id)}><Trash2 size={15}/></button></div>)}
    <Link to="/settings" className="text-button">{t('settings')}</Link></aside>
    <section className="card chat-main"><div className="section-title"><h2><Sparkles size={19}/>Balance</h2></div><div className="chat-feed" aria-live="polite">
    {!messages.length&&<div className="stack">{questions[language].map(x=><button className="button" disabled={busy} key={x} onClick={()=>void send(x)}><MessageSquare size={15}/>{x}</button>)}</div>}
    {messages.map((x,i)=><div key={i} className={'chat-message '+x.role}>{x.message}{x.suggestions.length>0&&<div className="row-actions" style={{marginTop:8}}>{x.suggestions.map(p=><button key={p.id} className="button" onClick={()=>setProduct(p)}><Plus size={14}/>{p.name}</button>)}</div>}</div>)}
    {busy&&<p className="muted">{labels[language][4]}</p>}<div ref={end}/></div>
    <div><ErrorText message={error}/>{saved&&<div role="status" className="success-note">{t("Добавлено в дневник")}</div>}<form className="chat-compose" onSubmit={submit}>
      <textarea className="input" aria-label={labels[language][2]} placeholder={labels[language][2]} value={text} maxLength={1600} onChange={e=>setText(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send(text);}}}/>
      <button className="button primary" disabled={busy||!text.trim()} aria-label={t("Отправить")}><Send size={19}/></button>
    </form></div></section></div>}
    {product&&<FoodModal date={localDate()} meal={0} product={product} close={()=>setProduct(null)} saved={()=>{setProduct(null);setSaved(true);}}/>}
  </>;
}

