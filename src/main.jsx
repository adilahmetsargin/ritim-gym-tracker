import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {onIdTokenChanged,signOut} from 'firebase/auth';
import {collection,deleteDoc,doc,getDocs,onSnapshot,setDoc,writeBatch} from 'firebase/firestore';
import {auth,database} from './firebase.js';
import {SignIn} from './SignIn.jsx';
import {readWorkoutCsv} from './importWorkouts.js';
import {ActiveWorkout, makeSession, Progress, Programs, WorkoutSummary} from './Programs.jsx';
import {nextProgramWorkout,personalRecords} from './workoutMetrics.js';
import {ExerciseDetail, ExerciseLibrary, FormTips} from './FormTips.jsx';

const languageKey = 'ritim.language.v1';
const themeKey = 'ritim.theme.v1';
// Re-enable categories here when their tracking screens are ready to return.
const activeCategories = ['gym'];
const trainingAims = {
  strength:'Güçlenmek|Build strength',
  muscle:'Kas geliştirmek|Build muscle',
  routine:'Düzenli antrenman yapmak|Train consistently',
  fitness:'Genel kondisyonu artırmak|Improve fitness',
};
const bodyAreas = {
  full:'Tüm vücut|Full body', legs:'Bacak|Legs', glutes:'Kalça|Glutes',
  back:'Sırt|Back', chest:'Göğüs|Chest', shoulders:'Omuz|Shoulders',
  arms:'Kol|Arms', core:'Karın ve gövde|Core',
};
const categories = {
  gym: ['Gym', 'Hareket, set, ağırlık, tekrar|Exercise, sets, weight and reps', '#33274c', '#d3bbff', 'M6 7v10m-3-8v6m15-8v10m3-8v6M6 12h12'],
  book: ['Kitap|Reading', 'Sayfa ve okuma süresi|Pages and reading time', '#243d35', '#90e6bd', 'M12 5v15M3 4c4 0 6 0 9 2 3-2 5-2 9-2v14c-4 0-6 0-9 2-3-2-5-2-9-2z'],
  run: ['Yürüyüş / Koşu|Walk / Run', 'Mesafe, süre ve tempo|Distance, time and pace', '#453326', '#ffc48e', 'm2 13 5-1 4-6 4 2 4 7 3 1v4H8l-6-3zM12 10l3-1m-1 4 3-1'],
  water: ['Su|Water', 'Günlük su takibi|Daily water intake', '#24364e', '#9cc7ff', 'M12 3c2 4 6 7 6 11a6 6 0 0 1-12 0c0-4 4-7 6-11zm-3 12c0 1 1 2 2 2'],
  habit: ['Kendi alışkanlığın|Custom habit', 'Tamamlandı veya şablonla takip|Check off or track with a template', '#482c3d', '#ffaed6', 'M12 3l2.8 5.9 6.5.9-4.7 4.6 1.1 6.5-5.7-3.1-5.7 3.1 1.1-6.5-4.7-4.6 6.5-.9z'],
};
const translate = (locale, phrase) => {
  const [tr, en = tr] = phrase.split('|');
  return locale === 'en' ? en : tr;
};
const day = (date = new Date()) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
const normalize = value => value.trim().toLocaleLowerCase('tr');
const exercises = {
  squat:'Squat',
  bench:'Bench Press',
  deadlift:'Deadlift',
  row:'Barbell Row',
  pulldown:'Lat Pulldown',
  overhead:'Overhead Press',
  legpress:'Leg Press',
  legcurl:'Leg Curl',
  legextension:'Leg Extension',
  lunge:'Lunge',
  hipthrust:'Hip Thrust',
  rdl:'Romanian Deadlift',
  pullup:'Barfiks|Pull-up',
  pushup:'Şınav|Push-up',
  lateral:'Lateral Raise',
  curl:'Biceps Curl',
  triceps:'Triceps Pushdown',
  calf:'Calf Raise',
};
function exerciseId(name) {
  const search = normalize(name);
  return Object.keys(exercises).find(id=>exercises[id].split('|').some(label=>normalize(label)===search));
}
function movementKey(name) {
  const preset = exerciseId(name);
  return preset ? 'preset:'+preset : 'custom:'+normalize(name);
}
function movementName(item, t) {
  const preset = item.type==='gym' && exerciseId(item.name || '');
  return preset ? t(exercises[preset]) : item.name;
}
const sorted = items => [...items].sort((a, b) => b.date.localeCompare(a.date) || b.created-a.created);
function Icon({type}) {
  const [, , tone, ink, path] = categories[type];
  return <span className="icon" style={{'--tone':tone,'--icon':ink}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg></span>;
}
function week() {
  const start = new Date();
  start.setDate(start.getDate() - (start.getDay()+6)%7);
  return Array.from({length:7}, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate()+i);
    return day(date);
  });
}
const waterTarget = 2000;
const goals = [
  {type:'gym', title:'Antrenman günleri|Workout days', target:3, unit:'gün|days',
    measure:items=>new Set(items.map(item=>item.date)).size,
    praise:'Haftalık antrenman hedefini tamamladın. Salonda ritmi yakaladın!|You hit your weekly workout goal. You’re finding your rhythm!'},
  {type:'book', title:'Okunan sayfalar|Pages read', target:50, unit:'sayfa|pages',
    measure:items=>items.reduce((sum,item)=>sum+item.pages,0),
    praise:'Bu hafta 50 sayfa! Birkaç sayfa derken bayağı yol aldın.|50 pages this week! A few pages at a time really added up.'},
  {type:'run', title:'Yürüyüş / koşu mesafesi|Walking / running distance', target:10, unit:'km',
    measure:items=>items.reduce((sum,item)=>sum+item.km,0),
    praise:'Haftalık 10 km tamam! Adım adım topladın.|10 km this week! You made every step count.'},
  {type:'water', title:'İçilen su|Water intake', target:waterTarget, unit:'ml', daily:true,
    measure:items=>items.reduce((sum,item)=>sum+item.ml,0),
    praise:'Bugünkü su hedefine ulaştın. Şişeyi doldurmaya değdi!|You hit today’s water goal. Those refills paid off!'},
  {type:'habit', title:'Alışkanlık günleri|Habit days', target:3, unit:'gün|days',
    measure:items=>new Set(items.map(item=>item.date)).size,
    praise:'Bu hafta üç gün alışkanlığına vakit ayırdın. Helal!|You made time for your habits on three days this week. Nice work!'},
];

