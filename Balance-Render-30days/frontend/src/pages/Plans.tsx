import { CalendarPlus, Check, Clock, Heart, Pencil, Plus, RefreshCw, ShoppingBasket, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorText, Field, Modal, PageTitle, SignInCard, Status } from '../components/UI';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, formatDate, localDate, number } from '../services/api';
import type { Plan, Product, Recipe, ShoppingItem } from '../types';
import { mealKeys } from './Dashboard';

export function Plans({today=false}: {today?:boolean}) {
  const {t,i18n}=useTranslation();const {user}=useSession();
  const collection=useData<Plan[]>(user?'/mealplans':null);
  const favorites=useData<{products:Product[];recipes:Recipe[]}>(user?'/favorites':null);
  const [selected,setSelected]=useState<number>();
  const [day,setDay]=useState('');
  const [error,setError]=useState('');const [info,setInfo]=useState('');const [busy,setBusy]=useState(false);
  const [remove,setRemove]=useState(false);
  const plans=collection.data||[];
  const current=today?plans.find(p=>p.items.some(x=>x.date===localDate())):plans.find(p=>p.id===selected)||plans[0];
  const allDates=[...new Set(current?.items.map(i=>i.date)||[])];
  const viewDate=today?localDate():allDates.includes(day)?day:allDates[0];
  const favoritesIds=new Set(favorites.data?.recipes.map(x=>x.id));
  async function act(task:()=>Promise<unknown>,message:string){if(busy)return;setBusy(true);setError('');setInfo('');try{await task();setInfo(message);}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  return <><PageTitle title={t(today?'diet':'plans')} subtitle={today?formatDate(localDate(),i18n.language):t("Подбор блюд с учётом ваших целей и предпочтений")}/>
    {!user?<SignInCard/>:<div className="stack"><ErrorText message={error}/>{info&&<p className="success-note" role="status">{info}</p>}
    {!today&&<section className="card"><form className="form-stack" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void act(async()=>{
      const response=await api.post<Plan>('/mealplans/generate',{startDate:form.get('start'),days:Number(form.get('days')),maxMinutes:Number(form.get('time')),available:form.get('available')});
      setSelected(response.data.id);setDay(response.data.startDate);collection.refresh();
    },t("План сформирован и сохранён"));}}>
      <div className="form-grid"><Field label={t("Первый день")}><input type="date" name="start" required defaultValue={localDate()}/></Field>
      <Field label={t("Период")}><select name="days"><option value="1">{t("1 день")}</option><option value="3">{t("3 дня")}</option><option value="7">{t("7 дней")}</option><option value="30">{t("30 дней")}</option></select></Field>
      <Field label={t("До минут на готовку")}><input name="time" required type="number" min={5} max={180} defaultValue={45}/></Field>
      <Field label={t("Доступные продукты через запятую")}><input name="available" maxLength={500} placeholder={t("Любые продукты из каталога")}/></Field></div>
      <div className="form-actions"><button className="button primary" disabled={busy}><CalendarPlus size={17}/>{t("Сгенерировать рацион")}</button><Link className="text-button" to="/settings">{t("Параметры анкеты")}</Link></div>
    </form></section>}
    <Status loading={collection.loading} error={collection.error} empty={!current?t('empty'):undefined}/>
    {today&&!current&&<Link to="/plans" className="text-button">{t("Создать план питания")}</Link>}
    {current&&<><div className="toolbar">
      {!today&&<select aria-label={t("Сохранённые планы")} value={current.id} onChange={e=>{setSelected(Number(e.target.value));setDay('');}}>{plans.map(p=><option key={p.id} value={p.id}>{formatDate(p.startDate,i18n.language)} · {p.days} дн.</option>)}</select>}
      {!today&&<select aria-label={t("День плана")} value={viewDate} onChange={e=>setDay(e.target.value)}>{allDates.map(value=><option key={value} value={value}>{formatDate(value,i18n.language)}</option>)}</select>}
      <button className="button" disabled={busy} onClick={()=>void act(()=>api.post('/mealplans/'+current.id+'/shopping'),t("Список покупок пополнен"))}><ShoppingBasket size={17}/>{t('shopping')}</button>
      {!today&&<button className="icon-button" title={t('remove')} onClick={()=>setRemove(true)}><Trash2 size={17}/></button>}</div>
      <div className="catalog-grid">{current.items.filter(i=>i.date===viewDate).map(item=><article className="card product-card" key={item.id}>
        {item.recipe.imageUrl&&<img className="recipe-thumb" alt="" src={item.recipe.imageUrl}/>}
        <small className="muted">{t(mealKeys[item.mealType])}</small><h3>{item.recipe.name}</h3>
        <div className="row-actions"><span className="mode">{number(item.recipe.calories)} {t('kcal')}</span><span className="text-button"><Clock size={13}/>{item.recipe.cookingTime} мин</span><b>≈ {number(item.recipe.price)} ₸</b></div>
        <p className="muted">Б {number(item.recipe.protein,1)} · Ж {number(item.recipe.fat,1)} · У {number(item.recipe.carbohydrates,1)} г</p>
        <details><summary>{t("Ингредиенты и рецепт")}</summary><div className="recipe-steps">{item.recipe.ingredients.map(i=><div className="line-item" key={i.productId}><b className="line-item-main">{i.name}</b>{number(i.grams,1)} г</div>)}<p>{item.recipe.instructions}</p></div></details>
        <div className="row-actions"><button className="button" disabled={busy} onClick={()=>void act(()=>api.post('/mealplans/'+current.id+'/items/'+item.id+'/diary'),t("Добавлено в дневник"))}><Plus size={15}/>{t("В дневник")}</button>
          <button className="icon-button" title={t("Заменить")} disabled={busy} onClick={()=>void act(async()=>{await api.put('/mealplans/'+current.id,{itemId:item.id});collection.refresh();},t("Блюдо заменено"))}><RefreshCw size={16}/></button>
          <button className="icon-button" title={t('favorites')} disabled={busy} aria-pressed={favoritesIds.has(item.recipe.id)} onClick={()=>void act(async()=>{await api.put('/favorites/recipes/'+item.recipe.id+'?enabled='+!favoritesIds.has(item.recipe.id));favorites.refresh();},t('save'))}><Heart size={16} fill={favoritesIds.has(item.recipe.id)?'currentColor':'none'}/></button></div>
      </article>)}</div>
    </>}
    {remove&&current&&<Modal title={t("Удалить план питания?")} close={()=>setRemove(false)}><ErrorText message={error}/><button className="button danger" disabled={busy} onClick={()=>void act(async()=>{await api.delete('/mealplans/'+current.id);setRemove(false);setSelected(undefined);collection.refresh();},t("План удалён"))}>{t('remove')}</button></Modal>}
  </div>}</>;
}

