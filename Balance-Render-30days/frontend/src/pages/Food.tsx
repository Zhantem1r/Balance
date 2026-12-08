import { Apple, Barcode, Camera, Copy, Heart, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorText, Field, Modal, PageTitle, SignInCard, Status } from '../components/UI';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, localDate, number } from '../services/api';
import type { MealItem, Product, Recipe } from '../types';
import { mealColors, mealIcons, mealKeys } from './Dashboard';

export const categories=['Овощи','Фрукты','Мясо','Рыба','Молочные продукты','Крупы','Хлеб и выпечка','Напитки','Орехи','Сладости','Готовые блюда','Кухня Казахстана'];
export const cleanProduct:Product={id:0,name:'',category:'Готовые блюда',calories:0,protein:0,fat:0,carbohydrates:0,fiber:0,price:0,portion:100,barcode:'',imageUrl:'',dataSource:'Введено пользователем',isDemo:false,allergens:'unknown'};
type ProductFormValue=Product & {diet?:string};
export function ProductFields({value,set,admin=false}: {value:ProductFormValue;set:(product:ProductFormValue)=>void;admin?:boolean}) {
  const {t}=useTranslation();
  const numeric=[['calories','Калории'],['protein','Белки'],['fat','Жиры'],['carbohydrates','Углеводы'],['fiber','Клетчатка'],['portion','Порция, г'],['price','Цена за 100 г, ₸']] as const;
  return <div className="form-grid"><Field label={t("Название")}><input required value={value.name} maxLength={120} onChange={e=>set({...value,name:e.target.value})}/></Field><Field label={t("Категория")}><select value={value.category} onChange={e=>set({...value,category:e.target.value})}>{categories.map(x=><option key={x} value={x}>{t(x)}</option>)}</select></Field>
    {numeric.map(([key,label])=><Field key={key} label={t(label)}><input type="number" min={key==='portion'?1:0} step=".1" required value={value[key]} onChange={e=>set({...value,[key]:e.target.valueAsNumber})}/></Field>)}
    <Field label={t("Фото (HTTPS)")}><input type="url" value={value.imageUrl||''} onChange={e=>set({...value,imageUrl:e.target.value})}/></Field>
    {admin&&<><Field label="Источник пищевой ценности"><input value={value.dataSource} onChange={e=>set({...value,dataSource:e.target.value})}/></Field>
    <Field label="Аллергены через запятую (например, milk, egg)"><input value={value.allergens} onChange={e=>set({...value,allergens:e.target.value})}/></Field><Field label="Тип рациона"><select value={value.diet||'unknown'} onChange={e=>set({...value,diet:e.target.value})}><option value="unknown">Не определён</option><option value="any">Обычный</option><option value="vegetarian">Вегетарианский</option><option value="vegan">Веганский</option></select></Field><label><input type="checkbox" checked={value.isDemo} onChange={e=>set({...value,isDemo:e.target.checked})}/> Демонстрационные данные</label></>}
  </div>;
}
export function FoodModal({date,meal,close,saved,product}: {date:string;meal:number;close:()=>void;saved:()=>void;product?:Product}) {
  const {t}=useTranslation();
  const [selected,setSelected]=useState(product);
  const [query,setQuery]=useState('');
  const listing=useData<Product[]>(selected?null:'/products?q='+encodeURIComponent(query));
  const [form,setForm]=useState<Product|null>(product&&product.id===0?product:null);
  const [grams,setGrams]=useState(product?.portion||100);
  const [type,setType]=useState(meal);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [barcode,setBarcode]=useState('');
  const [scanner,setScanner]=useState(false);
  const video=useRef<HTMLVideoElement>(null);
  const scanned=useRef(false);
  async function lookup(value=barcode) {
    setBusy(true); setError('');
    try { const result=(await api.get<Product>('/products/barcode/'+encodeURIComponent(value))).data;setSelected(result);setForm(result.id?null:result);setGrams(result.portion); }
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  useEffect(()=>{
    if(!scanner)return;
    type Detection={detect:(source:HTMLVideoElement)=>Promise<{rawValue:string}[]>};
    const Constructor=(window as unknown as {BarcodeDetector?:new (options:{formats:string[]})=>Detection}).BarcodeDetector;
    if(!Constructor||!navigator.mediaDevices?.getUserMedia){setError('Распознавание камерой недоступно в этом браузере. Введите штрихкод вручную.');setScanner(false);return;}
    const detector=new Constructor({formats:['ean_13','ean_8','upc_a','upc_e','code_128']});
    let disposed=false;let stream:MediaStream|undefined;let timer=0;
    scanned.current=false;
    async function frame(){
      if(disposed||!video.current)return;
      try{
        if(video.current.readyState>=2){
          const found=(await detector.detect(video.current))[0]?.rawValue;
          if(found && !disposed && !scanned.current){scanned.current=true;setBarcode(found);setScanner(false);void lookup(found);return;}
        }
        if(!disposed)timer=window.setTimeout(()=>void frame(),250);
      }catch{if(!disposed){setError('Не удалось считать штрихкод. Попробуйте ручной ввод.');setScanner(false);}}
    }
    navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}}).then(media=>{
      if(disposed){media.getTracks().forEach(track=>track.stop());return;}
      stream=media;if(video.current){video.current.srcObject=media;void frame();}
    }).catch(()=>{if(!disposed){setError('Нет доступа к камере. Введите штрихкод вручную.');setScanner(false);}});
    return ()=>{disposed=true;window.clearTimeout(timer);stream?.getTracks().forEach(track=>track.stop());};
  },[scanner]);
  async function submit(event:FormEvent) {
    event.preventDefault();setBusy(true);setError('');
    try {
      const actual=form ? (await api.post<Product>('/products?privateProduct=true',form)).data : selected;
      if(!actual){setError('Выберите продукт.');return;}
      if(form){setSelected(actual);setForm(null);}
      await api.post('/diary/items',{date,mealType:type,productId:actual.id,quantityGrams:grams});saved();
    }catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <Modal title={t('addFood')} close={close}><form className="form-stack" onSubmit={submit}>
    <ErrorText message={error}/>
    {scanner&&<video className="scan-video" ref={video} autoPlay playsInline muted/>}
    {!selected&&!form&&<>
      <div className="toolbar"><input aria-label={t('search')} placeholder={t("Поиск продукта…")} value={query} onChange={e=>setQuery(e.target.value)} autoFocus/>
      <button className="icon-button" type="button" title="Камера" onClick={()=>setScanner(!scanner)}><Camera size={17}/></button></div>
      <div className="toolbar"><input aria-label={t("Штрихкод")} inputMode="numeric" placeholder={t("Штрихкод")} maxLength={14} value={barcode} onChange={e=>setBarcode(e.target.value.replace(/\D/g,''))}/><button type="button" className="button" disabled={busy||barcode.length<8} onClick={()=>void lookup()}><Barcode size={17}/> {t("Найти")}</button></div>
      <Status loading={listing.loading} error={listing.error} empty={!listing.data?.length?t("Продукты не найдены"):undefined}/>
      <div className="search-list">{listing.data?.slice(0,30).map(p=><button type="button" key={p.id} className="search-result" onClick={()=>{setSelected(p);setGrams(p.portion);}}><b>{p.name}</b><small>{p.calories} {t('kcal')} / 100 г</small></button>)}</div>
      <button type="button" className="text-button" onClick={()=>setForm({...cleanProduct})}><Plus size={16}/> {t("Свой продукт")}</button>
    </>}
    {selected&&!form&&<div className="line-item"><span className="icon-chip green"><Apple size={19}/></span><div className="line-item-main"><b>{selected.name}</b><small>{number(selected.calories*grams/100)} {t('kcal')} · {selected.dataSource}</small></div><button type="button" className="text-button" onClick={()=>setSelected(undefined)}>{t('edit')}</button></div>}
    {form&&<><small className="muted">{t("Проверьте пищевую ценность на 100 г перед добавлением.")}</small><ProductFields value={form} set={setForm}/></>}
    <div className="form-grid"><Field label={t("Приём пищи")}><select value={type} onChange={e=>setType(Number(e.target.value))}>{mealKeys.map((key,i)=><option value={i} key={key}>{t(key)}</option>)}</select></Field>
      <Field label={t("Порция, г")}><input required type="number" min="1" max="3000" step=".1" value={grams} onChange={e=>setGrams(e.target.valueAsNumber)}/></Field></div>
    <div className="form-actions"><button className="button primary" disabled={busy||(!selected&&!form)} type="submit">{t('add')}</button><button className="button" type="button" onClick={close}>{t('cancel')}</button></div>
  </form></Modal>;
}