function goalProgress(logs, profile) {
  const today = day();
  const dates = week();
  return goals.filter(goal=>activeCategories.includes(goal.type)).map(goal=>{
    const items = logs.filter(item=>item.type===goal.type &&
      (goal.daily ? item.date===today : dates.includes(item.date)));
    return {...goal, target:goal.type==='gym' ? profile.days : goal.target, value:goal.measure(items)};
  });
}

function Goals({logs,labels,profile}) {
  const {t,number}=labels;
  return <section className="section">
    <h2>{t('Haftalık hedefin|Your weekly goal')}</h2>
    <p className="muted">{t(trainingAims[profile.aim])} · {profile.areas.map(area=>t(bodyAreas[area])).join(', ')}</p>
    <div className="goal-grid">{goalProgress(logs,profile).map(goal=>{
      const done=goal.value>=goal.target;
      const title=t(goal.title);
      return <article key={goal.type} className={done?'goal goal-done':'goal'}>
        <div className="goal-head"><Icon type={goal.type}/><div><h3>{title}</h3><small>{goal.daily?t('Bugün|Today'):t('Bu hafta|This week')}</small></div></div>
        <progress aria-label={title} max={goal.target} value={Math.min(goal.value,goal.target)}/>
        <div className="goal-foot"><span>{number(Math.round(goal.value*100)/100)} / {number(goal.target)} {t(goal.unit)}</span>
          {done && <strong>{t('✓ Tamamlandı|✓ Reached')}</strong>}</div>
      </article>;
    })}</div>
  </section>;
}

