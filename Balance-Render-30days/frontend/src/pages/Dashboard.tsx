import { ArrowDownRight, ArrowRight, CalendarDays, Coffee, Droplet, Flame, Leaf, Plus, Scale, Sparkles, TrendingUp, Utensils, Wheat, Moon, CircleDot } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageTitle, Ring, SignInCard, Status } from '../components/UI';
import { FoodModal } from './Food';
import { useSession } from '../contexts/Session';
import { useData } from '../hooks/useData';
import { api, errorMessage, formatDate, localDate, number } from '../services/api';
import type { MealItem, Nutrients, Plan, Profile, Targets } from '../types';

export type Day = { date:string; weight:number | null; water:number; activity:number; nutrients:Nutrients };
export interface Stats { profile:Profile|null; targets:Targets|null; initialWeight:number|null; series:Day[]; weeks:{date:string;calories:number;water:number;activity:number;steps:number}[]; meals:MealItem[]; waterToday:number }
export const mealKeys=['breakfast','lunch','dinner','snack'];
export const mealIcons=[Coffee,Utensils,Moon,Wheat];
export const mealColors=['amber','green','purple','rose'];
const demoTargets:Targets={calories:2100,protein:120,fat:70,carbohydrates:240,water:2000,bmr:1500,tdee:2100,bmi:24,personalized:true};
const demoMacros={calories:1340,protein:82,fat:48,carbohydrates:146};
const emptyMacros={calories:0,protein:0,fat:0,carbohydrates:0};
const demoMeals=['Овсянка с ягодами','Боул с лососем','Курица с овощами','Греческий йогурт'];
const demoKcal=[380,560,0,400];
const pct=(value:number,target:number)=>target?Math.round(value*100/target):0;

export function Trend({data,field='weight',color='#27936a'}:{data:{date:string;[key:string]:unknown}[];field?:string;color?:string}) {
  const {i18n,t}=useTranslation();
  if (!data.some(x=>x[field]!==null&&x[field]!==undefined)) return <p className="empty">{t('noWeight')}</p>;
  const values=data.map(row=>row[field]).filter((v):v is number=>typeof v==='number');
  const min=Math.floor(Math.min(...values)-.5);
  const max=Math.ceil(Math.max(...values)+.5);
  return <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:8,left:0,right:8,bottom:0}}>
    <defs><linearGradient id={'fill-'+field} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={.21}/><stop offset="100%" stopColor={color} stopOpacity={0}/></linearGradient></defs>
    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="5 5"/>
    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize:11,fill:'var(--muted)'}} tickFormatter={d=>formatDate(d,i18n.language)} minTickGap={14}/>
    <YAxis width={39} domain={field==='weight'?[min,max]:[0,'auto']} axisLine={false} tickLine={false} tick={{fontSize:11,fill:'var(--muted)'}} tickFormatter={value=>number(value,1)}/>
    <Tooltip labelFormatter={date=>formatDate(date,i18n.language)} contentStyle={{borderRadius:12,background:'var(--surface)',border:'1px solid var(--line)',color:'var(--ink)'}} formatter={value=>[number(Number(value),1),field==='weight'?t('weightNow'):t(field)]}/>
    <Area dataKey={field} type="monotone" stroke={color} fill={'url(#fill-'+field+')'} strokeWidth={2.5} connectNulls activeDot={{r:5}} dot={values.length===1}/>
  </AreaChart></ResponsiveContainer></div>;
}