export function Diary() {
  const {t}=useTranslation();const {user}=useSession();const [params]=useSearchParams();
  const [date,setDate]=useState(localDate);
  const [modal,setModal]=useState<number|null>(null);
  const [edit,setEdit]=useState<MealItem|null>(null);
  const [copy,setCopy]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const data=useData<MealItem[]>(user?'/diary?date='+date:null);
  const preferred=Math.max(0,Math.min(3,Number(params.get('meal'))||0));
  const entries=data.data||[];
  async function action(run:()=>Promise<unknown>){setError('');setFeedback('');try{await run();setEdit(null);setCopy(null);data.refresh();setFeedback(t("Сохранено"));}catch(e){setError(errorMessage(e));}}
  return <><PageTitle title={t('diary')} subtitle={date===localDate()?t('today'):date} actions={user&&<button className="button primary" onClick={()=>setModal(preferred)}><Plus size={18}/>{t('addFood')}</button>}/>
  {!user?<SignInCard/>:<>
    <div className="toolbar"><Field label={t("Дата")}><input type="date" value={date} min="2000-01-01" onChange={e=>e.target.value&&setDate(e.target.value)}/></Field></div>
    <div className="three-cols" style={{marginBottom:12}}><div className="card"><small className="muted">{t('calories')}</small><p className="big-stat">{number(entries.reduce((s,x)=>s+x.totals.calories,0))} <small>{t('kcal')}</small></p></div><div className="card"><small className="muted">{t('protein')}</small><p className="big-stat">{number(entries.reduce((s,x)=>s+x.totals.protein,0))} <small>{t('grams')}</small></p></div><div className="card"><small className="muted">{t('fat')} / {t('carbs')}</small><p className="big-stat">{number(entries.reduce((s,x)=>s+x.totals.fat,0))} / {number(entries.reduce((s,x)=>s+x.totals.carbohydrates,0))}</p></div></div>
    <Status loading={data.loading} error={data.error}/><ErrorText message={error}/>{feedback&&<div role="status" className="success-note">{feedback}</div>}
    <div className="two-cols">{mealKeys.map((key,i)=>{const Icon=mealIcons[i];const list=entries.filter(x=>x.mealType===i);return <section key={key} className="card">
      <div className="section-title"><h2><span className={'icon-chip '+mealColors[i]}><Icon size={17}/></span>{t(key)}</h2><div className="row-actions"><button className="icon-button" title={t('add')} onClick={()=>setModal(i)}><Plus size={17}/></button>{list.length>0&&<button className="icon-button" title={t("Скопировать")} onClick={()=>setCopy(i)}><Copy size={15}/></button>}</div></div>
      {!list.length&&<p className="empty">{t('empty')}</p>}
      {list.map(entry=><div className="line-item" key={entry.id}><div className="line-item-main"><b>{entry.name}</b><small>{number(entry.quantityGrams,1)} г · {number(entry.totals.calories)} {t('kcal')} · Б {number(entry.totals.protein,1)} / Ж {number(entry.totals.fat,1)} / У {number(entry.totals.carbohydrates,1)}</small></div>
        <button className="icon-button" title={t('edit')} onClick={()=>setEdit(entry)}><Pencil size={15}/></button><button className="icon-button" title={t('remove')} onClick={()=>void action(()=>api.delete('/diary/items/'+entry.id))}><Trash2 size={15}/></button></div>)}
    </section>;})}</div>
    {modal!==null&&<FoodModal date={date} meal={modal} close={()=>setModal(null)} saved={()=>{setModal(null);data.refresh();setFeedback(t("Добавлено в дневник"));}}/>}
    {edit&&<Modal title={t("Изменить порцию")} close={()=>setEdit(null)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void action(()=>api.put('/diary/items/'+edit.id,{quantityGrams:edit.quantityGrams}));}}>
    <ErrorText message={error}/><Field label={t("Граммы")}><input value={edit.quantityGrams} required type="number" min={1} max={3000} step=".1" onChange={e=>setEdit({...edit,quantityGrams:e.target.valueAsNumber})}/></Field><button className="button primary">{t('save')}</button></form></Modal>}
    {copy!==null&&<Modal title={t("Копировать приём пищи")} close={()=>setCopy(null)}><form className="form-stack" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void action(()=>api.post('/diary/copy',{from:date,to:form.get('date'),mealType:copy}));}}>
      <ErrorText message={error}/><Field label={t("Дата назначения")}><input type="date" name="date" required/></Field><button className="button primary">{t('save')}</button></form></Modal>}
  </>}</>;
}

