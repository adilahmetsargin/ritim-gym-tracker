import React,{useEffect,useState} from 'react';
import {bestSet,completedEntries,copyWorkoutSets,defaultWeightIncrease,mostRecentExerciseNote,previousExerciseEntries,previousProgramDayEntry,repeatableSet,suggestWeightIncrease} from './workoutMetrics.js';
import {programTemplates} from './programTemplates.js';
import {FormTips} from './FormTips.jsx';
import {ExerciseNoteInput,PreviousExerciseNote} from './ExerciseNote.jsx';

const blank=()=>({kg:'',reps:'',done:false});
export function makeSession(program, logs, date, keyFor, dayIndex=0) {
  const day=program.days?.[dayIndex] || program;
  return {
    id:crypto.randomUUID(), title:program.days ? program.title+' · '+day.title : program.title,
    programId:program.id, programDayIndex:dayIndex, date, rest:day.rest,
    restUntil:0,
    exercises:day.exercises.map((name,index)=>{
      const previous=previousExerciseEntries(logs,name,date,keyFor);
      const last=previous[0];
      const target=day.targets?.[index];
      const sets=target ? Array.from({length:target.sets},(_,setIndex)=>({
        kg:last?.sets[setIndex]?.kg ?? last?.sets.at(-1)?.kg ?? '',
        reps:target.reps,
        done:false,
      })) : last ? copyWorkoutSets(last.sets) : Array.from({length:3},blank);
      return {name,sets,previousNote:mostRecentExerciseNote(previous),suggestedWeight:suggestWeightIncrease(previous,target)};
    }),
  };
}

