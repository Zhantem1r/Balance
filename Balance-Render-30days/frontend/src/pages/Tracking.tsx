import { Droplet, Plus, Scale, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorText, Field, Modal, PageTitle, SignInCard, Status } from '../components/UI';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, formatDate, localDate, number } from '../services/api';
import type { ActivityLog, WaterLog } from '../types';
import { Trend, type Stats } from './Dashboard';
import type { ProfileResponse } from './Account';

export function Water() {
  const {t,i18n}=useTranslation();const {user}=useSession();const [date,setDate]=useState(localDate);
  const entries=useData<WaterLog[]>(user?'/water':null);
  const profile=useData<ProfileResponse>(user?'/profile':null);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [goalEdit,setGoalEdit]=useState(false);
  const water=entries.data?.filter(x=>x.date===date).reduce((sum,x)=>sum+x.amountMl,0)||0;
  const goal=profile.data?.targets?.water||0;
  const percent=goal?Math.round(100*water/goal):0;
  async function action(run:()=>Promise<unknown>){if(busy)return;setBusy(true);setError('');try{await run();entries.refresh();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  return <><PageTitle title={t('water')} subtitle={t("Отмечайте воду в течение дня")}/>
  {!user?<SignInCard/>:<div className="two-cols"><section className="card stack"><div className="section-title"><h2><Droplet size={19}/>{t('waterToday')}</h2>
    <input className="input" style={{width:'auto'}} aria-label={t("Дата")} type="date" value={date} onChange={e=>e.target.value&&setDate(e.target.value)}/></div>
    <div className="glass"><i style={{height:Math.min(100,percent)+'%'}}/><span>{percent}%</span></div>
    <div className="metric-caption"><span>{t('logged')}</span><b>{number(water)} {t('ml')}</b></div><div className="metric-caption"><span>{t('dailyGoal')}</span><b>{goal?number(goal):'—'} {t('ml')}</b></div>
    <div className="metric-caption"><span>{t('remaining')}</span><b>{goal?number(Math.max(0,goal-water)):'—'} {t('ml')}</b></div>
    {profile.data?.profile?<button className="text-button" onClick={()=>setGoalEdit(true)}>{t("Изменить цель")}</button>:<Link className="text-button" to="/settings">{t("Заполнить анкету")}</Link>}
    <div className="row-actions">{[150,200,250,500].map(amountMl=><button className="button water-button" key={amountMl} disabled={busy} onClick={()=>void action(()=>api.post('/water',{date,amountMl}))}><Plus size={15}/>{amountMl} {t('ml')}</button>)}</div>
    <form className="row-actions" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const value=Number(new FormData(form).get('volume'));void action(async()=>{await api.post('/water',{date,amountMl:value});form.reset();});}}>
    <Field label={t("Свой объём, мл")}><input name="volume" required type="number" min={1} max={3000}/></Field><button className="button primary" disabled={busy}>{t('add')}</button></form>
    <ErrorText message={error}/></section><section className="card"><div className="section-title"><h2>{t("История")}</h2></div><Status loading={entries.loading} error={entries.error} empty={!entries.data?.length?t('empty'):undefined}/>
    {entries.data?.slice(0,40).map(x=><div className="line-item" key={x.id}><span className="icon-chip blue"><Droplet size={16}/></span><div className="line-item-main"><b>{x.amountMl} {t('ml')}</b><small>{formatDate(x.date,i18n.language)}</small></div>
      <button className="icon-button" disabled={busy} aria-label={t('remove')} onClick={()=>void action(()=>api.delete('/water/'+x.id))}><Trash2 size={16}/></button></div>)}</section>
    {goalEdit&&<Modal title={t("Цель по воде")} close={()=>setGoalEdit(false)}><form className="form-stack" onSubmit={async e=>{e.preventDefault();const form=new FormData(e.currentTarget);try{await api.put('/profile',{...profile.data?.profile,waterGoal:Number(form.get('goal'))});profile.refresh();setGoalEdit(false);}catch(err){setError(errorMessage(err));}}}><ErrorText message={error}/><Field label={t("Объём от 500 до 5000 мл")}><input type="number" name="goal" required min={500} max={5000} defaultValue={goal||2000}/></Field><button className="button primary">{t('save')}</button></form></Modal>}
  </div>}</>;
}
export function Activity() {
  const {t,i18n}=useTranslation();const {user}=useSession();
  const types=useData<string[]>(user?'/activity/types':null);const entries=useData<ActivityLog[]>(user?'/activity':null);
  const stats=useData<Stats>(user?'/statistics?date='+localDate():null);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function action(run:()=>Promise<unknown>){setBusy(true);setError('');try{await run();entries.refresh();stats.refresh();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  const minutes=entries.data?.filter(x=>x.date===localDate()).reduce((sum,x)=>sum+x.duration,0)||0;
  const week=stats.data?.weeks.at(-1);
  const goal=stats.data?.profile?.weeklyActivityGoal ?? 0;
  return <><PageTitle title={t('activity')} subtitle={'Сегодня · '+minutes+' мин'}/>{!user?<SignInCard/>:<div className="two-cols">
  <section className="card"><div className="section-title"><h2>{t("Записать активность")}</h2></div><ErrorText message={error}/><Status loading={types.loading} error={types.error}/>
  <form className="form-stack" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const d=new FormData(form);void action(async()=>{await api.post('/activity',{date:d.get('date'),activityType:d.get('activityType'),duration:Number(d.get('duration')),intensity:d.get('intensity'),steps:Number(d.get('steps'))});form.reset();});}}>
  <Field label={t("Вид активности")}><select required name="activityType">{types.data?.map(x=><option key={x}>{x}</option>)}</select></Field>
  <Field label={t("Продолжительность, мин")}><input name="duration" required type="number" min={1} max={600} defaultValue={30}/></Field>
  <Field label={t("Интенсивность")}><select name="intensity"><option value="low">{t("Низкая")}</option><option value="normal">{t("Средняя")}</option><option value="high">{t("Высокая")}</option></select></Field>
  <Field label={t("Количество шагов")}><input name="steps" type="number" min={0} max={100000}/></Field>
  <Field label={t("Дата")}><input name="date" type="date" defaultValue={localDate()} required/></Field><button className="button primary" disabled={busy||!types.data?.length}>{t('save')}</button></form>
  </section><section className="card"><div className="section-title"><h2>{t("История активности")}</h2></div><Status loading={entries.loading} error={entries.error} empty={!entries.data?.length?t('empty'):undefined}/>
    {entries.data?.map(x=><div className="line-item" key={x.id}><div className="line-item-main"><b>{x.activityType}</b><small>{formatDate(x.date,i18n.language)} · {x.duration} мин · ≈ {x.caloriesBurned} ккал{x.steps>0?' · '+number(x.steps)+' '+t('Шаги').toLocaleLowerCase():''}</small></div>
      <button className="icon-button" disabled={busy} aria-label={t('remove')} onClick={()=>void action(()=>api.delete('/activity/'+x.id))}><Trash2 size={16}/></button></div>)}</section>
    <section className="card"><div className="section-title"><h2>{t('Недельная цель активности, мин')}</h2><Link className="text-button" to="/settings">{t('edit')}</Link></div>
    <p className="big-stat">{number(week?.activity||0)}{goal>0?' / '+number(goal):''} <small>мин</small></p>
    <div className="mini-bar"><i style={{width:(goal>0?Math.min(100,(week?.activity??0)*100/goal):0)+'%'}}/></div>
    <p className="muted">{t('Шаги')}: {number(week?.steps||0)}</p></section>
    <section className="card"><div className="section-title"><h2>{t('last7')}</h2></div><Trend data={stats.data?.series??[]} field="activity" color="#7862b0"/></section>
    </div>}</>;
}
export function Progress() {
  const {t,i18n}=useTranslation();const {user}=useSession();const [days,setDays]=useState(7);
  const [show,setShow]=useState(false);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const data=useData<Stats>(user?'/statistics?date='+localDate()+'&days='+days:null);
  const trend=(data.data?.series||[]).map(row=>({...row,...row.nutrients}));
  const profile=data.data?.profile;
  const initial=data.data?.initialWeight;
  const weightGoal=initial!=null && profile ? initial===profile.targetWeight ? Number(profile.currentWeight===initial)*100 :
    Math.max(0,Math.min(100,(initial-profile.currentWeight)*100/(initial-profile.targetWeight))) : null;
  const average=(field:keyof typeof trend[number])=>trend.length?trend.reduce((sum,row)=>sum+Number(row[field]||0),0)/trend.length:0;
  const metric=(label:string,value:number|null|undefined,unit:string)=><div className="card"><small className="muted">{label}</small><p className="big-stat">{value==null?'—':number(value,1)} <small>{unit}</small></p></div>;
  async function log(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');const form=new FormData(e.currentTarget);
    try{await api.post('/weight',{date:form.get('date'),weight:Number(form.get('weight'))});data.refresh();setShow(false);}catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <><PageTitle title={t('progress')} actions={user&&<button className="button primary" onClick={()=>setShow(true)}><Scale size={18}/>{t('recordWeight')}</button>}/>
    {!user?<SignInCard/>:<div className="stack"><div className="toolbar"><Field label={t("Период")}><select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>{t("7 дней")}</option><option value={14}>{t("14 дней")}</option><option value={30}>{t("30 дней")}</option><option value={90}>{t("90 дней")}</option><option value={0}>{t('Весь период')}</option></select></Field></div>
    <Status loading={data.loading} error={data.error}/>
    <div className="three-cols">{metric(t("Начальный вес"),initial,'кг')}{metric(t('weightNow'),profile?.currentWeight,'кг')}{metric(t("Целевой вес"),profile?.targetWeight,'кг')}
    {metric(t("Изменение веса"),initial==null||!profile?null:profile.currentWeight-initial,'кг')}{metric(t("Калории в среднем"),average('calories'),'ккал')}{metric(t("Вода в среднем"),average('water'),'мл')}
    {metric(t("Белки в среднем"),average('protein'),'г')}{metric(t("Жиры в среднем"),average('fat'),'г')}{metric(t("Углеводы в среднем"),average('carbohydrates'),'г')}
    {metric(t('weightGoal'),weightGoal,'%')}
    </div>
    {data.data?.weeks&&<section className="card"><div className="section-title"><h2>{t('Сравнение недель')}</h2></div><div className="two-cols">
      {data.data.weeks.map(week=><div className="card stack" key={week.date}><b>{formatDate(week.date,i18n.language)} – {formatDate(localDate(new Date(new Date(week.date+'T12:00:00').getTime()+6*86400000)),i18n.language)}</b>
      <span>{t('Калории в среднем')} · {number(week.calories)} {t('kcal')}</span><span>{t('Вода в среднем')} · {number(week.water)} {t('ml')}</span><span>{t('activity')} · {number(week.activity)} мин</span></div>)}
    </div></section>}
    <div className="two-cols">{([['weight','weightTrend','#29976c'],['calories','calories','#e3a04d'],['protein','protein','#227953'],['fat','fat','#bc8158'],['carbohydrates','carbs','#7968bb'],['water','water','#3a9fce'],['activity','activity','#7862b0']] as const).map(([key,label,color])=><section key={key} className="card"><div className="section-title"><h2>{t(label)}</h2></div><Trend data={trend} field={key} color={color}/></section>)}</div>
    </div>}
    {show&&<Modal title={t('recordWeight')} close={()=>setShow(false)}><form className="form-stack" onSubmit={log}><ErrorText message={error}/>
      <Field label={t("Вес, кг")}><input name="weight" required type="number" min={30} max={350} step=".1" defaultValue={profile?.currentWeight}/></Field>
      <Field label={t("Дата")}><input name="date" required type="date" defaultValue={localDate()} max={localDate()}/></Field><button className="button primary" disabled={busy}>{t('save')}</button></form></Modal>}
  </>;
}

