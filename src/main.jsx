import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {onIdTokenChanged,signOut} from 'firebase/auth';
import {collection,deleteDoc,doc,FieldPath,getDocs,onSnapshot,setDoc,updateDoc,writeBatch} from 'firebase/firestore';
import {auth,database} from './firebase.js';
import {SignIn} from './SignIn.jsx';
import {readWorkoutCsv} from './importWorkouts.js';
import {ActiveWorkout, makeSession, Progress, Programs, WorkoutSummary} from './Programs.jsx';
import {cleanExerciseNote,mostRecentExerciseNote,nextProgramWorkout,personalRecords} from './workoutMetrics.js';
import {ExerciseDetail, ExerciseLibrary, FormTips} from './FormTips.jsx';
import {exerciseDetails,findExercise} from './exerciseForm.js';
import {WorkoutHistory} from './WorkoutHistory.jsx';
import {StrengthProgress} from './StrengthProgress.jsx';
import {BodyMeasurements} from './BodyMeasurements.jsx';
import {ExerciseNoteInput,PreviousExerciseNote} from './ExerciseNote.jsx';
import {translate} from './locales/index.js';

const languageKey = 'ritim.language.v1';
const themeKey = 'ritim.theme.v1';
// Re-enable categories here when their tracking screens are ready to return.
const activeCategories = ['gym'];
const trainingAims = {
  strength:'app.buildStrength',
  muscle:'app.buildMuscle',
  routine:'app.trainConsistently',
  fitness:'app.improveFitness',
};
const bodyAreas = {
  full:'app.fullBody', legs:'app.legs', glutes:'guide.hipThrust.area',
  back:'app.back', chest:'app.chest', shoulders:'guide.lateralRaise.area',
  arms:'app.arms', core:'app.core',
};
const categories = {
  gym: ['Gym', 'app.exerciseSetsWeightAndReps', '#33274c', '#d3bbff', 'M6 7v10m-3-8v6m15-8v10m3-8v6M6 12h12'],
  book: ['app.reading', 'app.pagesAndReadingTime', '#243d35', '#90e6bd', 'M12 5v15M3 4c4 0 6 0 9 2 3-2 5-2 9-2v14c-4 0-6 0-9 2-3-2-5-2-9-2z'],
  run: ['app.walkRun', 'app.distanceTimeAndPace', '#453326', '#ffc48e', 'm2 13 5-1 4-6 4 2 4 7 3 1v4H8l-6-3zM12 10l3-1m-1 4 3-1'],
  water: ['app.water', 'app.dailyWaterIntake', '#24364e', '#9cc7ff', 'M12 3c2 4 6 7 6 11a6 6 0 0 1-12 0c0-4 4-7 6-11zm-3 12c0 1 1 2 2 2'],
  habit: ['app.customHabit', 'app.checkOffOrTrackWithA', '#482c3d', '#ffaed6', 'M12 3l2.8 5.9 6.5.9-4.7 4.6 1.1 6.5-5.7-3.1-5.7 3.1 1.1-6.5-4.7-4.6 6.5-.9z'],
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
  pullup:'app.pullUp',
  pushup:'app.pushUp',
  lateral:'Lateral Raise',
  curl:'Biceps Curl',
  triceps:'Triceps Pushdown',
  calf:'Calf Raise',
};
const registeredExerciseNames=new Set(Object.values(exercises).map(label=>translate('en',label)));
for(const name of Object.keys(exerciseDetails)) {
  if(!registeredExerciseNames.has(name)) exercises[name]=name;
}
function exerciseId(name) {
  const search = normalize(name);
  const guide=findExercise(name);
  return Object.keys(exercises).find(id=>['tr','en'].some(locale=>normalize(translate(locale,exercises[id]))===search) ||
    (guide && translate('en',exercises[id])===guide));
}
function movementKey(name) {
  const preset = exerciseId(name);
  return preset ? 'preset:'+preset : 'custom:'+normalize(name);
}
function movementName(item, t) {
  const preset = item.type==='gym' && exerciseId(item.name || '');
  const label=preset && exercises[preset];
  return label?.startsWith('app.') ? t(label) : item.name;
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
  {type:'gym', title:'app.workoutDays', target:3, unit:'app.days',
    measure:items=>new Set(items.map(item=>item.date)).size,
    praise:'app.youHitYourWeeklyWorkoutGoal'},
  {type:'book', title:'app.pagesRead', target:50, unit:'app.pages',
    measure:items=>items.reduce((sum,item)=>sum+item.pages,0),
    praise:'app.50PagesThisWeekAFew'},
  {type:'run', title:'app.walkingRunningDistance', target:10, unit:'km',
    measure:items=>items.reduce((sum,item)=>sum+item.km,0),
    praise:'app.10KmThisWeekYouMade'},
  {type:'water', title:'app.waterIntake', target:waterTarget, unit:'ml', daily:true,
    measure:items=>items.reduce((sum,item)=>sum+item.ml,0),
    praise:'app.youHitTodaySWaterGoal'},
  {type:'habit', title:'app.habitDays', target:3, unit:'app.days',
    measure:items=>new Set(items.map(item=>item.date)).size,
    praise:'app.youMadeTimeForYourHabits'},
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
    <h2>{t('app.yourWeeklyGoal')}</h2>
    <p className="muted">{t(trainingAims[profile.aim])} · {profile.areas.map(area=>t(bodyAreas[area])).join(', ')}</p>
    <div className="goal-grid">{goalProgress(logs,profile).map(goal=>{
      const done=goal.value>=goal.target;
      const title=t(goal.title);
      return <article key={goal.type} className={done?'goal goal-done':'goal'}>
        <div className="goal-head"><Icon type={goal.type}/><div><h3>{title}</h3><small>{goal.daily?t('app.today'):t('app.thisWeek')}</small></div></div>
        <progress aria-label={title} max={goal.target} value={Math.min(goal.value,goal.target)}/>
        <div className="goal-foot"><span>{number(Math.round(goal.value*100)/100)} / {number(goal.target)} {t(goal.unit)}</span>
          {done && <strong>{t('app.reached')}</strong>}</div>
      </article>;
    })}</div>
  </section>;
}