function ProgramForm({labels, program, options, keyFor, onSave, onClose, dayEditor=false}) {
  const {t}=labels;
  const [moves,setMoves]=useState(()=>program?.exercises.map((name,index)=>({
    name,
    sets:program.targets?.[index]?.sets ?? '',
    reps:program.targets?.[index]?.reps ?? '',
    increase:program.targets?.[index]?.increase ?? '',
  })) || [{name:'',sets:'',reps:'',increase:''}]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const customOptions=options.filter(name=>!moves.some(move=>move.name===name));
  function changeMove(index,field,value) {
    setMoves(current=>current.map((move,i)=>i===index?{...move,[field]:value}:move));
  }
  async function submit(event) {
    event.preventDefault();
    if(busy) return;
    const values=new FormData(event.currentTarget);
    const title=String(values.get('title')).trim();
    const exercises=moves.map(move=>move.name.trim());
    if(moves.some(move=>Boolean(move.sets)!==Boolean(move.reps))) return setError(t('programs.forEachExerciseFillInBoth'));
    const targets=moves.map(move=>move.sets ? {
      sets:Number(move.sets),
      reps:Number(move.reps),
      increase:move.increase==='' ? defaultWeightIncrease : Number(move.increase),
    } : null);
    if(!title || exercises.some(name=>!name)) return setError(t('programs.enterANameForTheProgram'));
    if(new Set(exercises.map(keyFor)).size!==exercises.length) return setError(t('programs.addEachExerciseToTheProgram'));
    setBusy(true);
    setError('');
    try {
      const next={title,exercises,targets,rest:Number(values.get('rest'))};
      await onSave(dayEditor ? next : {id:program?.id || crypto.randomUUID(),...next});
      onClose();
    } catch {setError(t('programs.couldNotSaveTheProgramTry'));}
    finally {setBusy(false);}
  }
  return <form className="panel setup-form" onSubmit={submit}>
    <h2>{dayEditor?t('programs.editWorkoutDay'):program?.id?t('programs.editProgram'):t('programs.newProgram')}</h2>
    <label>{dayEditor?t('programs.dayName'):t('programs.programName')}<input name="title" defaultValue={program?.title || ''} required maxLength={80} placeholder="Push, Pull, Full Body…"/></label>
    <fieldset><legend>{t('app.exercises')}</legend>
      <datalist id="program-exercises">{customOptions.map(name=><option key={name} value={name}/>)}</datalist>
      {moves.map((move,index)=><div className="program-edit-row" key={index}>
        <div className="program-move">
          <label>{t('common.exercise')} {index+1}<input list="program-exercises" value={move.name} onChange={event=>changeMove(index,'name',event.target.value)} maxLength={120} required/></label>
          <button className="plain" type="button" aria-label={t('programs.removeExercise')+' '+(index+1)} disabled={moves.length===1} onClick={()=>setMoves(current=>current.filter((_,i)=>i!==index))}>×</button>
        </div>
        <div className="split">
          <label>{t('programs.sets')}<input type="number" min="1" max="50" step="1" inputMode="numeric" placeholder="–" value={move.sets} onChange={event=>changeMove(index,'sets',event.target.value)}/></label>
          <label>{t('common.reps')}<input type="number" min="1" step="1" inputMode="numeric" placeholder="–" value={move.reps} onChange={event=>changeMove(index,'reps',event.target.value)}/></label>
        </div>
        {!!move.sets && !!move.reps && <label className="weight-increase-field">
          {t('progression.increment')}
          <input type="number" min="0" step="0.01" inputMode="decimal" value={move.increase}
            placeholder={labels.number(defaultWeightIncrease)} onChange={event=>changeMove(index,'increase',event.target.value)}/>
          <small>{t('progression.incrementHint',{weight:labels.number(defaultWeightIncrease)})}</small>
        </label>}
      </div>)}
      <button className="plain" type="button" disabled={moves.length>=20} onClick={()=>setMoves(current=>[...current,{name:'',sets:'',reps:'',increase:''}])}>{t('common.addExercise')}</button>
    </fieldset>
    <label>{t('programs.restBetweenSets')}
      <select name="rest" defaultValue={program?.rest ?? 90}>
        {[0,30,45,60,90,120,180,240,300].map(seconds=><option key={seconds} value={seconds}>{seconds ? seconds+' '+t('programs.sec') : t('programs.off')}</option>)}
      </select>
    </label>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="primary" disabled={busy}>{dayEditor?t('programs.applyDayChanges'):t('programs.saveProgram')}</button><button className="plain" type="button" disabled={busy} onClick={onClose}>{t('common.cancel')}</button></div>
  </form>;
}

function MovementList({day}) {
  return <ul className="program-list">{day.exercises.map((name,index)=>{
    const target=day.targets?.[index];
    return <li key={index}>{name}{target && ' · '+target.sets+'×'+target.reps}</li>;
  })}</ul>;
}

function ProgramDay({day, children}) {
  return <div className="template-day">
    <h3>{day.title}</h3>
    <MovementList day={day}/>
    {children}
  </div>;
}

function GroupProgramForm({labels, program, options, keyFor, onSave, onClose}) {
  const {t}=labels;
  const [title,setTitle]=useState(program.title);
  const [days,setDays]=useState(program.days);
  const [editingDay,setEditingDay]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if(editingDay!==null) return <ProgramForm labels={labels} program={days[editingDay]} options={options} keyFor={keyFor} dayEditor
    onSave={day=>setDays(current=>current.map((value,index)=>index===editingDay?day:value))} onClose={()=>setEditingDay(null)}/>;
  async function submit(event) {
    event.preventDefault();
    if(busy) return;
    if(!title.trim()) return setError(t('programs.enterTheProgramName'));
    setBusy(true);
    setError('');
    try {
      await onSave({id:program.id || crypto.randomUUID(),title:title.trim(),days});
      onClose();
    } catch {setError(t('programs.couldNotSaveTheProgramTry'));}
    finally {setBusy(false);}
  }
  return <form className="panel setup-form" onSubmit={submit}>
    <h2>{program.id?t('programs.editProgram'):t('programs.customizeTemplate')}</h2>
    <label>{t('programs.programName')}<input value={title} onChange={event=>setTitle(event.target.value)} maxLength={80} required/></label>
    <div>{days.map((day,index)=><ProgramDay day={day} key={index}>
      <button type="button" className="plain" disabled={busy} aria-label={t('programs.editDay')+' · '+day.title} onClick={()=>setEditingDay(index)}>{t('programs.editDay')}</button>
    </ProgramDay>)}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions">
      <button className="primary" disabled={busy}>{t('programs.saveProgram')}</button>
      <button type="button" className="plain" disabled={busy} onClick={onClose}>{t('common.cancel')}</button>
    </div>
  </form>;
}

export function Programs({labels, programs, options, keyFor, onSave, onDelete, onStart}) {
  const {t}=labels;
  const [editing,setEditing]=useState(null);
  const [error,setError]=useState('');
  const [choosing,setChoosing]=useState(false);
  if(editing) {
    const Form=editing.program?.days ? GroupProgramForm : ProgramForm;
    return <Form labels={labels} program={editing.program} options={options} keyFor={keyFor}
      onSave={async program=>{await onSave(program);setChoosing(false);}} onClose={()=>setEditing(null)}/>;
  }
  if(choosing) return <section>
    <div className="program-heading">
      <h1>{t('programs.programTemplates')}</h1>
      <button className="plain" onClick={()=>setChoosing(false)}>{t('programs.back')}</button>
    </div>
    <p className="muted">{t('programs.chooseAStarterTemplateSaveAll')}</p>
    <button className="plain" onClick={()=>{setChoosing(false);setEditing({});}}>{t('programs.startWithABlankProgram')}</button>
    <div className="template-grid">{programTemplates.map(template=><article className="panel" key={template.id}>
      <h2>{t(template.title)}</h2>
      {template.days.map((day,index)=><ProgramDay day={day} key={index}/>)}
      {template.note && <p className="muted template-note">{t(template.note)}</p>}
      <button className="primary template-use" aria-label={t('programs.useTemplate')+' · '+t(template.title)}
        onClick={()=>setEditing({program:{title:t(template.title),days:template.days}})}>{t('programs.useTemplate')}</button>
    </article>)}</div>
  </section>;
  return <section>
    <div className="program-heading"><h1>{t('app.programs')}</h1><button className="primary" onClick={()=>setChoosing(true)}>{t('programs.newProgram2')}</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {!programs.length && <p className="muted">{t('programs.createAProgramAndStartIt')}</p>}
    <div className="program-grid">{programs.map(program=><article className="panel" key={program.id}>
      <h2>{program.title}</h2>
      {program.days ? program.days.map((day,index)=><ProgramDay day={day} key={index}>
        <button className="primary" onClick={()=>onStart(program,index)}>{day.title} · {t('programs.start')}</button>
      </ProgramDay>) : <MovementList day={program}/>}
      <div className={program.days?'actions saved-program-actions':'actions'}>
        {!program.days && <button className="primary" onClick={()=>onStart(program)}>{t('programs.start')}</button>}
        <button className="plain" onClick={()=>setEditing({program})}>{t('common.edit')}</button>
        <button className="plain" onClick={async()=>{
          if(!window.confirm(t('programs.deleteThisProgram'))) return;
          try {await onDelete(program.id);}
          catch {setError(t('programs.couldNotDeleteTheProgram'));}
        }}>{t('programs.delete')}</button>
      </div>
    </article>)}</div>
  </section>;
}
function RestTimer({until, t, onStop}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!until) return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),250);
    return ()=>clearInterval(timer);
  },[until]);
  if(!until) return null;
  const seconds=Math.max(0,Math.ceil((until-now)/1000));
  return <div className="rest-timer">
    <span>{seconds ? t('programs.rest') : t('programs.restComplete')}</span>
    {!!seconds && <strong role="timer">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>}
    <button className="plain" onClick={onStop}>{seconds?t('programs.skip'):t('programs.dismiss')}</button>
  </div>;
}
function PreviousSets({entry,title,labels,onCopy,busy}) {
  const {t,date,number}=labels;
  return <div className="previous-workout-sets">
    <div className="previous-workout-heading">
      <strong>{title}</strong>
      <time dateTime={entry.date}>{date(entry.date,{day:'numeric',month:'short',year:'numeric'})}</time>
    </div>
    <p className="previous-workout-count">{number(entry.sets.length)} {t(entry.sets.length===1?'set':'programs.sets2')}</p>
    <ol>{entry.sets.map((set,index)=><li key={index}>{number(set.kg)} kg × {number(set.reps)}</li>)}</ol>
    {onCopy && <button type="button" className="plain" disabled={busy} onClick={onCopy}>{t('app.copyLastSets')}</button>}
  </div>;
}

