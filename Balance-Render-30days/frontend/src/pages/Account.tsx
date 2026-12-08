import { Eye, EyeOff, LogOut, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BackLink, ErrorText, Field, Modal, PageTitle, SignInCard, Status } from '../components/UI';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, number } from '../services/api';
import type { Profile, Targets, User } from '../types';

export const defaultProfile:Profile={age:25,gender:'female',height:170,currentWeight:65,targetWeight:65,activityLevel:1.375,goal:'maintain',budget:3000,foodPreferences:'any',allergies:'',intolerances:'',meals:3,weeklyActivityGoal:150,protectedContext:false,aiConsent:false};
const goals=[['lose','Снижение веса'],['maintain','Поддержание веса'],['gain','Набор веса'],['muscle','Набор мышечной массы'],['habits','Пищевые привычки'],['balanced','Сбалансированное питание']];
const levels=[[1.2,'Минимальная'],[1.375,'Низкая'],[1.55,'Средняя'],[1.725,'Высокая'],[1.9,'Очень высокая']] as const;
export interface ProfileResponse {profile:(Profile & {waterGoal?:number})|null;targets:Targets|null}
export function Auth() {
  const {t}=useTranslation();const session=useSession();const navigate=useNavigate();
  const [register,setRegister]=useState(false);const [error,setError]=useState('');const [visible,setVisible]=useState(false);
  const {register:input,handleSubmit,formState:{isSubmitting}}=useForm<{email:string;password:string;fullName:string}>();
  if(session.user)return <Navigate to="/" replace/>;
  const submit=handleSubmit(async values=>{
    setError('');
    try { const result=await api.post<{user:User;token:string}>('/auth/'+(register?'register':'login'),values);session.setSession(result.data);navigate(register?'/settings':'/',{replace:true});}
    catch(e){const message=errorMessage(e);setError(message==='Не удалось выполнить действие.'?'Проверьте e-mail и пароль.':message);}
  });
  return <div className="auth-page"><div className="auth-visual"><Link to="/" className="brand"><img width="38" height="38" src="/balance.svg" alt=""/>Balance.</Link></div><main className="auth-panel">
    <div className="card form-stack"><BackLink/><div><h1>{register?t("Создать аккаунт"):t('signIn')}</h1><p>{t('slogan')}</p></div>
    <form className="form-stack" onSubmit={submit}><ErrorText message={error}/>
    {register&&<Field label={t("Имя")}><input autoComplete="name" required minLength={2} maxLength={90} {...input('fullName')}/></Field>}
    <Field label="E-mail"><input type="email" autoComplete="email" required maxLength={254} {...input('email')}/></Field>
    <Field label={t("Пароль")}><span className="row-actions"><input style={{flex:1}} type={visible?'text':'password'} required minLength={register?10:1} maxLength={128} autoComplete={register?'new-password':'current-password'} {...input('password')}/><button type="button" className="icon-button" aria-label={visible?'Скрыть пароль':'Показать пароль'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></Field>
    <button className="button primary" disabled={isSubmitting}>{register?t("Зарегистрироваться"):t('signIn')}</button></form>
    <button className="text-button" onClick={()=>{setError('');setRegister(!register);}}>{register?t("Уже есть аккаунт? Войти"):t("Создать аккаунт")}</button></div>
  </main></div>;
}

function ProfileForm({initial=defaultProfile,full=true,submit,children}: {initial?:Profile & {waterGoal?:number};full?:boolean;submit:(p:Profile)=>Promise<void>;children?:ReactNode}) {
  const {t}=useTranslation();
  const {register,handleSubmit,formState:{isSubmitting}}=useForm<Profile & {waterGoal?:number}>({defaultValues:{...initial,waterGoal:initial.waterGoal??0}});
  return <form className="form-stack" onSubmit={handleSubmit(submit)}>{children}<div className="form-grid">
    <Field label={t("Возраст")}><input type="number" min={13} max={110} required {...register('age',{valueAsNumber:true})}/></Field>
    <Field label={t("Пол для расчёта")}><select {...register('gender')}><option value="female">{t("Женский")}</option><option value="male">{t("Мужской")}</option></select></Field>
    <Field label={t("Рост, см")}><input type="number" min={100} max={250} required {...register('height',{valueAsNumber:true})}/></Field>
    <Field label={t("Текущий вес, кг")}><input type="number" min={30} max={350} step=".1" required {...register('currentWeight',{valueAsNumber:true})}/></Field>
    {full&&<Field label={t("Целевой вес, кг")}><input type="number" min={30} max={350} step=".1" required {...register('targetWeight',{valueAsNumber:true})}/></Field>}
    <Field label={t("Активность")}><select {...register('activityLevel',{setValueAs:Number})}>{levels.map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}</select></Field>
    <Field label={t("Цель")}><select {...register('goal')}>{goals.map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}</select></Field>
    {full&&<>
      <Field label={t("Бюджет на день, ₸ (0 — без лимита)")}><input type="number" min={0} max={100000} {...register('budget',{valueAsNumber:true})}/></Field>
      <Field label={t("Предпочтения")}><select {...register('foodPreferences')}><option value="any">{t("Любая кухня")}</option><option value="vegetarian">{t("Вегетарианское")}</option><option value="vegan">{t("Веганское")}</option></select></Field>
      <Field label={t("Аллергии через запятую")}><input maxLength={400} {...register('allergies')}/></Field>
      <Field label={t("Непереносимость через запятую")}><input maxLength={400} {...register('intolerances')}/></Field>
      <Field label={t("Приёмов пищи в день")}><select {...register('meals',{setValueAs:Number})}>{[2,3,4].map(n=><option key={n}>{n}</option>)}</select></Field>
      <Field label={t("Личная цель по воде, мл (0 — расчёт)")}><input type="number" min={0} max={5000} {...register('waterGoal',{valueAsNumber:true})}/></Field>
      <Field label={t('Недельная цель активности, мин')}><input type="number" min={0} max={4200} {...register('weeklyActivityGoal',{valueAsNumber:true})}/></Field>
    </>}
    <label className="row-actions span-all"><input type="checkbox" {...register('protectedContext')}/> {t("Беременность или особые медицинские потребности")}</label>
    {full&&<label className="row-actions span-all"><input type="checkbox" {...register('aiConsent')}/> {t("Разрешаю передавать Gemini мой вопрос, часть истории чата и параметры питания для ответа. Согласие можно отозвать здесь.")}</label>}
  </div><div><button className="button primary" disabled={isSubmitting}>{full?t('save'):t("Рассчитать")}</button></div></form>;
}

function Results({targets}: {targets:Targets}) {
  const {t}=useTranslation();
  if(!targets.personalized)return <p className="info-note">{t("Автоматический расчёт для указанных параметров недоступен.")}</p>;
  const values=[[t('calories'),targets.calories,t('kcal')],[t('protein'),targets.protein,t('grams')],[t('fat'),targets.fat,t('grams')],[t('carbs'),targets.carbohydrates,t('grams')],['ИМТ',targets.bmi,''],[t('water'),targets.water,t('ml')],['BMR',targets.bmr,t('kcal')],['TDEE',targets.tdee,t('kcal')]];
  return <div className="stack"><p className="muted">{t("Ориентировочные оценки для взрослых")}</p><div className="three-cols">{values.map(([label,value,unit])=><div className="card" key={label}><small className="muted">{label}</small><div className="big-stat">{number(Number(value),1)} <small>{unit}</small></div></div>)}</div></div>;
}
export function Calculators() {
  const {t}=useTranslation();const [targets,setTargets]=useState<Targets>();const [error,setError]=useState('');
  return <><PageTitle title={t('calculators')} subtitle={t("Энергозатраты, БЖУ, индекс массы тела и вода")}/><div className="stack"><section className="card"><ProfileForm full={false} submit={async values=>{setError('');try{setTargets((await api.post<Targets>('/calculators',{...values,activityLevel:Number(values.activityLevel)})).data);}catch(e){setTargets(undefined);setError(errorMessage(e));}}}><ErrorText message={error}/></ProfileForm></section>{targets&&<Results targets={targets}/>}</div></>;
}
interface Reminder {kind:string;text:string;time:string;enabled:boolean}
export function Settings() {
  const {t}=useTranslation();const {user,logout}=useSession();const navigate=useNavigate();
  const profile=useData<ProfileResponse>(user?'/profile':null);
  const reminders=useData<Reminder[]>(user?'/reminders':null);
  const [error,setError]=useState('');const [success,setSuccess]=useState('');const [remove,setRemove]=useState(false);const [busy,setBusy]=useState(false);
  async function deleteAccount(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError('');const data=new FormData(e.currentTarget);try{await api.delete('/auth/me',{data:{email:user?.email,password:data.get('password')}});logout();navigate('/');}catch(err){setError(errorMessage(err));}finally{setBusy(false);}}
  async function toggle(row:Reminder){try{await api.put('/reminders',row);reminders.refresh();setSuccess(t("Напоминание сохранено"));setError('');}catch(e){setError(errorMessage(e));}}
  return <><PageTitle title={t('settings')} subtitle={user?.email} actions={user&&<button className="button" onClick={()=>{logout();navigate('/');}}><LogOut size={17}/>{t('signOut')}</button>}/>
    {!user?<SignInCard/>:<div className="stack"><ErrorText message={error}/>{success&&<div className="success-note" role="status">{success}</div>}
      <section className="card"><div className="section-title"><h2>{t("Анкета питания")}</h2></div><Status loading={profile.loading} error={profile.error}/>
      {profile.data&&<ProfileForm initial={profile.data.profile||defaultProfile} submit={async values=>{setError('');setSuccess('');try{const response=await api.put<ProfileResponse>('/profile',{...values,activityLevel:Number(values.activityLevel),meals:Number(values.meals)});profile.setData(response.data);setSuccess(t("Анкета сохранена"));}catch(e){setError(errorMessage(e));}}}/>}</section>
      {profile.data?.targets&&<Results targets={profile.data.targets}/>}
      <section className="card"><div className="section-title"><h2>{t('notifications')}</h2></div><Status loading={reminders.loading} error={reminders.error}/>
      <p className="muted">{t("Напоминания появляются внутри приложения при открытой вкладке.")}</p>
      {reminders.data?.map(row=><div className="line-item" key={row.kind}><b className="line-item-main">{row.text}</b>
        {!['goal','plan'].includes(row.kind)&&<input className="input" style={{width:'auto'}} aria-label={'Время · '+row.text} type="time" defaultValue={row.time} onBlur={e=>{if(e.target.value&&e.target.value!==row.time)void toggle({...row,time:e.target.value});}}/>}
        <input type="checkbox" aria-label={row.text} checked={row.enabled} onChange={e=>void toggle({...row,enabled:e.target.checked})}/></div>)}</section>
      <section className="card"><div className="section-title"><h2><ShieldCheck size={18}/>{t("Личные данные")}</h2></div><button className="button danger" onClick={()=>setRemove(true)}>{t("Удалить аккаунт")}</button></section>
    </div>}{remove&&<Modal title={t("Удалить аккаунт и записи")} close={()=>setRemove(false)}><form className="form-stack" onSubmit={deleteAccount}><p>{t("Подтвердите окончательное удаление паролем.")}</p><ErrorText message={error}/><Field label={t("Пароль")}><input name="password" required type="password" autoComplete="current-password"/></Field><button className="button danger" disabled={busy}>{t("Удалить аккаунт")}</button></form></Modal>}</>;
}