const empty={id:0,name:'',quantity:100,price:0,isPurchased:false};
export function Shopping() {
  const {t}=useTranslation();const {user}=useSession();
  const entries=useData<ShoppingItem[]>(user?'/shopping':null);const [row,setRow]=useState<ShoppingItem>();
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function act(task:()=>Promise<unknown>,close=false){if(busy)return;setBusy(true);setError('');try{await task();entries.refresh();if(close)setRow(undefined);}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  const total=entries.data?.reduce((sum,x)=>sum+x.price,0)||0;
  return <><PageTitle title={t('shopping')} subtitle={'Ориентировочная сумма · '+number(total)+' ₸'} actions={user&&<button className="button primary" onClick={()=>setRow(empty)}><Plus size={17}/>{t('add')}</button>}/>
    {!user?<SignInCard/>:<section className="card"><ErrorText message={error}/><Status loading={entries.loading} error={entries.error} empty={!entries.data?.length?t('empty'):undefined}/>
    {entries.data?.map(x=><div className="line-item" key={x.id}><button className="icon-button" aria-label={t("Куплено")} aria-pressed={x.isPurchased} disabled={busy} onClick={()=>void act(()=>api.put('/shopping/'+x.id,{...x,isPurchased:!x.isPurchased}))}>{x.isPurchased&&<Check size={20}/>}</button>
      <div className="line-item-main"><b style={{textDecoration:x.isPurchased?'line-through':undefined}}>{x.name}</b><small>{number(x.quantity,1)} г · ≈ {number(x.price)} ₸</small></div>
      <button className="icon-button" title={t('edit')} onClick={()=>setRow(x)}><Pencil size={15}/></button>
      <button className="icon-button" title={t('remove')} disabled={busy} onClick={()=>void act(()=>api.delete('/shopping/'+x.id))}><Trash2 size={15}/></button></div>)}</section>}
    {row&&<Modal title={row.id?t('edit'):t('add')} close={()=>setRow(undefined)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void act(()=>row.id?api.put('/shopping/'+row.id,row):api.post('/shopping',row),true);}}>
      <ErrorText message={error}/><Field label={t("Название")}><input value={row.name} minLength={2} maxLength={120} required onChange={e=>setRow({...row,name:e.target.value})}/></Field>
      <Field label={t("Количество, г")}><input type="number" required min={1} max={500000} step=".1" value={row.quantity} onChange={e=>setRow({...row,quantity:e.target.valueAsNumber})}/></Field>
      <Field label={t("Стоимость, ₸")}><input type="number" required min={0} max={1000000} value={row.price} onChange={e=>setRow({...row,price:e.target.valueAsNumber})}/></Field>
      <button className="button primary" disabled={busy}>{t('save')}</button></form></Modal>}
  </>;
}