function useLabels(locale) {
  const t = (key,values) => translate(locale,key,values);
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
  const minutes = value => number(value)+' '+t('app.min');
  switch (kind) {
    case 'gym': return setDetails(item.sets, labels);
    case 'book': return [item.pages && number(item.pages)+' '+t(item.pages===1?'app.page':'app.pages'), item.minutes && minutes(item.minutes), item.endPage && t('app.lastPage')+' '+number(item.endPage), item.topic].filter(Boolean).join(' · ');
    case 'run': {
      const seconds = Math.round(item.minutes * 60 / item.km);
      return [number(item.km)+' km', minutes(item.minutes), Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' '+t('app.minKm')].join(' · ');
    }
    case 'water': return number(item.ml)+' ml';
    default: return t('app.done');
  }
}
function Entries({items, labels, onEdit}) {
  const {t, date, name} = labels;
  if (!items.length) return <div className="panel"><p className="muted">{t('app.noEntriesYet')}</p></div>;
  return sorted(items).map(item => <article className="entry" key={item.id}>
    <Icon type={item.type}/><div className="info"><strong>{movementName(item,t) || name(item.type)}</strong><p className="muted">{details(item, labels)}</p>{item.note && <p className="exercise-note-text">{item.note}</p>}</div>
    <time dateTime={item.date}>{date(item.date,{day:'numeric',month:'short'})}</time>
    <button className="plain" onClick={()=>onEdit(item)}>{t('common.edit')}</button>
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
    <h1>{t('app.yourWorkoutLog')}</h1>
    <p className="muted">{items.length ? t(items.length===1?'app.entryAddedToday':'app.entriesAddedToday',{count:number(items.length)}) : t('app.logTodaySExercisesAndSets')}</p>
    <section className="hero"><strong>{t('app.workout')}</strong><h2>{t('app.gymLog')}</h2>
      <p>{last ? t('app.lastExercise')+' · '+movementName(last,t) : t('app.logYourExercisesAndSets')}</p>
      {!activeSession && nextName && <p className="next-workout"><strong>{t('app.upNext')} · {nextName}</strong>
        {nextName!==nextWorkout.program.title && <span>{nextWorkout.program.title}</span>}</p>}
      <div className="actions">
        <button className="primary" onClick={activeSession || !nextWorkout ? onPrograms : ()=>onStart(nextWorkout.program,nextWorkout.dayIndex)}>
          {activeSession?t('app.resumeWorkout'):nextWorkout?t('app.startWorkout'):t('app.startFromAProgram')}
        </button>
        {!activeSession && nextWorkout && <button className="plain" onClick={onPrograms}>{t('app.chooseAnotherWorkout')}</button>}
        <button className="plain" onClick={()=>onAdd('gym')}>{t('common.addExercise')}</button>
      </div>
    </section>
    <Goals logs={logs} labels={labels} profile={profile}/>
    {activeCategories.length>1 && <section><h2>{t('app.categories')}</h2><div className="grid">
      {activeCategories.map(type=>[type,categories[type]]).map(([type, [, sub]]) => <article className="card" key={type}>
        <Icon type={type}/><div><h3>{name(type)}</h3><p className="muted">{type==='water' && water ? number(water)+' / '+number(waterTarget)+' ml '+t('app.today2') : t(sub)}</p></div>
        <button className="plus" aria-label={t('app.addEntry')+' · '+name(type)} onClick={()=>onAdd(type)}>+</button>
      </article>)}
    </div></section>}
    <section className="section"><h2>{t('app.todaySEntries')}</h2><Entries items={items} labels={labels} onEdit={onEdit}/></section>

  </>;
}
function History({logs, programs, labels, onEdit, filters, setFilters}) {
  const {t, date, number, name} = labels;
  const {category, month, query} = filters;
  const normalized = normalize(query);
  const items = logs.filter(item=>(category==='all'||category===item.type) && (!month||item.date.startsWith(month)));
  const matches = item=>normalize(movementName(item,t)||name(item.type)).includes(normalized) || normalize(item.name||'').includes(normalized);
  const dates = week();
  const weekly = logs.filter(item=>item.type===category && dates.includes(item.date));
  const gym = (category==='gym' || activeCategories.length===1) && normalized ? logs.filter(item=>item.type==='gym' && movementKey(item.name)===movementKey(query)) : [];
  const habits = category==='habit' ? [...new Map(logs.filter(item=>item.type==='habit' && normalize(item.name).includes(normalized)).map(item=>[normalize(item.name),item.name]))] : [];
  return <>
    <h1>{t('app.history')}</h1><p className="muted">{t('app.browseYourWorkoutsByMonthAnd')}</p>
    <div className="filters">
      {activeCategories.length>1 && <label>{t('app.category')}<select value={category} onChange={e=>setFilters({...filters,category:e.target.value})}><option value="all">{t('app.all')}</option>{activeCategories.map(type=><option key={type} value={type}>{name(type)}</option>)}</select></label>}
      <label>{t('app.month')}<select value={month} onChange={e=>setFilters({...filters,month:e.target.value})}><option value="">{t('app.allMonths')}</option>{[...new Set([day().slice(0,7),...logs.map(item=>item.date.slice(0,7))])].sort().reverse().map(value=><option key={value} value={value}>{date(value+'-01',{month:'long',year:'numeric'})}</option>)}</select></label>
      <label>{t('app.search')}<input type="search" value={query} onChange={e=>setFilters({...filters,query:e.target.value})} placeholder={t('app.exerciseName')}/></label>
    </div>
    {!!gym.length && <p>{t('app.heaviestWeight')} <strong>{number(Math.max(...gym.flatMap(item=>item.sets.map(set=>set.kg))))} kg</strong> · {gym.length} {t(gym.length===1?'app.entry':'app.entries')}</p>}
    {category==='run' && <p>{t('app.thisWeek')} <strong>{number(weekly.reduce((sum,item)=>sum+item.km,0))} km</strong></p>}
    {category==='book' && <p>{t('app.thisWeek')} <strong>{number(weekly.reduce((sum,item)=>sum+item.pages,0))} {t('app.pages')}</strong> · {number(weekly.reduce((sum,item)=>sum+item.minutes,0))} {t('app.min')}</p>}
    {habits.map(([key, habit])=><div key={key}><strong>{habit} · {t('app.thisWeek')}</strong><div className="range">{dates.map(value=>{
      const done = weekly.some(item=>item.date===value && normalize(item.name)===key);
      return <span key={value} className={done?'done':''} aria-label={date(value,{weekday:'long'})+', '+(done?t('app.done2'):t('app.noEntry'))}>{date(value,{weekday:'short'})}{done?' ✓':''}</span>;
    })}</div></div>)}
    <section className="section">
      {category==='all' || category==='gym'
        ? <WorkoutHistory items={items.filter(item=>item.type==='gym')} programs={programs} labels={labels} matches={matches} nameFor={item=>movementName(item,t)} onEdit={onEdit}/>
        : <Entries items={items.filter(matches)} labels={labels} onEdit={onEdit}/>}
    </section>
    {category==='all' || category==='gym' ? <Progress logs={logs.filter(item=>item.type==='gym')} labels={labels} keyFor={movementKey} nameFor={item=>movementName(item,t)}/> : null}
  </>;
}
const blankSet = () => ({kg:'', reps:''});
const positive = {type:'number',min:1,step:1,inputMode:'numeric'};
function Editor({type, item, logs, labels, busy, onClose, onSave, onDelete, onExerciseDetails, descriptionFor}) {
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
  const nameLabel = {gym:'common.exercise',book:'app.bookTitle',habit:'app.habitName'};
  const placeholders = {gym:'app.eGSquat', book:'app.eGTheHobbit', habit:'app.eGLanguagePractice'};
  const suggestions = [...new Set(logs.filter(log=>log.type===type && log.name).map(log=>log.name))];
  useEffect(()=>{modal.current.showModal();},[]);
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const number = field => Number(values.get(field));
    const record = {id:item?.id || (crypto.randomUUID?.() || Date.now()+'-'+Math.random()), created:item?.created || Date.now(), type, date:String(values.get('date')), name:entryName.trim()};
    if (item?.sessionId) record.sessionId=item.sessionId;
    if (item?.sessionTitle) record.sessionTitle=item.sessionTitle;
    if (item?.programId) {
      record.programId=item.programId;
      record.programDayIndex=item.programDayIndex;
    }
    if (nameLabel[type] && !record.name) return setError(t('app.enterAName'));
    if (type==='habit') {
      if (kind!=='habit') record.template = kind;
      if (logs.some(log=>log.type===type && log.id!==record.id && log.date===record.date && normalize(log.name)===normalize(record.name))) {
        return setError(t('app.thisHabitAlreadyHasAnEntry'));
      }
    }
    if (kind==='gym') {
      record.sets=sets.map(set=>({kg:Number(set.kg),reps:Number(set.reps)}));
      const note=cleanExerciseNote(values.get('note'));
      if(note) record.note=note;
    }
    if (kind==='book') {
      Object.assign(record,{pages:number('pages'),minutes:number('minutes'),endPage:number('endPage')});
      if (type==='habit') record.topic = String(values.get('topic')||'').trim();
      if (!record.pages && !record.minutes && !record.endPage && !record.topic) return setError(t('app.fillInAtLeastOneTracking'));
    }
    if (kind==='run') Object.assign(record,{km:number('km'),minutes:number('minutes')});
    if (kind==='water') record.ml = number('ml');
    try { await onSave(record); } catch { setError(t('app.couldNotSaveCheckYourBrowser')); }
  }
  function updateSet(index, field, value) {
    setSets(current=>current.map((set,i)=>i===index?{...set,[field]:value}:set));
  }
  return <dialog ref={modal} aria-label={name(type)} onClose={onClose}><form onSubmit={submit}>
    <div className="dialog-head"><h2>{name(type)} · {item?t('common.edit'):t('app.newEntry')}</h2><button className="plain" type="button" aria-label={t('common.close')} onClick={()=>modal.current.close()}>×</button></div>
    <label>{t('app.date')}<input name="date" type="date" required max={day()} defaultValue={date} onInput={e=>setDate(e.target.value)}/></label>
    {type==='gym' && <>
      <label>{t('common.exercise')}<select required value={exercise} onChange={e=>selectExercise(e.target.value)}>
        <option value="" disabled>{t('app.chooseAnExercise')}</option>
        <optgroup label={t('app.commonExercises')}>
          {Object.entries(exercises).map(([id,label])=><option key={id} value={'preset:'+id}>{t(label)}</option>)}
        </optgroup>
        {!!savedExercises.length && <optgroup label={t('app.yourExercises')}>
          {savedExercises.map(value=><option key={value} value={'saved:'+value}>{value}</option>)}
        </optgroup>}
        <option value="new">{t('app.addANewExercise')}</option>
      </select></label>
      {exercise==='new' && <label>{t('app.newExerciseName')}<input autoFocus required maxLength={120} value={entryName} onChange={e=>setName(e.target.value)} placeholder={t('app.eGFacePull')}/></label>}
    </>}
    {type!=='gym' && nameLabel[type] && <><label>{t(nameLabel[type])}<input value={entryName} onChange={e=>setName(e.target.value)} required maxLength={120} list="names" placeholder={t(placeholders[type])}/></label>
      <datalist id="names">{suggestions.map(value=><option key={value} value={value}/>)}</datalist></>}
    {type==='habit' && <label>{t('app.trackingTemplate')}<select value={kind} onChange={e=>{setTemplate(e.target.value);setError('');}}>
      <option value="habit">{t('app.simpleCheckOff')}</option>
      {['gym','book','run','water'].map(value=><option key={value} value={value}>{name(value)}</option>)}
    </select></label>}
    {kind==='gym' && <>
      <FormTips name={entryName} t={t} onDetails={onExerciseDetails} custom={descriptionFor(entryName)}/>
      <PreviousExerciseNote note={mostRecentExerciseNote(previous.filter(log=>!item || log.date!==item.date || log.created<item.created))} t={t}/>
      {last && <p className="previous">{t('app.lastEntry')} · {setDetails(last.sets, labels)}</p>}
      <fieldset><legend>{t('app.sets')}</legend>{sets.map((set,i)=><div className="set" key={i}>
        <span>{i+1}</span>
        <input aria-label={t('app.weightKg')} placeholder="kg" type="number" min="0" step="any" inputMode="decimal" value={set.kg} onChange={e=>updateSet(i,'kg',e.target.value)} required/>
        <input aria-label={t('common.reps')} placeholder={t('common.reps')} {...positive} value={set.reps} onChange={e=>updateSet(i,'reps',e.target.value)} required/>
        <button type="button" className="plain" aria-label={t('app.removeSet')} disabled={sets.length===1} onClick={()=>setSets(current=>current.filter((_,index)=>index!==i))}>×</button>
      </div>)}</fieldset>
      <div className="actions"><button type="button" className="plain" onClick={()=>setSets(current=>[...current,blankSet()])}>{t('app.addSet')}</button>
        {last && <button type="button" className="plain" onClick={()=>setSets(last.sets)}>{t('app.copyLastSets')}</button>}</div>
      <ExerciseNoteInput t={t} name="note" defaultValue={item?.note || ''} disabled={busy}/>
    </>}
    {kind==='book' && <>
      <div className="split"><label>{t('app.pagesRead2')}<input name="pages" {...positive} defaultValue={item?.pages || ''}/></label>
        <label>{t('app.timeMin')}<input name="minutes" {...positive} defaultValue={item?.minutes || ''}/></label></div>
      {type==='habit' ? <label>{t('app.topic')}<input name="topic" defaultValue={item?.topic || ''} maxLength={200}/></label> :
        <label>{t('app.lastPageOptional')}<input name="endPage" {...positive} defaultValue={item?.endPage || ''}/></label>}
      {!!last?.endPage && <p className="previous">{t('app.lastPageInPreviousEntry')} · {last.endPage}</p>}
    </>}
    {kind==='run' && <div className="split" key="run"><label>{t('app.distanceKm')}<input name="km" type="number" min=".01" step="any" inputMode="decimal" defaultValue={item?.km} required/></label>
      <label>{t('app.timeMin')}<input name="minutes" {...positive} defaultValue={(item?.template || item?.type)===kind ? item?.minutes : ''} required/></label></div>}
    {kind==='water' && <><label>{t('app.amountMl')}<input name="ml" {...positive} value={ml} onChange={e=>setMl(e.target.value)} required/></label>
      <div className="actions"><button type="button" className="plain" onClick={()=>setMl(250)}>{t('app.glass')} · 250 ml</button><button type="button" className="plain" onClick={()=>setMl(500)}>{t('app.bottle')} · 500 ml</button></div></>}
    {kind==='habit' && <p className="muted">{t('app.savingMarksTheSelectedDayAs')}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary submit" disabled={busy}>{t('app.save')}</button>
    {item && <button type="button" className="plain" onClick={async()=>{if(window.confirm(t('app.deleteThisEntry'))) {try {await onDelete(item.id);} catch {setError(t('app.couldNotDeleteTheEntry'));}}}}>{t('app.deleteEntry')}</button>}
  </form></dialog>;
}

function exportCsv(logs, locale, labels) {
  const {t, name} = labels;
  const columns = ['app.date','app.category','app.name','Set','app.weightKg','common.reps','app.pages2','app.timeMin','app.lastPage','app.distanceKm','app.waterMl','app.done','app.template','app.topic'];
  const rows = [[...columns.map(t),t('notes.label')]];
  const decimal = value => value == null ? '' : locale==='tr' ? String(value).replace('.',',') : String(value);
  for (const item of sorted(logs)) {
    const base = [item.date,name(item.type),item.name];
    const habit = item.type==='habit' ? t('app.yes') : '';
    const template = item.template ? name(item.template) : '';
    if (item.sets) item.sets.forEach((set,i)=>rows.push([...base,i+1,decimal(set.kg),set.reps,'','','','','',habit,template,'',i===0?item.note:'']));
    else rows.push([...base,'','','',item.pages,item.minutes,item.endPage,decimal(item.km),item.ml,habit,template,item.topic,'']);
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
    if (!areas.length) return setError(t('app.selectAtLeastOneFocusArea'));
    const fields = new FormData(event.currentTarget);
    const optionalNumber = key=>fields.get(key)==='' ? null : Number(fields.get(key));
    try {
      await onSave({height:optionalNumber('height'),weight:optionalNumber('weight'),
        aim:fields.get('aim'),days:Number(fields.get('days')),areas});
    } catch { setError(t('app.couldNotSaveYourProfileCheck')); }
  }
  const Heading=profile?'h2':'h1';
  return <section className="setup">
    <Heading>{profile?t('app.yourTrainingProfile'):t('app.setYourTrainingGoal')}</Heading>
    <p className="muted">{t('app.chooseAWeeklyGoalRitimTracks')}</p>
    <form className="panel setup-form" onSubmit={submit}>
      <div className="split">
        <label>{t('app.heightCm')}<input name="height" type="number" min="1" step="any" inputMode="decimal" defaultValue={profile?.height ?? ''} placeholder={t('app.optional')}/></label>
        <label>{t('app.weightKg2')}<input name="weight" type="number" min="1" step="any" inputMode="decimal" defaultValue={profile?.weight ?? ''} placeholder={t('app.optional')}/></label>
      </div>
      <label>{t('app.trainingAim')}<select name="aim" required defaultValue={profile?.aim || ''}>
        <option value="" disabled>{t('app.chooseAnAim')}</option>
        {Object.entries(trainingAims).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
      </select></label>
      <fieldset><legend>{t('app.focusAreas')}</legend><div className="focus-areas">
        {Object.entries(bodyAreas).map(([id,label])=><button type="button" className="plain" key={id} aria-pressed={areas.includes(id)} onClick={()=>toggleArea(id)}>{t(label)}</button>)}
      </div></fieldset>
      <label>{t('app.howManyDaysAWeekDo')}
        <select name="days" required defaultValue={profile?.days || ''}>
          <option value="" disabled>{t('app.chooseDaysPerWeek')}</option>
          {Array.from({length:7},(_,i)=>i+1).map(days=><option key={days} value={days}>{days} {t(days===1?'app.day':'app.days')}</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary submit">{profile?t('app.saveProfile'):t('app.startTraining')}</button>
      {profile && <button type="button" className="plain" onClick={onClose}>{t('common.cancel')}</button>}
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
      if(!records.length) {setStatus('app.noGymEntriesFoundInThe');return;}
      const workouts=collection(database,'users',uid,'workouts');
      const existing=new Set((await getDocs(workouts)).docs.map(entry=>entry.id));
      const pending=records.filter(record=>!existing.has(record.id));
      for(let i=0;i<pending.length;i+=400) {
        const batch=writeBatch(database);
        for(const record of pending.slice(i,i+400)) batch.set(doc(workouts,record.id),record);
        await batch.commit();
      }
      setStatus(pending.length?'app.gymEntriesImported':'app.theseEntriesHaveAlreadyBeenImported');
    } catch {
      setStatus('app.importDidNotFinishCheckYour');
    } finally {setBusy(false);}
  }
  return <section className="section panel"><h2>{t('app.importPreviousGymEntries')}</h2>
    <label>{t('app.csvDownloadedFromThePreviousRitim')}<input type="file" accept=".csv,text/csv" onChange={upload} disabled={busy}/></label>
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
      setToast({message:'app.entrySaved',praise,recordSet});
    } finally {setSaving(false);}
  }
  async function deleteWorkout(id) {
    await deleteDoc(doc(database,'users',uid,'workouts',id));
    setEditor(null);
    setToast({message:'app.entryDeleted'});
  }
  const onEdit=item=>setEditor({type:item.type,item});
  const enabledLogs=(logs || []).filter(item=>activeCategories.includes(item.type));
  function startProgram(program,dayIndex=0) {
    if(!session) changeSession(makeSession(program,enabledLogs,day(),movementKey,dayIndex));
    setView('session');
  }
  const nextWorkout=nextProgramWorkout(programs || [],enabledLogs);
  const descriptionFor=name=>profile?.exerciseDescriptions?.[movementKey(name)] || '';
  const customNames=[...new Map(enabledLogs.filter(item=>item.type==='gym' && item.name && !findExercise(item.name) && !exerciseId(item.name))
    .map(item=>[movementKey(item.name),item.name])).values()];
  return <>
    <div className="account-bar">
      {profile && <nav aria-label={t('app.mainMenu')}>
        <button className="tab" aria-current={view==='today'?'page':undefined} onClick={()=>setView('today')}>{t('app.today')}</button>
        <button className="tab" aria-current={['programs','session','summary'].includes(view)?'page':undefined} onClick={()=>setView(session?'session':'programs')}>{t('app.programs')}</button>
        <button className="tab" aria-current={view==='history'?'page':undefined} onClick={()=>setView('history')}>{t('app.history')}</button>
        <button className="tab" aria-current={view==='exercises'?'page':undefined} onClick={()=>setView('exercises')}>{t('app.exercises')}</button>
        <button className="tab" aria-current={view==='profile'?'page':undefined} onClick={()=>setView('profile')}>{t('app.profile')}</button>
      </nav>}
      {profile && <button className="plain" onClick={()=>exportCsv(logs || [],labels.format==='en-US'?'en':'tr',labels)}>{t('app.downloadCsv')}</button>}
      <button className="plain" onClick={onSignOut}>{t('app.signOut')}</button>
    </div>
    {readError ? <p className="error" role="alert">{t('app.couldNotAccessAccountDataRefresh')}</p> :
     profile===undefined || !logs || !programs ? <p role="status">{t('app.loadingYourAccount')}</p> :
     !profile || view==='profile' ? <>
       {!!profile && <>
         <h1>{t('app.profile')}</h1>
         <BodyMeasurements measurements={profile.measurements} today={day()} labels={labels}
           onSave={(date,measurement)=>updateDoc(doc(database,'users',uid),new FieldPath('measurements',date),measurement)}/>
         <StrengthProgress logs={enabledLogs} programs={programs} labels={labels} keyFor={movementKey} nameFor={item=>movementName(item,t)}/>
       </>}
       <TrainingSetup profile={profile} labels={labels} onClose={()=>setView('today')} onSave={async next=>{
         await setDoc(doc(database,'users',uid),next,{merge:true});
         setProfile(current=>({...current,...next}));
         setView('today');
       }}/>
       {!!profile && <Migration uid={uid} t={t}/>}
     </> : view==='session' && session ? <ActiveWorkout labels={labels} session={session} logs={enabledLogs} keyFor={movementKey}
         onChange={changeSession} onFinish={finishSession} onExerciseDetails={setExerciseDetail} descriptionFor={descriptionFor} onCancel={()=>{changeSession(null);setView('programs');}}/> :
       view==='summary' && summary ? <WorkoutSummary labels={labels} summary={summary} onClose={()=>setView('today')}/> :
       view==='programs' ? <Programs labels={labels} programs={programs} keyFor={movementKey}
         options={[...new Set([...Object.values(exercises).map(value=>t(value)),...enabledLogs.map(item=>movementName(item,t))])]}
         onSave={program=>setDoc(doc(database,'users',uid,'programs',program.id),program)}
         onDelete={id=>deleteDoc(doc(database,'users',uid,'programs',id))}
         onStart={startProgram}/> :
       view==='exercises' ? <ExerciseLibrary t={t} format={labels.format} onDetails={setExerciseDetail} customNames={customNames}/> :
       view==='history' ? <History logs={enabledLogs} programs={programs} labels={labels} onEdit={onEdit} filters={filters} setFilters={setFilters}/> :
       <Today logs={enabledLogs} labels={labels} profile={profile} activeSession={session} nextWorkout={nextWorkout} onStart={startProgram} onPrograms={()=>setView(session?'session':'programs')} onEdit={onEdit} onAdd={type=>setEditor({type})}/>}
    {editor && <Editor {...editor} logs={enabledLogs} labels={labels} busy={saving} onClose={()=>setEditor(null)} onSave={saveWorkout} onDelete={deleteWorkout} onExerciseDetails={setExerciseDetail} descriptionFor={descriptionFor}/>}
    {exerciseDetail && <ExerciseDetail name={exerciseDetail} t={t} onClose={()=>setExerciseDetail(null)}
      custom={descriptionFor(exerciseDetail)} onSaveCustom={description=>setDoc(doc(database,'users',uid),{
        exerciseDescriptions:{[movementKey(exerciseDetail)]:description},
      },{merge:true})}/>}
    <div id="toast" role="status" className={toast?.praise || toast?.recordSet?'celebration':undefined}>
      {toast && <>
        {toast.praise && <><strong>{t('app.goalReached')}</strong><span>{t(toast.praise)}</span></>}
        {toast.recordSet && <><strong>{t('app.newPersonalRecord')}</strong><span>{movementName({type:'gym',name:toast.recordSet.name},t)} · {labels.number(toast.recordSet.kg)} kg × {toast.recordSet.reps}</span></>}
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
    document.title='Ritim · '+translate(locale,'app.workoutLog');
    try {localStorage.setItem(languageKey,locale);} catch {}
  },[locale]);
  return <>
    <header><div className="bar">
      <div className="brand"><span className="logo" aria-hidden="true">∿</span>Ritim</div>
      <div className="preferences">
        <select className="theme-select" aria-label={t('app.theme')} value={theme} onChange={e=>setTheme(e.target.value)}>
          <option value="system">{t('app.system')}</option>
          <option value="light">{t('app.light')}</option>
          <option value="dark">{t('app.dark')}</option>
        </select>
        <select className="language" aria-label={t('app.language')} value={locale} onChange={e=>setLocale(e.target.value)}><option value="tr">TR</option><option value="en">EN</option></select>
      </div>
    </div></header>
    <main>
      {signOutError && <p className="error" role="alert">{t('app.couldNotSignOutTryAgain')}</p>}
      {session===undefined ? <p role="status">{t('app.loading')}</p> :
       session?.verified ? <Dashboard key={session.user.uid} user={session.user} labels={labels} onSignOut={()=>signOut(auth).catch(()=>setSignOutError(true))}/> :
       <SignIn t={t} user={session?.user} onVerified={()=>setSession({user:auth.currentUser,verified:true})}/>}
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