function useLabels(locale) {
  const t = phrase => translate(locale, phrase);
  const format = locale === 'en' ? 'en-US' : 'tr-TR';
  return {
    t, format,
    name: type => t(categories[type][0]),
    date: (value, options) => new Date(value+'T12:00:00').toLocaleDateString(format, options),
    number: value => Number(value).toLocaleString(format),
  };
}
function setDetails(sets, labels) {
  return sets.map(set => labels.number(set.kg)+' kg × '+set.reps).join(' · ');
}
function details(item, labels) {
  const {t, number} = labels;
  const kind = item.template || item.type;
  const minutes = value => number(value)+' '+t('dk|min');
  switch (kind) {
    case 'gym': return setDetails(item.sets, labels);
    case 'book': return [item.pages && number(item.pages)+' '+t(item.pages===1?'sayfa|page':'sayfa|pages'), item.minutes && minutes(item.minutes), item.endPage && t('Son sayfa|Last page')+' '+number(item.endPage), item.topic].filter(Boolean).join(' · ');
    case 'run': {
      const seconds = Math.round(item.minutes * 60 / item.km);
      return [number(item.km)+' km', minutes(item.minutes), Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' '+t('dk/km|min/km')].join(' · ');
    }
    case 'water': return number(item.ml)+' ml';
    default: return t('Tamamlandı|Done');
  }
}
function Entries({items, labels, onEdit}) {
  const {t, date, name} = labels;
  if (!items.length) return <div className="panel"><p className="muted">{t('Bu seçimde henüz kayıt yok.|No entries yet.')}</p></div>;
  return sorted(items).map(item => <article className="entry" key={item.id}>
    <Icon type={item.type}/><div className="info"><strong>{movementName(item,t) || name(item.type)}</strong><p className="muted">{details(item, labels)}</p></div>
    <time dateTime={item.date}>{date(item.date,{day:'numeric',month:'short'})}</time>
    <button className="plain" onClick={()=>onEdit(item)}>{t('Düzenle|Edit')}</button>
  </article>);
}
function Today({logs, labels, onAdd, onEdit, profile, onPrograms, activeSession, nextWorkout, onStart}) {
  const {t, date, number, name} = labels;
  const current = day();
  const items = logs.filter(item => item.date===current);
  const water = items.filter(item=>item.type==='water').reduce((sum,item)=>sum+item.ml,0);
  const last = sorted(logs.filter(item=>item.type==='gym'))[0];
  const nextName=nextWorkout && (nextWorkout.program.days?.[nextWorkout.dayIndex]?.title || nextWorkout.program.title);
  return <>
    <p className="date">{date(current,{weekday:'long',day:'numeric',month:'long'})}</p>
    <h1>{t('Antrenman günlüğün|Your workout log')}</h1>
    <p className="muted">{items.length ? number(items.length)+' '+t(items.length===1?'kayıt bugün eklendi.|entry added today.':'kayıt bugün eklendi.|entries added today.') : t('Bugünkü hareketlerini ve setlerini kaydet.|Log today’s exercises and sets.')}</p>
    <section className="hero"><strong>{t('ANTRENMAN|WORKOUT')}</strong><h2>{t('Gym günlüğü|Gym log')}</h2>
      <p>{last ? t('Son hareketin|Last exercise')+' · '+movementName(last,t) : t('Hareketlerini ve setlerini kaydet.|Log your exercises and sets.')}</p>
      {!activeSession && nextName && <p className="next-workout"><strong>{t('Sıradaki antrenman|Up next')} · {nextName}</strong>
        {nextName!==nextWorkout.program.title && <span>{nextWorkout.program.title}</span>}</p>}
      <div className="actions">
        <button className="primary" onClick={activeSession || !nextWorkout ? onPrograms : ()=>onStart(nextWorkout.program,nextWorkout.dayIndex)}>
          {activeSession?t('Antrenmana dön|Resume workout'):nextWorkout?t('Antrenmanı başlat|Start workout'):t('Programdan başlat|Start from a program')}
        </button>
        {!activeSession && nextWorkout && <button className="plain" onClick={onPrograms}>{t('Başka gün seç|Choose another workout')}</button>}
        <button className="plain" onClick={()=>onAdd('gym')}>{t('+ Hareket ekle|+ Add exercise')}</button>
      </div>
    </section>
    <Goals logs={logs} labels={labels} profile={profile}/>
    {activeCategories.length>1 && <section><h2>{t('Kategoriler|Categories')}</h2><div className="grid">
      {activeCategories.map(type=>[type,categories[type]]).map(([type, [, sub]]) => <article className="card" key={type}>
        <Icon type={type}/><div><h3>{name(type)}</h3><p className="muted">{type==='water' && water ? number(water)+' / '+number(waterTarget)+' ml '+t('bugün|today') : t(sub)}</p></div>
        <button className="plus" aria-label={t('Kayıt ekle|Add entry')+' · '+name(type)} onClick={()=>onAdd(type)}>+</button>
      </article>)}
    </div></section>}
    <section className="section"><h2>{t('Bugünkü kayıtlar|Today’s entries')}</h2><Entries items={items} labels={labels} onEdit={onEdit}/></section>

  </>;
}
function History({logs, labels, onEdit, filters, setFilters}) {
  const {t, date, number, name} = labels;
  const {category, month, query} = filters;
  const normalized = normalize(query);
  const items = logs.filter(item=>(category==='all'||category===item.type) && (!month||item.date.startsWith(month)) && (normalize(movementName(item,t)||name(item.type)).includes(normalized) || normalize(item.name||'').includes(normalized)));
  const dates = week();
  const weekly = logs.filter(item=>item.type===category && dates.includes(item.date));
  const gym = (category==='gym' || activeCategories.length===1) && normalized ? logs.filter(item=>item.type==='gym' && movementKey(item.name)===movementKey(query)) : [];
  const habits = category==='habit' ? [...new Map(logs.filter(item=>item.type==='habit' && normalize(item.name).includes(normalized)).map(item=>[normalize(item.name),item.name]))] : [];
  return <>
    <h1>{t('Geçmiş|History')}</h1><p className="muted">{t('Antrenman kayıtlarını aya ve hareket adına göre incele.|Browse your workouts by month and exercise.')}</p>
    <div className="filters">
      {activeCategories.length>1 && <label>{t('Kategori|Category')}<select value={category} onChange={e=>setFilters({...filters,category:e.target.value})}><option value="all">{t('Tümü|All')}</option>{activeCategories.map(type=><option key={type} value={type}>{name(type)}</option>)}</select></label>}
      <label>{t('Ay|Month')}<select value={month} onChange={e=>setFilters({...filters,month:e.target.value})}><option value="">{t('Tüm aylar|All months')}</option>{[...new Set([day().slice(0,7),...logs.map(item=>item.date.slice(0,7))])].sort().reverse().map(value=><option key={value} value={value}>{date(value+'-01',{month:'long',year:'numeric'})}</option>)}</select></label>
      <label>{t('Ara|Search')}<input type="search" value={query} onChange={e=>setFilters({...filters,query:e.target.value})} placeholder={t('Hareket adı|Exercise name')}/></label>
    </div>
    {!!gym.length && <p>{t('En yüksek ağırlık|Heaviest weight')} <strong>{number(Math.max(...gym.flatMap(item=>item.sets.map(set=>set.kg))))} kg</strong> · {gym.length} {t(gym.length===1?'kayıt|entry':'kayıt|entries')}</p>}
    {category==='run' && <p>{t('Bu hafta|This week')} <strong>{number(weekly.reduce((sum,item)=>sum+item.km,0))} km</strong></p>}
    {category==='book' && <p>{t('Bu hafta|This week')} <strong>{number(weekly.reduce((sum,item)=>sum+item.pages,0))} {t('sayfa|pages')}</strong> · {number(weekly.reduce((sum,item)=>sum+item.minutes,0))} {t('dk|min')}</p>}
    {habits.map(([key, habit])=><div key={key}><strong>{habit} · {t('Bu hafta|This week')}</strong><div className="range">{dates.map(value=>{
      const done = weekly.some(item=>item.date===value && normalize(item.name)===key);
      return <span key={value} className={done?'done':''} aria-label={date(value,{weekday:'long'})+', '+(done?t('tamamlandı|done'):t('kayıt yok|no entry'))}>{date(value,{weekday:'short'})}{done?' ✓':''}</span>;
    })}</div></div>)}
    {category==='all' || category==='gym' ? <Progress logs={logs.filter(item=>item.type==='gym')} labels={labels} keyFor={movementKey} nameFor={item=>movementName(item,t)}/> : null}
    <section className="section"><Entries items={items} labels={labels} onEdit={onEdit}/></section>
  </>;
}
const blankSet = () => ({kg:'', reps:''});
const positive = {type:'number',min:1,step:1,inputMode:'numeric'};
function Editor({type, item, logs, labels, busy, onClose, onSave, onDelete, onExerciseDetails}) {
  const {t, name} = labels;
  const modal = useRef(null);
  const [entryName, setName] = useState(item?.name || '');
  const initialExercise = item?.name ? (exerciseId(item.name) ? 'preset:'+exerciseId(item.name) : 'saved:'+item.name) : '';
  const [exercise, setExercise] = useState(initialExercise);
  const savedExercises = [...new Map([...sorted(logs), item].filter(log=>log?.type==='gym' && log.name && !exerciseId(log.name))
    .map(log=>[normalize(log.name),log.name])).values()];
  function selectExercise(value) {
    setExercise(value);
    if (value.startsWith('preset:')) setName(translate('en',exercises[value.slice(7)]));
    else if (value.startsWith('saved:')) setName(value.slice(6));
    else setName('');
  }
  const [date, setDate] = useState(item?.date || day());
  const [templateOverride, setTemplate] = useState(item ? item.template || 'habit' : null);
  const [sets, setSets] = useState(item?.sets || [blankSet()]);
  const [ml, setMl] = useState(item?.ml ?? 250);
  const [error, setError] = useState('');
  const previous = sorted(logs.filter(log=>log.type===type && log.id!==item?.id && log.date<=date && log.name && entryName.trim() && ((type==='gym' ? movementKey(log.name) : normalize(log.name))===(type==='gym' ? movementKey(entryName) : normalize(entryName)))));
  const kind = type==='habit' ? templateOverride || previous[0]?.template || 'habit' : type;
  const last = previous[0] && (previous[0].template || previous[0].type)===kind ? previous[0] : previous.find(log=>(log.template || log.type)===kind);
  const nameLabel = {gym:'Hareket|Exercise',book:'Kitap adı|Book title',habit:'Alışkanlık adı|Habit name'};
  const placeholders = {gym:'Örn. Squat|e.g. Squat', book:'Örn. Kürk Mantolu Madonna|e.g. The Hobbit', habit:'Örn. Dil pratiği|e.g. Language practice'};
  const suggestions = [...new Set(logs.filter(log=>log.type===type && log.name).map(log=>log.name))];
  useEffect(()=>{modal.current.showModal();},[]);
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const number = field => Number(values.get(field));
    const record = {id:item?.id || (crypto.randomUUID?.() || Date.now()+'-'+Math.random()), created:item?.created || Date.now(), type, date:String(values.get('date')), name:entryName.trim()};
    if (item?.sessionId) record.sessionId=item.sessionId;
    if (item?.programId) {
      record.programId=item.programId;
      record.programDayIndex=item.programDayIndex;
    }
    if (nameLabel[type] && !record.name) return setError(t('Bir ad gir.|Enter a name.'));
    if (type==='habit') {
      if (kind!=='habit') record.template = kind;
      if (logs.some(log=>log.type===type && log.id!==record.id && log.date===record.date && normalize(log.name)===normalize(record.name))) {
        return setError(t('Bu alışkanlık o gün için zaten kayıtlı. Geçmişten düzenleyebilirsin.|This habit already has an entry for that day. You can edit it in History.'));
      }
    }
    if (kind==='gym') record.sets = sets.map(set=>({kg:Number(set.kg),reps:Number(set.reps)}));
    if (kind==='book') {
      Object.assign(record,{pages:number('pages'),minutes:number('minutes'),endPage:number('endPage')});
      if (type==='habit') record.topic = String(values.get('topic')||'').trim();
      if (!record.pages && !record.minutes && !record.endPage && !record.topic) return setError(t('En az bir takip alanı doldur.|Fill in at least one tracking field.'));
    }
    if (kind==='run') Object.assign(record,{km:number('km'),minutes:number('minutes')});
    if (kind==='water') record.ml = number('ml');
    try { await onSave(record); } catch { setError(t('Kayıt saklanamadı. Tarayıcı depolama ayarlarını kontrol et.|Could not save. Check your browser storage settings.')); }
  }
  function updateSet(index, field, value) {
    setSets(current=>current.map((set,i)=>i===index?{...set,[field]:value}:set));
  }
  return <dialog ref={modal} aria-label={name(type)} onClose={onClose}><form onSubmit={submit}>
    <div className="dialog-head"><h2>{name(type)} · {item?t('Düzenle|Edit'):t('Yeni kayıt|New entry')}</h2><button className="plain" type="button" aria-label={t('Kapat|Close')} onClick={()=>modal.current.close()}>×</button></div>
    <label>{t('Tarih|Date')}<input name="date" type="date" required max={day()} defaultValue={date} onInput={e=>setDate(e.target.value)}/></label>
    {type==='gym' && <>
      <label>{t('Hareket|Exercise')}<select required value={exercise} onChange={e=>selectExercise(e.target.value)}>
        <option value="" disabled>{t('Hareket seç|Choose an exercise')}</option>
        <optgroup label={t('Temel hareketler|Common exercises')}>
          {Object.entries(exercises).map(([id,label])=><option key={id} value={'preset:'+id}>{t(label)}</option>)}
        </optgroup>
        {!!savedExercises.length && <optgroup label={t('Kendi hareketlerin|Your exercises')}>
          {savedExercises.map(value=><option key={value} value={'saved:'+value}>{value}</option>)}
        </optgroup>}
        <option value="new">{t('+ Yeni hareket ekle|+ Add a new exercise')}</option>
      </select></label>
      {exercise==='new' && <label>{t('Yeni hareket adı|New exercise name')}<input autoFocus required maxLength={120} value={entryName} onChange={e=>setName(e.target.value)} placeholder={t('Örn. Face Pull|e.g. Face Pull')}/></label>}
    </>}
    {type!=='gym' && nameLabel[type] && <><label>{t(nameLabel[type])}<input value={entryName} onChange={e=>setName(e.target.value)} required maxLength={120} list="names" placeholder={t(placeholders[type])}/></label>
      <datalist id="names">{suggestions.map(value=><option key={value} value={value}/>)}</datalist></>}
    {type==='habit' && <label>{t('Takip şablonu|Tracking template')}<select value={kind} onChange={e=>{setTemplate(e.target.value);setError('');}}>
      <option value="habit">{t('Tamamlandı işareti|Simple check-off')}</option>
      {['gym','book','run','water'].map(value=><option key={value} value={value}>{name(value)}</option>)}
    </select></label>}
    {kind==='gym' && <>
      <FormTips name={entryName} t={t} onDetails={onExerciseDetails}/>
      {last && <p className="previous">{t('Son kayıt|Last entry')} · {setDetails(last.sets, labels)}</p>}
      <fieldset><legend>{t('Setler|Sets')}</legend>{sets.map((set,i)=><div className="set" key={i}>
        <span>{i+1}</span>
        <input aria-label={t('Ağırlık (kg)|Weight (kg)')} placeholder="kg" type="number" min="0" step="any" inputMode="decimal" value={set.kg} onChange={e=>updateSet(i,'kg',e.target.value)} required/>
        <input aria-label={t('Tekrar|Reps')} placeholder={t('Tekrar|Reps')} {...positive} value={set.reps} onChange={e=>updateSet(i,'reps',e.target.value)} required/>
        <button type="button" className="plain" aria-label={t('Seti kaldır|Remove set')} disabled={sets.length===1} onClick={()=>setSets(current=>current.filter((_,index)=>index!==i))}>×</button>
      </div>)}</fieldset>
      <div className="actions"><button type="button" className="plain" onClick={()=>setSets(current=>[...current,blankSet()])}>{t('+ Set ekle|+ Add set')}</button>
        {last && <button type="button" className="plain" onClick={()=>setSets(last.sets)}>{t('Son setleri kopyala|Copy last sets')}</button>}</div>
    </>}
    {kind==='book' && <>
      <div className="split"><label>{t('Okunan sayfa|Pages read')}<input name="pages" {...positive} defaultValue={item?.pages || ''}/></label>
        <label>{t('Süre (dk)|Time (min)')}<input name="minutes" {...positive} defaultValue={item?.minutes || ''}/></label></div>
      {type==='habit' ? <label>{t('Konu|Topic')}<input name="topic" defaultValue={item?.topic || ''} maxLength={200}/></label> :
        <label>{t('Kaldığın sayfa (isteğe bağlı)|Last page (optional)')}<input name="endPage" {...positive} defaultValue={item?.endPage || ''}/></label>}
      {!!last?.endPage && <p className="previous">{t('Son kayıtta kaldığın sayfa|Last page in previous entry')} · {last.endPage}</p>}
    </>}
    {kind==='run' && <div className="split" key="run"><label>{t('Mesafe (km)|Distance (km)')}<input name="km" type="number" min=".01" step="any" inputMode="decimal" defaultValue={item?.km} required/></label>
      <label>{t('Süre (dk)|Time (min)')}<input name="minutes" {...positive} defaultValue={(item?.template || item?.type)===kind ? item?.minutes : ''} required/></label></div>}
    {kind==='water' && <><label>{t('Miktar (ml)|Amount (ml)')}<input name="ml" {...positive} value={ml} onChange={e=>setMl(e.target.value)} required/></label>
      <div className="actions"><button type="button" className="plain" onClick={()=>setMl(250)}>{t('Bardak|Glass')} · 250 ml</button><button type="button" className="plain" onClick={()=>setMl(500)}>{t('Şişe|Bottle')} · 500 ml</button></div></>}
    {kind==='habit' && <p className="muted">{t('Kaydedince seçtiğin gün tamamlandı olarak işaretlenir.|Saving marks the selected day as done.')}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary submit" disabled={busy}>{t('Kaydet|Save')}</button>
    {item && <button type="button" className="plain" onClick={async()=>{if(window.confirm(t('Bu kayıt silinsin mi?|Delete this entry?'))) {try {await onDelete(item.id);} catch {setError(t('Kayıt silinemedi.|Could not delete the entry.'));}}}}>{t('Kaydı sil|Delete entry')}</button>}
  </form></dialog>;
}