export function ProductCard({product,favorite,toggle,log}: {product:Product;favorite?:boolean;toggle?:()=>void;log?:()=>void}) {
  const {t}=useTranslation();
  return <article className="card product-card">
    {product.imageUrl?<img className="product-thumb" src={product.imageUrl} alt="" loading="lazy"/>:<span className="icon-chip green"><Apple size={19}/></span>}
    <div><h3>{product.name}</h3><small className="muted">{t(product.category)}</small></div>
    <b>{number(product.calories)} {t('kcal')} / 100 {t('grams')}</b><div className="product-stat"><span>Б {number(product.protein,1)}</span><span>Ж {number(product.fat,1)}</span><span>У {number(product.carbohydrates,1)}</span><span>Клетчатка {number(product.fiber,1)} г</span></div>
    <small className="muted">{product.dataSource || (product.isDemo?t('demoNotice'):'')} · ≈ {number(product.price)} ₸ / 100 г</small>
    <div className="row-actions">{log&&<button className="button" onClick={log}><Plus size={15}/>{t('add')}</button>}{toggle&&<button className="icon-button" aria-pressed={favorite} aria-label={t('favorites')} onClick={toggle}><Heart size={18} fill={favorite?'currentColor':'none'}/></button>}</div>
  </article>;
}
export function Catalog() {
  const {t}=useTranslation();const {user}=useSession();
  const [query,setQuery]=useState('');const [category,setCategory]=useState('');const [sort,setSort]=useState('');
  const [selected,setSelected]=useState<Product|null>(null);const [scan,setScan]=useState(false);const [status,setStatus]=useState('');
  const params=new URLSearchParams({q:query,category,sort});
  const products=useData<Product[]>('/products?'+params);
  const favorites=useData<{products:Product[];recipes:Recipe[]}>(user?'/favorites':null);
  const ids=new Set(favorites.data?.products.map(p=>p.id));
  async function toggle(id:number){try{await api.put('/favorites/products/'+id+'?enabled='+!ids.has(id));favorites.refresh();}catch(e){setStatus(errorMessage(e));}}
  return <><PageTitle title={t('catalog')} subtitle={t("Пищевая ценность указана на 100 г")} actions={user?<button className="button" onClick={()=>setScan(true)}><Barcode size={17}/> {t("Штрихкод")}</button>:<Link to="/auth" className="button">{t('signIn')}</Link>}/>
    <div className="toolbar"><div className="row-actions"><Search size={16}/><input style={{flex:1}} aria-label={t('search')} placeholder={t("Найти продукт")} value={query} onChange={e=>setQuery(e.target.value)}/></div>
      <select aria-label={t("Категория")} value={category} onChange={e=>setCategory(e.target.value)}><option value="">{t("Все категории")}</option>{categories.map(x=><option key={x} value={x}>{t(x)}</option>)}</select>
      <select aria-label={t("Сортировка")} value={sort} onChange={e=>setSort(e.target.value)}><option value="">{t("По названию")}</option><option value="calories">{t("По калорийности")}</option><option value="protein">{t("По содержанию белка")}</option></select>
    </div><Status loading={products.loading} error={products.error} empty={!products.data?.length?t("Продукты не найдены"):undefined}/>{status&&<p className="info-note" role="status">{status}</p>}
    <div className="catalog-grid">{products.data?.map(product=><ProductCard key={product.id} product={product} favorite={ids.has(product.id)} toggle={user?()=>void toggle(product.id):undefined} log={user?()=>setSelected(product):undefined}/>)}</div>
    {(selected||scan)&&<FoodModal date={localDate()} meal={0} product={selected||undefined} close={()=>{setSelected(null);setScan(false);}} saved={()=>{setSelected(null);setScan(false);products.refresh();setStatus(t("Добавлено в дневник"));}}/>}
  </>;
}
export function Favorites() {
  const {t}=useTranslation();const {user}=useSession();
  const entries=useData<{products:Product[];recipes:Recipe[]}>(user?'/favorites':null);
  const [selected,setSelected]=useState<Product|null>(null);const [error,setError]=useState('');
  async function remove(kind:string,id:number){try{await api.put('/favorites/'+kind+'/'+id+'?enabled=false');entries.refresh();}catch(e){setError(errorMessage(e));}}
  return <><PageTitle title={t('favorites')}/>{!user?<SignInCard/>:<><Status loading={entries.loading} error={entries.error} empty={!entries.data?.products.length&&!entries.data?.recipes.length?t('empty'):undefined}/><ErrorText message={error}/>
    <div className="catalog-grid">{entries.data?.products.map(p=><ProductCard key={p.id} product={p} favorite toggle={()=>void remove('products',p.id)} log={()=>setSelected(p)}/>)}
    {entries.data?.recipes.map(r=><article key={'r'+r.id} className="card product-card"><h3>{r.name}</h3><p>{number(r.calories)} {t('kcal')} · {r.cookingTime} мин</p><details><summary>{t("Рецепт")}</summary><p className="recipe-steps">{r.instructions}</p></details><button className="button" onClick={()=>void remove('recipes',r.id)}>{t('remove')}</button></article>)}</div>
    {selected&&<FoodModal date={localDate()} meal={0} product={selected} close={()=>setSelected(null)} saved={()=>setSelected(null)}/>}</>}</>;
}