export function Dashboard() {
  const {t,i18n}=useTranslation();
  const {user}=useSession();
  const date=localDate();
  const stats=useData<Stats>(user?'/statistics?date='+date:null);
  const plans=useData<Plan[]>(user?'/mealplans':null);
  const [modal,setModal]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [busy,setBusy]=useState(false);
  const sample=!user;
  const targets=sample?demoTargets:stats.data?.targets;
  const series=sample?[76.6,76.5,76.7,76.1,76.3,75.9,75.8].map((weight,i)=>{const day=new Date();day.setDate(day.getDate()+i-6);return {date:localDate(day),weight};}):stats.data?.series||[];
  const macros=sample?demoMacros:stats.data?.series.at(-1)?.nutrients||emptyMacros;
  const water=sample?1250:stats.data?.waterToday||0;
  const waterGoal=targets?.water||0;
  const glasses=Array.from({length:8},(_,i)=>i<Math.floor(Math.min(8,waterGoal?water*8/waterGoal:0)));
  const weight=sample?75.8:stats.data?.profile?.currentWeight;
  const goal=sample?72:stats.data?.profile?.targetWeight;
  const initial=sample?78:stats.data?.initialWeight;
  const percent=weight!==undefined&&goal!==undefined&&initial!=null?(initial===goal?(weight===goal?100:0):Math.max(0,Math.min(100,Math.round((initial-weight)*100/(initial-goal))))):0;
  const remaining=(targets?.calories||0)-macros.calories;
  const hour=new Date().getHours();
  const name=user?.fullName.trim().split(/\s+/)[0] || (i18n.language==='en'?'Alina':i18n.language==='kk'?'Алина':'Алина');
  const currentPlan=plans.data?.find(p=>p.items.some(x=>x.date===date));
  const quickWater=async()=>{
    if(busy)return;
    setBusy(true);
    try { await api.post('/water',{ date,amountMl:250 }); stats.refresh();setFeedback('+250 '+t('ml')); }
    catch(e){setFeedback(errorMessage(e));} finally {setBusy(false);}
  };
  return <>
    <PageTitle title={t(hour<12?'greeting':hour<18?'afternoon':'evening',{name})} subtitle={t('overview')} actions={user?<button className="button primary" onClick={()=>setModal(true)}><Plus size={19}/>{t('addFood')}</button>:<Link className="button primary" to="/diary"><Plus size={19}/>{t('addFood')}</Link>}/>
    <section className="hero">
      <div className="hero-photo"/>
      <div className="hero-copy"><div className="hero-kicker"><Leaf size={14}/>{t('heroLabel')}</div><h2>{t('heroTitle')}</h2><p>{t('heroDescription')}</p>
        <Link to="/plans" className="button hero-button">{t('openPlan')}<ArrowRight size={16}/></Link></div>
    </section>
    <div className="dashboard-section-heading"><h2>{t('today')}</h2>{sample||user?.isDemo?<span className="sample"><CircleDot size={12}/>{t('demoNotice')}</span>:<span className="date-tag"><CalendarDays size={15}/>{formatDate(date,i18n.language,{day:'numeric',month:'long'})}</span>}</div>
    <Status loading={stats.loading && !!user} error={stats.error}/>
    <div className="metrics">
      <section className="card metric calories"><div className="metric-heading"><span className="icon-chip amber"><Flame size={19}/></span><h3>{t('dailyBalance')}</h3><Link className="metric-link" aria-label={t('details')} to="/diary"><ArrowRight size={17}/></Link></div>
        <div className="calorie-main"><Ring value={pct(macros.calories,targets?.calories||0)} size={133} stroke={8}><strong>{number(macros.calories)}</strong><small>{t('kcal')}</small></Ring>
        <div className="calorie-labels"><div><span>{t('goal')}</span><b>{targets?.calories?number(targets.calories):'—'} <small>{t('kcal')}</small></b></div>
        <div><span>{t(remaining<0?'overGoal':'remaining')}</span><b className="green-text">{targets?.calories?number(Math.abs(remaining)):'—'} <small>{t('kcal')}</small></b></div></div></div>
        <div className="macro-grid">{([['protein','protein','green'],['fat','fat','amber'],['carbohydrates','carbs','blue']] as const).map(([key,label,color])=><div key={key} className={'macro '+color}><span>{t(label)}</span><div className="mini-bar"><i style={{width:Math.min(100,pct(macros[key],targets?.[key]||0))+'%'}}/></div><b>{number(macros[key])} <small>/ {targets?.[key]||'—'} {t('grams')}</small></b></div>)}</div>
      </section>
      <section className="card metric water-card"><div className="metric-heading"><span className="icon-chip blue"><Droplet size={19}/></span><h3>{t('waterToday')}</h3><Link className="metric-link" aria-label={t('details')} to="/water"><ArrowRight size={17}/></Link></div>
        <div className="simple-number">{number(water)} <small>/ {waterGoal?number(waterGoal):'—'} {t('ml')}</small></div>
        <div className="water-icons" aria-label={pct(water,waterGoal)+'%'}>{glasses.map((filled,i)=><Droplet key={i} className={filled?'filled':''} size={24} strokeWidth={1.55}/>)}</div>
        <div className="metric-caption"><span>{t('remaining')}</span><b className="blue-text">{waterGoal?number(Math.max(0,waterGoal-water)):'—'} {t('ml')}</b></div>
        {user?<button className="button water-button" disabled={busy} onClick={()=>void quickWater()}><Plus size={16}/>250 {t('ml')}</button>:<Link to="/water" className="button water-button"><Plus size={16}/>250 {t('ml')}</Link>}
        {feedback&&<small role="status">{feedback}</small>}
      </section>
      <section className="card metric weight-card"><div className="metric-heading"><span className="icon-chip purple"><Scale size={19}/></span><h3>{t('weightGoal')}</h3><Link className="metric-link" aria-label={t('details')} to="/progress"><ArrowRight size={17}/></Link></div>
        <div className="simple-number">{weight===undefined?'—':number(weight,1)} <small>{t('kg')}</small></div>
        <div className="metric-caption"><span>{t('goal')}</span><b>{goal===undefined?'—':number(goal,1)} {t('kg')}</b></div>
        <div className="mini-bar weight-bar"><i style={{width:percent+'%'}}/></div>
        {initial!=null && weight!==undefined?<div className="weight-change"><ArrowDownRight size={16}/><b>{weight-initial>0?'+':''}{number(weight-initial,1)} {t('kg')}</b><span>· {percent}%</span></div>:<div className="weight-change">{t('dailyGoal')}</div>}
        <Link to="/progress" className="button weight-button">{t('recordWeight')}</Link>
      </section>
    </div>
    <div className="dashboard-bottom">
      <section className="card dashboard-meals"><div className="section-title"><h2><Utensils size={18}/>{t('mealToday')}</h2><Link to="/diary" className="text-button">{t('viewDiary')}<ArrowRight size={15}/></Link></div>
        {mealKeys.map((key,i)=>{const Icon=mealIcons[i];const entries=stats.data?.meals.filter(x=>x.mealType===i)||[];const planned=currentPlan?.items.find(x=>x.date===date&&x.mealType===i); const kcal=sample?demoKcal[i]:entries.reduce((sum,x)=>sum+x.totals.calories,0);
          return <Link to={'/diary?meal='+i} className="meal-row" key={key}><span className={'icon-chip '+mealColors[i]}><Icon size={18}/></span><span className="meal-info"><b>{t(key)}</b><small>{sample?demoMeals[i]:entries.length?entries.map(x=>x.name).join(', '):planned?.recipe.name||t('noMeals')}</small></span><span className="meal-kcal">{kcal>0?number(kcal)+' '+t('kcal'):'—'}</span><ArrowRight size={14}/></Link>;
        })}
      </section>
      <section className="card dashboard-trend"><div className="section-title"><h2><TrendingUp size={20}/>{t('weightTrend')}</h2><span className="date-tag">{t('last7')}</span></div><Trend data={series}/></section>
    </div>
    <section className="card recommendation"><span className="icon-chip green"><Sparkles size={20}/></span><div><h2>{t('recommendation')}</h2><p>{t('recommendationText')}</p></div><Link to="/assistant" aria-label={t('chat')} className="metric-link"><ArrowRight size={19}/></Link></section>
    {modal&&(user?<FoodModal date={date} meal={0} close={()=>setModal(false)} saved={()=>{stats.refresh();setModal(false);}}/>:<SignInCard/>)}
  </>;
}