function exportCsv(logs, locale, labels) {
  const {t, name} = labels;
  const columns = ['Tarih|Date','Kategori|Category','Ad|Name','Set','Ağırlık (kg)|Weight (kg)','Tekrar|Reps','Sayfa|Pages','Süre (dk)|Time (min)','Son sayfa|Last page','Mesafe (km)|Distance (km)','Su (ml)|Water (ml)','Tamamlandı|Done','Şablon|Template','Konu|Topic'];
  const rows = [columns.map(t)];
  const decimal = value => value == null ? '' : locale==='tr' ? String(value).replace('.',',') : String(value);
  for (const item of sorted(logs)) {
    const base = [item.date,name(item.type),item.name];
    const habit = item.type==='habit' ? t('Evet|Yes') : '';
    const template = item.template ? name(item.template) : '';
    if (item.sets) item.sets.forEach((set,i)=>rows.push([...base,i+1,decimal(set.kg),set.reps,'','','','','',habit,template,'']));
    else rows.push([...base,'','','',item.pages,item.minutes,item.endPage,decimal(item.km),item.ml,habit,template,item.topic]);
  }
  const csv = rows.map(row=>row.map(value=>{
    let cell=String(value??'');
    if (/^[\s]*[=+@-]|^[\t\r\n]/.test(cell)) cell="'"+cell;
    return '"'+cell.replaceAll('"','""')+'"';
  }).join(locale==='tr'?';':',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href=url;
  link.download='ritim-'+day()+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function TrainingSetup({profile, labels, onSave, onClose}) {
  const {t} = labels;
  const [areas,setAreas] = useState(profile?.areas || []);
  const [error,setError] = useState('');
  function toggleArea(area) {
    setAreas(current=>{
      if (current.includes(area)) return current.filter(value=>value!==area);
      return area==='full' ? ['full'] : [...current.filter(value=>value!=='full'),area];
    });
    setError('');
  }
  async function submit(event) {
    event.preventDefault();
    if (!areas.length) return setError(t('En az bir odak bölgesi seç.|Select at least one focus area.'));
    const fields = new FormData(event.currentTarget);
    const optionalNumber = key=>fields.get(key)==='' ? null : Number(fields.get(key));
    try {
      await onSave({height:optionalNumber('height'),weight:optionalNumber('weight'),
        aim:fields.get('aim'),days:Number(fields.get('days')),areas});
    } catch { setError(t('Profil kaydedilemedi. Tarayıcı depolama ayarlarını kontrol et.|Could not save your profile. Check browser storage settings.')); }
  }
  return <section className="setup">
    <h1>{profile?t('Antrenman profilin|Your training profile'):t('Antrenman hedefini belirle|Set your training goal')}</h1>
    <p className="muted">{t('Haftalık hedefini seç. Ritim ilerlemeni antrenman yaptığın günlere göre takip eder.|Choose a weekly goal. Ritim tracks progress by the days you work out.')}</p>
    <form className="panel setup-form" onSubmit={submit}>
      <div className="split">
        <label>{t('Boy (cm)|Height (cm)')}<input name="height" type="number" min="1" step="any" inputMode="decimal" defaultValue={profile?.height ?? ''} placeholder={t('İsteğe bağlı|Optional')}/></label>
        <label>{t('Kilo (kg)|Weight (kg)')}<input name="weight" type="number" min="1" step="any" inputMode="decimal" defaultValue={profile?.weight ?? ''} placeholder={t('İsteğe bağlı|Optional')}/></label>
      </div>
      <label>{t('Antrenman amacın|Training aim')}<select name="aim" required defaultValue={profile?.aim || ''}>
        <option value="" disabled>{t('Bir amaç seç|Choose an aim')}</option>
        {Object.entries(trainingAims).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
      </select></label>
      <fieldset><legend>{t('Odak bölgelerin|Focus areas')}</legend><div className="focus-areas">
        {Object.entries(bodyAreas).map(([id,label])=><button type="button" className="plain" key={id} aria-pressed={areas.includes(id)} onClick={()=>toggleArea(id)}>{t(label)}</button>)}
      </div></fieldset>
      <label>{t('Haftada kaç gün antrenman yapmayı hedefliyorsun?|How many days a week do you want to work out?')}
        <select name="days" required defaultValue={profile?.days || ''}>
          <option value="" disabled>{t('Gün sayısı seç|Choose days per week')}</option>
          {Array.from({length:7},(_,i)=>i+1).map(days=><option key={days} value={days}>{days} {t(days===1?'gün|day':'gün|days')}</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary submit">{profile?t('Profili kaydet|Save profile'):t('Antrenmana başla|Start training')}</button>
      {profile && <button type="button" className="plain" onClick={onClose}>{t('Vazgeç|Cancel')}</button>}
    </form>
  </section>;
}

function Migration({uid, t}) {
  const [status,setStatus]=useState(null);
  const [busy,setBusy]=useState(false);
  async function upload(event) {
    const file=event.target.files[0];
    event.target.value='';
    if(!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const records=await readWorkoutCsv(file);
      if(!records.length) {setStatus('CSV dosyasında Gym kaydı bulunamadı.|No Gym entries found in the CSV.');return;}
      const workouts=collection(database,'users',uid,'workouts');
      const existing=new Set((await getDocs(workouts)).docs.map(entry=>entry.id));
      const pending=records.filter(record=>!existing.has(record.id));
      for(let i=0;i<pending.length;i+=400) {
        const batch=writeBatch(database);
        for(const record of pending.slice(i,i+400)) batch.set(doc(workouts,record.id),record);
        await batch.commit();
      }
      setStatus(pending.length?'Gym kayıtları aktarıldı.|Gym entries imported.':'Bu kayıtlar zaten aktarılmış.|These entries have already been imported.');
    } catch {
      setStatus('Aktarım tamamlanamadı. Ritim’den indirdiğin CSV’yi kontrol edip tekrar dene.|Import did not finish. Check your Ritim CSV and try again.');
    } finally {setBusy(false);}
  }
  return <section className="section panel"><h2>{t('Eski Gym kayıtlarını aktar|Import previous Gym entries')}</h2>
    <label>{t('Eski Ritim sitesinden indirdiğin CSV|CSV downloaded from the previous Ritim site')}<input type="file" accept=".csv,text/csv" onChange={upload} disabled={busy}/></label>
    {status && <p role="status">{t(status)}</p>}
  </section>;
}
function Dashboard({user, labels, onSignOut}) {
  const {t}=labels;
  const uid=user.uid;
  const [profile,setProfile]=useState(undefined);
  const [logs,setLogs]=useState(null);
  const [programs,setPrograms]=useState(null);
  const draftKey='ritim.workout-draft.v1.'+uid;
  const [session,setSession]=useState(()=>{
    try {return JSON.parse(localStorage.getItem(draftKey)||'null');}
    catch {return null;}
  });
  const [summary,setSummary]=useState(null);
  const [readError,setReadError]=useState(false);
  const [view,setView]=useState('today');
  const [filters,setFilters]=useState({category:'all',month:day().slice(0,7),query:''});
  const [editor,setEditor]=useState(null);
  const [exerciseDetail,setExerciseDetail]=useState(null);
  const [toast,setToast]=useState(null);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    const profileRef=doc(database,'users',uid);
    const workouts=collection(profileRef,'workouts');
    const onError=()=>setReadError(true);
    const removeProfile=onSnapshot(profileRef,snapshot=>setProfile(snapshot.exists()?snapshot.data():null),onError);
    const removeLogs=onSnapshot(workouts,snapshot=>setLogs(snapshot.docs.map(entry=>({...entry.data(),id:entry.id}))),onError);
    const removePrograms=onSnapshot(collection(profileRef,'programs'),snapshot=>{
      setPrograms(snapshot.docs.map(entry=>({...entry.data(),id:entry.id})).sort((a,b)=>a.title.localeCompare(b.title)));
    },onError);
    return ()=>{removeProfile();removeLogs();removePrograms();};
  },[uid]);
  useEffect(()=>{
    if(!toast) return;
    const timer=setTimeout(()=>setToast(null),toast.praise || toast.recordSet ? 6500 : 3500);
    return ()=>clearTimeout(timer);
  },[toast]);
  function changeSession(next) {
    setSession(next);
    try {
      if(next) localStorage.setItem(draftKey,JSON.stringify(next));
      else localStorage.removeItem(draftKey);
    } catch {}
  }
  function reachedGoal(previous, next) {
    const before=goalProgress(previous,profile).find(goal=>goal.type==='gym');
    const after=goalProgress(next,profile).find(goal=>goal.type==='gym');
    return before.value<after.target && after.value>=after.target;
  }
  async function finishSession(entries) {
    const prior=logs.filter(log=>log.sessionId!==session.id);
    const batch=writeBatch(database);
    for(const entry of entries) batch.set(doc(database,'users',uid,'workouts',entry.id),entry);
    const goal=reachedGoal(prior,[...prior,...entries]);
    const records=personalRecords(prior.filter(log=>log.date<=session.date),entries,movementKey);
    await batch.commit();
    setSummary({title:session.title,entries,records,goal});
    setView('summary');
    changeSession(null);
  }
  async function saveWorkout(record) {
    if(saving) throw Error();
    setSaving(true);
    try {
      const next=[...logs.filter(log=>log.id!==record.id),record];
      const recordSet=!editor?.item && personalRecords(logs.filter(log=>log.date<=record.date),[record],movementKey)[0];
      const praise=reachedGoal(logs,next) ? goals.find(goal=>goal.type==='gym').praise : null;
      await setDoc(doc(database,'users',uid,'workouts',record.id),record);
      setEditor(null);
      setToast({message:'Kayıt kaydedildi.|Entry saved.',praise,recordSet});
    } finally {setSaving(false);}
  }
  async function deleteWorkout(id) {
    await deleteDoc(doc(database,'users',uid,'workouts',id));
    setEditor(null);
    setToast({message:'Kayıt silindi.|Entry deleted.'});
  }
  const onEdit=item=>setEditor({type:item.type,item});
  const enabledLogs=(logs || []).filter(item=>activeCategories.includes(item.type));
  function startProgram(program,dayIndex=0) {
    if(!session) changeSession(makeSession(program,enabledLogs,day(),movementKey,dayIndex));
    setView('session');
  }
  const nextWorkout=nextProgramWorkout(programs || [],enabledLogs);
  return <>
    <div className="account-bar">
      {profile && <nav aria-label={t('Ana menü|Main menu')}>
        <button className="tab" aria-current={view==='today'?'page':undefined} onClick={()=>setView('today')}>{t('Bugün|Today')}</button>
        <button className="tab" aria-current={['programs','session','summary'].includes(view)?'page':undefined} onClick={()=>setView(session?'session':'programs')}>{t('Programlar|Programs')}</button>
        <button className="tab" aria-current={view==='history'?'page':undefined} onClick={()=>setView('history')}>{t('Geçmiş|History')}</button>
        <button className="tab" aria-current={view==='exercises'?'page':undefined} onClick={()=>setView('exercises')}>{t('Hareketler|Exercises')}</button>
        <button className="tab" aria-current={view==='profile'?'page':undefined} onClick={()=>setView('profile')}>{t('Profil|Profile')}</button>
      </nav>}
      {profile && <button className="plain" onClick={()=>exportCsv(logs || [],labels.format==='en-US'?'en':'tr',labels)}>{t('CSV indir|Download CSV')}</button>}
      <button className="plain" onClick={onSignOut}>{t('Çıkış yap|Sign out')}</button>
    </div>
    {readError ? <p className="error" role="alert">{t('Hesap verilerine ulaşılamadı. Sayfayı yenileyip tekrar dene.|Could not access account data. Refresh and try again.')}</p> :
     profile===undefined || !logs || !programs ? <p role="status">{t('Hesabın yükleniyor…|Loading your account…')}</p> :
     !profile || view==='profile' ? <>
       <TrainingSetup profile={profile} labels={labels} onClose={()=>setView('today')} onSave={async next=>{
         await setDoc(doc(database,'users',uid),next);
         setProfile(next);
         setView('today');
       }}/>
       {!!profile && <Migration uid={uid} t={t}/>}
     </> : view==='session' && session ? <ActiveWorkout labels={labels} session={session}
         onChange={changeSession} onFinish={finishSession} onExerciseDetails={setExerciseDetail} onCancel={()=>{changeSession(null);setView('programs');}}/> :
       view==='summary' && summary ? <WorkoutSummary labels={labels} summary={summary} onClose={()=>setView('today')}/> :
       view==='programs' ? <Programs labels={labels} programs={programs} keyFor={movementKey}
         options={[...new Set([...Object.values(exercises).map(value=>t(value)),...enabledLogs.map(item=>movementName(item,t))])]}
         onSave={program=>setDoc(doc(database,'users',uid,'programs',program.id),program)}
         onDelete={id=>deleteDoc(doc(database,'users',uid,'programs',id))}
         onStart={startProgram}/> :
       view==='exercises' ? <ExerciseLibrary t={t} format={labels.format} onDetails={setExerciseDetail}/> :
       view==='history' ? <History logs={enabledLogs} labels={labels} onEdit={onEdit} filters={filters} setFilters={setFilters}/> :
       <Today logs={enabledLogs} labels={labels} profile={profile} activeSession={session} nextWorkout={nextWorkout} onStart={startProgram} onPrograms={()=>setView(session?'session':'programs')} onEdit={onEdit} onAdd={type=>setEditor({type})}/>}
    {editor && <Editor {...editor} logs={enabledLogs} labels={labels} busy={saving} onClose={()=>setEditor(null)} onSave={saveWorkout} onDelete={deleteWorkout} onExerciseDetails={setExerciseDetail}/>}
    {exerciseDetail && <ExerciseDetail name={exerciseDetail} t={t} onClose={()=>setExerciseDetail(null)}/>}
    <div id="toast" role="status" className={toast?.praise || toast?.recordSet?'celebration':undefined}>
      {toast && <>
        {toast.praise && <><strong>{t('✦ Hedefe ulaştın!|✦ Goal reached!')}</strong><span>{t(toast.praise)}</span></>}
        {toast.recordSet && <><strong>{t('✦ Yeni kişisel rekor!|✦ New personal record!')}</strong><span>{movementName({type:'gym',name:toast.recordSet.name},t)} · {labels.number(toast.recordSet.kg)} kg × {toast.recordSet.reps}</span></>}
        {!toast.praise && !toast.recordSet && t(toast.message)}
      </>}
    </div>
  </>;
}
function App() {
  const [locale,setLocale]=useState(()=>{
    try {return localStorage.getItem(languageKey)==='en'?'en':'tr';} catch {return 'tr';}
  });
  const [theme,setTheme]=useState(()=>{
    try {
      const value=localStorage.getItem(themeKey);
      return value==='light' || value==='dark' ? value : 'system';
    } catch {return 'system';}
  });
  useEffect(()=>{
    document.documentElement.dataset.theme=theme;
    try {localStorage.setItem(themeKey,theme);} catch {}
  },[theme]);
  const [session,setSession]=useState(undefined);
  const [signOutError,setSignOutError]=useState(false);
  const labels=useLabels(locale);
  const {t}=labels;
  useEffect(()=>onIdTokenChanged(auth,user=>setSession(user?{user,verified:user.emailVerified}:null)),[]);
  useEffect(()=>{
    document.documentElement.lang=locale;
    document.title='Ritim · '+translate(locale,'Antrenman günlüğü|Workout log');
    try {localStorage.setItem(languageKey,locale);} catch {}
  },[locale]);
  return <>
    <header><div className="bar">
      <div className="brand"><span className="logo" aria-hidden="true">∿</span>Ritim</div>
      <div className="preferences">
        <select className="theme-select" aria-label={t('Tema|Theme')} value={theme} onChange={e=>setTheme(e.target.value)}>
          <option value="system">{t('Sistem|System')}</option>
          <option value="light">{t('Açık|Light')}</option>
          <option value="dark">{t('Gece|Dark')}</option>
        </select>
        <select className="language" aria-label={t('Dil|Language')} value={locale} onChange={e=>setLocale(e.target.value)}><option value="tr">TR</option><option value="en">EN</option></select>
      </div>
    </div></header>
    <main>
      {signOutError && <p className="error" role="alert">{t('Çıkış yapılamadı. Tekrar dene.|Could not sign out. Try again.')}</p>}
      {session===undefined ? <p role="status">{t('Yükleniyor…|Loading…')}</p> :
       session?.verified ? <Dashboard key={session.user.uid} user={session.user} labels={labels} onSignOut={()=>signOut(auth).catch(()=>setSignOutError(true))}/> :
       <SignIn t={t} user={session?.user} onVerified={()=>setSession({user:auth.currentUser,verified:true})}/>}
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