export function ActiveWorkout({labels, session, logs, keyFor, onChange, onFinish, onCancel, onExerciseDetails, descriptionFor}) {
  const {t}=labels;
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  function updateExercise(index, transform, sessionChanges={}) {
    onChange({...session,...sessionChanges,exercises:session.exercises.map((exercise,i)=>i===index ? transform(exercise) : exercise)});
  }
  function update(index, transform, sessionChanges) {
    updateExercise(index,exercise=>({...exercise,sets:transform(exercise.sets)}),sessionChanges);
  }
  function respondToSuggestion(index, apply) {
    updateExercise(index,exercise=>({
      ...exercise,
      suggestedWeight:null,
      sets:apply ? exercise.sets.map(set=>({...set,kg:exercise.suggestedWeight})) : exercise.sets,
    }));
  }
  function updateNote(index,note) {
    updateExercise(index,exercise=>({...exercise,note}));
  }
  function repeatSet(index, repeat) {
    setError('');
    const {kg,reps}=repeat.previous;
    update(index,sets=>sets.map((entry,i)=>i===repeat.index ? {...entry,kg,reps,done:true} : entry),
      session.rest>0 ? {restUntil:Date.now()+session.rest*1000} : {});
  }
  const checked=session.exercises.flatMap(exercise=>exercise.sets).filter(set=>set.done).length;
  return <section>
    <h1>{session.title}</h1>
    <p className="muted">{checked} {t('programs.setsCompleted')}</p>
    <RestTimer until={session.restUntil} t={t} onStop={()=>onChange({...session,restUntil:0})}/>
    <div className="workout-moves">{session.exercises.map((exercise,i)=>{
      const repeat=repeatableSet(exercise.sets);
      const started=exercise.sets.some(set=>set.done);
      const previous=previousExerciseEntries(logs,exercise.name,session.date,keyFor,session.id);
      const sameDay=previousProgramDayEntry(previous,session);
      const latest=previous[0];
      const reference=sameDay || latest;
      return <article className="panel" key={i}>
      <h2>{exercise.name}</h2>
      {reference && <PreviousSets entry={reference} title={t(sameDay?'lastWorkout.sameProgramDay':'lastWorkout.title')} labels={labels} busy={busy}
        onCopy={!started ? ()=>updateExercise(i,current=>({...current,sets:copyWorkoutSets(reference.sets),suggestedWeight:null})) : undefined}/>}
      {sameDay && latest!==sameDay && <PreviousSets entry={latest} title={t('lastWorkout.latestOverall')} labels={labels}/>}
      <FormTips name={exercise.name} t={t} onDetails={onExerciseDetails} custom={descriptionFor?.(exercise.name)}/>
      <PreviousExerciseNote note={exercise.previousNote} t={t}/>
      {Number.isFinite(exercise.suggestedWeight) && !started && <div className="weight-suggestion">
        <p><strong>{t('progression.tryWeight',{weight:labels.number(exercise.suggestedWeight)})}</strong></p>
        <p className="muted">{t('progression.targetMetTwice')}</p>
        <div className="actions">
          <button className="primary" disabled={busy} onClick={()=>respondToSuggestion(i,true)}>{t('progression.apply')}</button>
          <button className="plain" disabled={busy} onClick={()=>respondToSuggestion(i,false)}>{t('progression.keepWeight')}</button>
        </div>
      </div>}
      {exercise.sets.map((set,j)=><div className="set workout-set" key={j}>
        <span>{j+1}</span>
        <input aria-label={exercise.name+' '+t('programs.weightKg')+' '+(j+1)} type="number" min="0" step="any" inputMode="decimal" placeholder="kg" value={set.kg} disabled={set.done || busy} onChange={e=>update(i,sets=>sets.map((entry,k)=>k===j?{...entry,kg:e.target.value}:entry))}/>
        <input aria-label={exercise.name+' '+t('programs.reps')+' '+(j+1)} type="number" min="1" step="1" inputMode="numeric" placeholder={t('common.reps')} value={set.reps} disabled={set.done || busy} onChange={e=>update(i,sets=>sets.map((entry,k)=>k===j?{...entry,reps:e.target.value}:entry))}/>
        <button className="plain set-check" aria-pressed={set.done} aria-label={exercise.name+' '+(j+1)+' · '+t('programs.completeSet')} disabled={busy} onClick={()=>{
          if(!set.done && (String(set.kg)==='' || !Number.isFinite(Number(set.kg)) || Number(set.kg)<0 || !Number.isInteger(Number(set.reps)) || Number(set.reps)<1)) {
            setError(t('programs.enterWeightAndRepsBeforeChecking'));
            return;
          }
          setError('');
          const startTimer=!set.done && session.rest>0;
          update(i,sets=>sets.map((entry,k)=>k===j?{...entry,done:!entry.done}:entry),startTimer?{restUntil:Date.now()+session.rest*1000}:{});
        }}>✓</button>
      </div>)}
      <div className="actions">
        {repeat && <button className="plain repeat-set" disabled={busy} onClick={()=>repeatSet(i,repeat)}>
          {t('programs.repeatPreviousSet')} · {repeat.previous.kg} kg × {repeat.previous.reps}
        </button>}
        <button className="plain" disabled={busy || exercise.sets.length>=50} onClick={()=>update(i,sets=>[...sets,blank()])}>{t('app.addSet')}</button>
      </div>
      <ExerciseNoteInput t={t} exercise={exercise.name} value={exercise.note || ''} disabled={busy} onChange={event=>updateNote(i,event.target.value)}/>
    </article>;})}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <p className="muted">{t('programs.completedSetsAreSavedToYour')}</p>
    <div className="actions">
      <button className="primary" disabled={!checked || busy} onClick={async()=>{
        setBusy(true);setError('');
        try {await onFinish(completedEntries(session,Date.now()));}
        catch {setError(t('programs.couldNotSaveTheWorkoutYour'));}
        finally {setBusy(false);}
      }}>{t('programs.finishWorkout')}</button>
      <button className="plain" disabled={busy} onClick={()=>{if(window.confirm(t('programs.discardThisWorkout'))) onCancel();}}>{t('programs.cancelWorkout')}</button>
    </div>
  </section>;
}
export function WorkoutSummary({labels, summary, onClose}) {
  const {t,number}=labels;
  const movementCount=summary.entries.length;
  const setCount=summary.entries.reduce((sum,item)=>sum+item.sets.length,0);
  return <section>
    <h1>{t('programs.workoutComplete')}</h1>
    <div className="panel"><h2>{summary.title}</h2>
      <p>{movementCount} {t(movementCount===1?'programs.exercise':'programs.exercises')} · {setCount} {t(setCount===1?'set':'programs.sets2')}</p>
      {summary.goal && <p><strong>{t('programs.youReachedYourWeeklyWorkoutGoal')}</strong></p>}
      {!!summary.records.length && <div className="record-list"><h3>{t('programs.newPersonalRecords')}</h3>
        <ul>{summary.records.map(record=><li key={record.name}>{record.name} · {number(record.kg)} kg × {record.reps}</li>)}</ul>
      </div>}
      <button className="primary" onClick={onClose}>{t('programs.backToToday')}</button>
    </div>
  </section>;
}
export function Progress({logs, labels, keyFor, nameFor}) {
  const {t,date,number}=labels;
  const [selected,setSelected]=useState('');
  const groups=new Map();
  for(const item of logs) {
    const key=keyFor(item.name);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(item);
  }
  const choices=[...groups].sort((a,b)=>nameFor(a[1][0]).localeCompare(nameFor(b[1][0]),labels.format));
  const current=groups.get(selected) || choices[0]?.[1] || [];
  const byDay=new Map();
  for(const entry of current) byDay.set(entry.date,[...(byDay.get(entry.date)||[]),...entry.sets]);
  const points=[...byDay.entries()].sort(([a],[b])=>b.localeCompare(a)).slice(0,8).map(([date,sets])=>({date,...bestSet(sets)}));
  if(!choices.length) return <section className="section"><h2>{t('programs.exerciseProgress')}</h2><p className="muted">{t('programs.logAnExerciseToSeeYour')}</p></section>;
  const max=Math.max(...points.map(point=>point.kg));
  const maxReps=Math.max(...points.map(point=>point.reps));
  return <section className="section panel">
    <h2>{t('programs.exerciseProgress')}</h2>
    <label>{t('common.exercise')}<select value={groups.get(selected)?selected:choices[0][0]} onChange={event=>setSelected(event.target.value)}>
      {choices.map(([key,items])=><option key={key} value={key}>{nameFor(items[0])}</option>)}
    </select></label>
    <p className="muted progress-caption">{max ? t('programs.last8WorkoutDaysHeaviestSet') : t('programs.last8WorkoutDaysMostReps')}</p>
    <ul className="progress-list">{points.map(point=><li key={point.date}>
      <time dateTime={point.date}>{date(point.date,{day:'numeric',month:'short'})}</time>
      <progress max={max || maxReps} value={max?point.kg:point.reps} aria-label={date(point.date,{day:'numeric',month:'short'})}/>
      <strong>{number(point.kg)} kg × {point.reps}</strong>
    </li>)}</ul>
  </section>;
}

