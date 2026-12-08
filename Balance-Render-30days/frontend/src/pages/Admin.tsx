import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorText, Field, Modal, PageTitle, SignInCard, Status } from '../components/UI';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, number } from '../services/api';
import type { AdminSummary, Product, Recipe, User } from '../types';
import { cleanProduct, ProductFields } from './Food';
import { mealKeys } from './Dashboard';

type Account=User & {blocked:boolean;isDemo:boolean};
type RecipeRow=Recipe & {mealType:number};
type RecipeInput={id:number;name:string;description:string;instructions:string;imageUrl:string;cookingTime:number;mealType:number;ingredients:{productId:number;grams:number}[]};
const newRecipe:RecipeInput={id:0,name:'',description:'',instructions:'',imageUrl:'',cookingTime:20,mealType:1,ingredients:[]};

export function Admin() {
  const {t}=useTranslation();const {user}=useSession();
  const allowed=user?.role==='Admin';
  const [tab,setTab]=useState<'products'|'recipes'|'users'>('products');
  const [query,setQuery]=useState('');
  const summary=useData<AdminSummary & {aiConfigured:boolean}>(allowed?'/admin/statistics':null);
  const products=useData<Product[]>(allowed?'/products?q='+encodeURIComponent(query):null);
  const ingredients=useData<Product[]>(allowed&&tab==='recipes'?'/products':null);
  const recipes=useData<RecipeRow[]>(allowed&&tab==='recipes'?'/admin/recipes':null);
  const accounts=useData<Account[]>(allowed&&tab==='users'?'/admin/users':null);
  const [editProduct,setEditProduct]=useState<(Product & {diet?:string})>();
  const [editRecipe,setEditRecipe]=useState<RecipeInput>();
  const [editAccount,setEditAccount]=useState<Account>();
  const [remove,setRemove]=useState<{url:string;name:string}>();
  const [error,setError]=useState('');const [feedback,setFeedback]=useState('');const [busy,setBusy]=useState(false);
  async function act(task:()=>Promise<unknown>){
    if(busy)return;
    setError('');setFeedback('');setBusy(true);
    try{await task();summary.refresh();products.refresh();recipes.refresh();accounts.refresh();setEditProduct(undefined);setEditRecipe(undefined);setEditAccount(undefined);setRemove(undefined);setFeedback('Изменения сохранены');}
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <><PageTitle title={t('admin')}/>
  {!user?<SignInCard/>:!allowed?<p className="info-note"><ShieldCheck size={18}/> Доступ требует роли администратора.</p>:<div className="stack">
    <Status loading={summary.loading} error={summary.error}/><ErrorText message={error}/>{feedback&&<p className="success-note" role="status">{feedback}</p>}
    {summary.data&&<><div className="three-cols">{([['users','Аккаунты'],['products','Продукты'],['recipes','Рецепты'],['plans','Рационы'],['aiRequests','Запросы Gemini'],['aiErrors','Ошибки Gemini']] as const).map(([key,label])=><div className="card" key={key}><small className="muted">{label}</small><p className="big-stat">{number(summary.data![key])}</p></div>)}</div>
      <section className="card row-actions"><label className="row-actions"><input type="checkbox" checked={summary.data.aiEnabled} disabled={busy} onChange={e=>void act(()=>api.put('/admin/ai',{aiEnabled:e.target.checked}))}/> Внешний AI</label><span className="mode">{summary.data.aiConfigured?'Ключ настроен':'Локальный алгоритм'}</span></section></>}
    <section className="card"><div className="tab-row">{([['products','Продукты'],['recipes','Рецепты'],['users','Пользователи']] as const).map(([key,label])=><button className={'button '+(tab===key?'active':'')} key={key} onClick={()=>{setTab(key);setQuery('');}}>{label}</button>)}</div>
    {tab==='products'&&<><div className="toolbar"><input aria-label={t('search')} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Название продукта"/><button className="button primary" onClick={()=>setEditProduct({...cleanProduct,diet:'unknown'})}><Plus size={16}/>{t('add')}</button></div>
      <Status loading={products.loading} error={products.error} empty={!products.data?.length?t('empty'):undefined}/>
      {products.data?.filter(x=>!(x as Product & {ownerId?:number}).ownerId).map(x=><div className="line-item" key={x.id}><div className="line-item-main"><b>{x.name}</b><small>{x.category} · {x.calories} ккал · {x.price} ₸ / 100 г</small></div><button className="icon-button" title={t('edit')} onClick={()=>setEditProduct(x)}><Pencil size={15}/></button><button className="icon-button" title={t('remove')} onClick={()=>setRemove({url:'/products/'+x.id,name:x.name})}><Trash2 size={15}/></button></div>)}</>}
    {tab==='recipes'&&<><button className="button primary" onClick={()=>setEditRecipe(newRecipe)}><Plus size={16}/>{t('add')}</button>
      <Status loading={recipes.loading} error={recipes.error} empty={!recipes.data?.length?t('empty'):undefined}/>
      {recipes.data?.map(x=><div className="line-item" key={x.id}><div className="line-item-main"><b>{x.name}</b><small>{x.cookingTime} мин · {t(mealKeys[x.mealType])}</small></div><button className="icon-button" title={t('edit')} onClick={()=>setEditRecipe({...x,imageUrl:x.imageUrl.startsWith('/')?'':x.imageUrl})}><Pencil size={15}/></button><button className="icon-button" title={t('remove')} onClick={()=>setRemove({url:'/admin/recipes/'+x.id,name:x.name})}><Trash2 size={15}/></button></div>)}</>}
    {tab==='users'&&<><Status loading={accounts.loading} error={accounts.error} empty={!accounts.data?.length?t('empty'):undefined}/>
    {accounts.data?.map(x=><div className="line-item" key={x.id}><div className="line-item-main"><b>{x.fullName} {x.isDemo?'· Демо':''}</b><small>{x.email} · {x.role} {x.blocked?'· Заблокирован':''}</small></div>
      {x.id!==user.id&&<><button className="icon-button" title={t('edit')} onClick={()=>setEditAccount(x)}><Pencil size={15}/></button><button className="icon-button" title={t('remove')} onClick={()=>setRemove({url:'/admin/users/'+x.id,name:x.fullName})}><Trash2 size={15}/></button></>}</div>)}</>}
    </section>
    {editProduct&&<Modal title={editProduct.id?t('edit'):t('add')} close={()=>setEditProduct(undefined)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void act(()=>editProduct.id?api.put('/products/'+editProduct.id,editProduct):api.post('/products',editProduct));}}><ErrorText message={error}/><ProductFields value={editProduct} set={setEditProduct} admin/><button className="button primary" disabled={busy}>{t('save')}</button></form></Modal>}
    {editRecipe&&<Modal title={editRecipe.id?t('edit'):t('add')} close={()=>setEditRecipe(undefined)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void act(()=>editRecipe.id?api.put('/admin/recipes/'+editRecipe.id,editRecipe):api.post('/admin/recipes',editRecipe));}}><ErrorText message={error}/>
    <Field label="Название"><input required value={editRecipe.name} onChange={e=>setEditRecipe({...editRecipe,name:e.target.value})}/></Field>
    <Field label="Описание"><input value={editRecipe.description} onChange={e=>setEditRecipe({...editRecipe,description:e.target.value})}/></Field>
    <Field label="Фото (HTTPS)"><input type="url" value={editRecipe.imageUrl} onChange={e=>setEditRecipe({...editRecipe,imageUrl:e.target.value})}/></Field>
    <Field label="Инструкция"><textarea required value={editRecipe.instructions} onChange={e=>setEditRecipe({...editRecipe,instructions:e.target.value})}/></Field>
    <div className="form-grid"><Field label="Продолжительность, мин"><input required min={1} max={180} type="number" value={editRecipe.cookingTime} onChange={e=>setEditRecipe({...editRecipe,cookingTime:e.target.valueAsNumber})}/></Field>
    <Field label="Приём пищи"><select value={editRecipe.mealType} onChange={e=>setEditRecipe({...editRecipe,mealType:Number(e.target.value)})}>{mealKeys.map((x,i)=><option key={x} value={i}>{t(x)}</option>)}</select></Field></div>
    <Field label="Добавить ингредиент"><select value="" onChange={e=>{if(e.target.value)setEditRecipe({...editRecipe,ingredients:[...editRecipe.ingredients,{productId:Number(e.target.value),grams:100}]});}}><option value="">Выберите продукт</option>{ingredients.data?.filter(p=>!editRecipe.ingredients.some(i=>i.productId===p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
    {editRecipe.ingredients.map(i=><div className="line-item" key={i.productId}><b className="line-item-main">{ingredients.data?.find(p=>p.id===i.productId)?.name||i.productId}</b><input className="input" style={{width:84}} aria-label="Граммы" type="number" min={1} max={1500} required value={i.grams} onChange={e=>setEditRecipe({...editRecipe,ingredients:editRecipe.ingredients.map(i2=>i2.productId===i.productId?{...i2,grams:e.target.valueAsNumber}:i2)})}/><button className="icon-button" type="button" title={t('remove')} onClick={()=>setEditRecipe({...editRecipe,ingredients:editRecipe.ingredients.filter(i2=>i2.productId!==i.productId)})}><Trash2 size={15}/></button></div>)}
    <button className="button primary" disabled={busy||editRecipe.ingredients.length===0}>{t('save')}</button></form></Modal>}
    {editAccount&&<Modal title={editAccount.fullName} close={()=>setEditAccount(undefined)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void act(()=>api.put('/admin/users/'+editAccount.id,editAccount));}}><ErrorText message={error}/>
    <Field label="Роль"><select value={editAccount.role} onChange={e=>setEditAccount({...editAccount,role:e.target.value})}><option>User</option><option>Admin</option></select></Field>
    <label className="row-actions"><input type="checkbox" checked={editAccount.blocked} onChange={e=>setEditAccount({...editAccount,blocked:e.target.checked})}/> Заблокирован</label>
    <button className="button primary" disabled={busy}>{t('save')}</button></form></Modal>}
    {remove&&<Modal title={'Удалить «'+remove.name+'»?'} close={()=>setRemove(undefined)}><ErrorText message={error}/><button className="button danger" disabled={busy} onClick={()=>void act(()=>api.delete(remove.url))}>{t('remove')}</button></Modal>}
  </div>}</>;
}

