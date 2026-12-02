import React,{useEffect,useState} from 'react';
import {bestSet,completedEntries,repeatableSet} from './workoutMetrics.js';
import {programTemplates} from './programTemplates.js';
import {FormTips} from './FormTips.jsx';

const blank=()=>({kg:'',reps:'',done:false});
export function makeSession(program, logs, date, keyFor, dayIndex=0) {
  const day=program.days?.[dayIndex] || program;
  return {
    id:crypto.randomUUID(), title:program.days ? program.title+' · '+day.title : program.title,
    programId:program.id, programDayIndex:dayIndex, date, rest:day.rest,
    restUntil:0,
    exercises:day.exercises.map((name,index)=>{
      const last=logs.filter(log=>log.type==='gym' && keyFor(log.name)===keyFor(name))
        .sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)[0];
      const target=day.targets?.[index];
      const sets=target ? Array.from({length:target.sets},(_,setIndex)=>({
        kg:last?.sets[setIndex]?.kg ?? last?.sets.at(-1)?.kg ?? '',
        reps:target.reps,
        done:false,
      })) : last ? last.sets.map(set=>({...set,done:false})) : Array.from({length:3},blank);
      return {name,sets};
    }),
  };
}

function ProgramForm({labels, program, options, keyFor, onSave, onClose, dayEditor=false}) {
  const {t}=labels;
  const [moves,setMoves]=useState(()=>program?.exercises.map((name,index)=>({
    name,
    sets:program.targets?.[index]?.sets ?? '',
    reps:program.targets?.[index]?.reps ?? '',
  })) || [{name:'',sets:'',reps:''}]);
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
    if(moves.some(move=>Boolean(move.sets)!==Boolean(move.reps))) return setError(t('Her harekette set ve tekrar sayılarını birlikte doldur veya ikisini de boş bırak.|For each exercise, fill in both sets and reps or leave both blank.'));
    const targets=moves.map(move=>move.sets ? {sets:Number(move.sets),reps:Number(move.reps)} : null);
    if(!title || exercises.some(name=>!name)) return setError(t('Programın ve her hareketin adını gir.|Enter a name for the program and every exercise.'));
    if(new Set(exercises.map(keyFor)).size!==exercises.length) return setError(t('Her hareketi programa bir kez ekle.|Add each exercise to the program once.'));
    setBusy(true);
    setError('');
    try {
      const next={title,exercises,targets,rest:Number(values.get('rest'))};
      await onSave(dayEditor ? next : {id:program?.id || crypto.randomUUID(),...next});
      onClose();
    } catch {setError(t('Program kaydedilemedi. Tekrar dene.|Could not save the program. Try again.'));}
    finally {setBusy(false);}
  }
  return <form className="panel setup-form" onSubmit={submit}>
    <h2>{dayEditor?t('Antrenman gününü düzenle|Edit workout day'):program?.id?t('Programı düzenle|Edit program'):t('Yeni program|New program')}</h2>
    <label>{dayEditor?t('Gün adı|Day name'):t('Program adı|Program name')}<input name="title" defaultValue={program?.title || ''} required maxLength={80} placeholder="Push, Pull, Full Body…"/></label>
    <fieldset><legend>{t('Hareketler|Exercises')}</legend>
      <datalist id="program-exercises">{customOptions.map(name=><option key={name} value={name}/>)}</datalist>
      {moves.map((move,index)=><div className="program-edit-row" key={index}>
        <div className="program-move">
          <label>{t('Hareket|Exercise')} {index+1}<input list="program-exercises" value={move.name} onChange={event=>changeMove(index,'name',event.target.value)} maxLength={120} required/></label>
          <button className="plain" type="button" aria-label={t('Hareketi kaldır|Remove exercise')+' '+(index+1)} disabled={moves.length===1} onClick={()=>setMoves(current=>current.filter((_,i)=>i!==index))}>×</button>
        </div>
        <div className="split">
          <label>{t('Set|Sets')}<input type="number" min="1" max="50" step="1" inputMode="numeric" placeholder="–" value={move.sets} onChange={event=>changeMove(index,'sets',event.target.value)}/></label>
          <label>{t('Tekrar|Reps')}<input type="number" min="1" step="1" inputMode="numeric" placeholder="–" value={move.reps} onChange={event=>changeMove(index,'reps',event.target.value)}/></label>
        </div>
      </div>)}
      <button className="plain" type="button" disabled={moves.length>=20} onClick={()=>setMoves(current=>[...current,{name:'',sets:'',reps:''}])}>{t('+ Hareket ekle|+ Add exercise')}</button>
    </fieldset>
    <label>{t('Set arası dinlenme|Rest between sets')}
      <select name="rest" defaultValue={program?.rest ?? 90}>
        {[0,30,45,60,90,120,180,240,300].map(seconds=><option key={seconds} value={seconds}>{seconds ? seconds+' '+t('sn|sec') : t('Kapalı|Off')}</option>)}
      </select>
    </label>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="primary" disabled={busy}>{dayEditor?t('Günü uygula|Apply day changes'):t('Programı kaydet|Save program')}</button><button className="plain" type="button" disabled={busy} onClick={onClose}>{t('Vazgeç|Cancel')}</button></div>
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
    if(!title.trim()) return setError(t('Program adını gir.|Enter the program name.'));
    setBusy(true);
    setError('');
    try {
      await onSave({id:program.id || crypto.randomUUID(),title:title.trim(),days});
      onClose();
    } catch {setError(t('Program kaydedilemedi. Tekrar dene.|Could not save the program. Try again.'));}
    finally {setBusy(false);}
  }
  return <form className="panel setup-form" onSubmit={submit}>
    <h2>{program.id?t('Programı düzenle|Edit program'):t('Şablonu düzenle|Customize template')}</h2>
    <label>{t('Program adı|Program name')}<input value={title} onChange={event=>setTitle(event.target.value)} maxLength={80} required/></label>
    <div>{days.map((day,index)=><ProgramDay day={day} key={index}>
      <button type="button" className="plain" disabled={busy} aria-label={t('Günü düzenle|Edit day')+' · '+day.title} onClick={()=>setEditingDay(index)}>{t('Günü düzenle|Edit day')}</button>
    </ProgramDay>)}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions">
      <button className="primary" disabled={busy}>{t('Programı kaydet|Save program')}</button>
      <button type="button" className="plain" disabled={busy} onClick={onClose}>{t('Vazgeç|Cancel')}</button>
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
      <h1>{t('Program şablonları|Program templates')}</h1>
      <button className="plain" onClick={()=>setChoosing(false)}>{t('Geri|Back')}</button>
    </div>
    <p className="muted">{t('Bir başlangıç şablonu seç. Tüm günleri tek program olarak kaydedebilir, hareketleri ve setleri düzenleyebilirsin.|Choose a starter template. Save all days as one program and customize the exercises and sets.')}</p>
    <button className="plain" onClick={()=>{setChoosing(false);setEditing({});}}>{t('Boş program oluştur|Start with a blank program')}</button>
    <div className="template-grid">{programTemplates.map(template=><article className="panel" key={template.id}>
      <h2>{t(template.title)}</h2>
      {template.days.map((day,index)=><ProgramDay day={day} key={index}/>)}
      {template.note && <p className="muted template-note">{t(template.note)}</p>}
      <button className="primary template-use" aria-label={t('Şablonu kullan|Use template')+' · '+t(template.title)}
        onClick={()=>setEditing({program:{title:t(template.title),days:template.days}})}>{t('Şablonu kullan|Use template')}</button>
    </article>)}</div>
  </section>;
  return <section>
    <div className="program-heading"><h1>{t('Programlar|Programs')}</h1><button className="primary" onClick={()=>setChoosing(true)}>{t('+ Yeni program|+ New program')}</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {!programs.length && <p className="muted">{t('Bir program oluştur, salona geldiğinde tek dokunuşla başlat.|Create a program and start it with one tap at the gym.')}</p>}
    <div className="program-grid">{programs.map(program=><article className="panel" key={program.id}>
      <h2>{program.title}</h2>
      {program.days ? program.days.map((day,index)=><ProgramDay day={day} key={index}>
        <button className="primary" onClick={()=>onStart(program,index)}>{day.title} · {t('Başlat|Start')}</button>
      </ProgramDay>) : <MovementList day={program}/>}
      <div className={program.days?'actions saved-program-actions':'actions'}>
        {!program.days && <button className="primary" onClick={()=>onStart(program)}>{t('Başlat|Start')}</button>}
        <button className="plain" onClick={()=>setEditing({program})}>{t('Düzenle|Edit')}</button>
        <button className="plain" onClick={async()=>{
          if(!window.confirm(t('Bu program silinsin mi?|Delete this program?'))) return;
          try {await onDelete(program.id);}
          catch {setError(t('Program silinemedi.|Could not delete the program.'));}
        }}>{t('Sil|Delete')}</button>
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
    <span>{seconds ? t('Dinlenme|Rest') : t('Dinlenme bitti|Rest complete')}</span>
    {!!seconds && <strong role="timer">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>}
    <button className="plain" onClick={onStop}>{seconds?t('Geç|Skip'):t('Kapat|Dismiss')}</button>
  </div>;
}
export function ActiveWorkout({labels, session, onChange, onFinish, onCancel, onExerciseDetails}) {
  const {t}=labels;
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  function update(exerciseIndex, transform, other={}) {
    onChange({...session,...other,exercises:session.exercises.map((exercise,i)=>i===exerciseIndex ? {...exercise,sets:transform(exercise.sets)} : exercise)});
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
    <p className="muted">{checked} {t('set tamamlandı|sets completed')}</p>
    <RestTimer until={session.restUntil} t={t} onStop={()=>onChange({...session,restUntil:0})}/>
    <div className="workout-moves">{session.exercises.map((exercise,i)=>{
      const repeat=repeatableSet(exercise.sets);
      return <article className="panel" key={i}>
      <h2>{exercise.name}</h2>
      <FormTips name={exercise.name} t={t} onDetails={onExerciseDetails}/>
      {exercise.sets.map((set,j)=><div className="set workout-set" key={j}>
        <span>{j+1}</span>
        <input aria-label={exercise.name+' '+t('ağırlık (kg)|weight (kg)')+' '+(j+1)} type="number" min="0" step="any" inputMode="decimal" placeholder="kg" value={set.kg} disabled={set.done || busy} onChange={e=>update(i,sets=>sets.map((entry,k)=>k===j?{...entry,kg:e.target.value}:entry))}/>
        <input aria-label={exercise.name+' '+t('tekrar|reps')+' '+(j+1)} type="number" min="1" step="1" inputMode="numeric" placeholder={t('Tekrar|Reps')} value={set.reps} disabled={set.done || busy} onChange={e=>update(i,sets=>sets.map((entry,k)=>k===j?{...entry,reps:e.target.value}:entry))}/>
        <button className="plain set-check" aria-pressed={set.done} aria-label={exercise.name+' '+(j+1)+' · '+t('Seti tamamla|Complete set')} disabled={busy} onClick={()=>{
          if(!set.done && (String(set.kg)==='' || !Number.isFinite(Number(set.kg)) || Number(set.kg)<0 || !Number.isInteger(Number(set.reps)) || Number(set.reps)<1)) {
            setError(t('Seti işaretlemek için ağırlık ve tekrar gir. Vücut ağırlığıyla yaptıysan 0 kg yaz.|Enter weight and reps before checking the set. Use 0 kg for bodyweight.'));
            return;
          }
          setError('');
          const startTimer=!set.done && session.rest>0;
          update(i,sets=>sets.map((entry,k)=>k===j?{...entry,done:!entry.done}:entry),startTimer?{restUntil:Date.now()+session.rest*1000}:{});
        }}>✓</button>
      </div>)}
      <div className="actions">
        {repeat && <button className="plain repeat-set" disabled={busy} onClick={()=>repeatSet(i,repeat)}>
          {t('Önceki seti tekrarla|Repeat previous set')} · {repeat.previous.kg} kg × {repeat.previous.reps}
        </button>}
        <button className="plain" disabled={busy || exercise.sets.length>=50} onClick={()=>update(i,sets=>[...sets,blank()])}>{t('+ Set ekle|+ Add set')}</button>
      </div>
    </article>;})}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <p className="muted">{t('Tamamladığın setler antrenman geçmişine kaydedilir.|Completed sets are saved to your workout history.')}</p>
    <div className="actions">
      <button className="primary" disabled={!checked || busy} onClick={async()=>{
        setBusy(true);setError('');
        try {await onFinish(completedEntries(session,Date.now()));}
        catch {setError(t('Antrenman kaydedilemedi. Setlerin duruyor. Tekrar dene.|Could not save the workout. Your sets are still here. Try again.'));}
        finally {setBusy(false);}
      }}>{t('Antrenmanı bitir|Finish workout')}</button>
      <button className="plain" disabled={busy} onClick={()=>{if(window.confirm(t('Bu antrenmandan vazgeçilsin mi?|Discard this workout?'))) onCancel();}}>{t('Antrenmanı iptal et|Cancel workout')}</button>
    </div>
  </section>;
}
export function WorkoutSummary({labels, summary, onClose}) {
  const {t,number}=labels;
  const movementCount=summary.entries.length;
  const setCount=summary.entries.reduce((sum,item)=>sum+item.sets.length,0);
  return <section>
    <h1>{t('Antrenman tamamlandı|Workout complete')}</h1>
    <div className="panel"><h2>{summary.title}</h2>
      <p>{movementCount} {t(movementCount===1?'hareket|exercise':'hareket|exercises')} · {setCount} {t(setCount===1?'set':'set|sets')}</p>
      {summary.goal && <p><strong>{t('Haftalık antrenman hedefine ulaştın!|You reached your weekly workout goal!')}</strong></p>}
      {!!summary.records.length && <div className="record-list"><h3>{t('Yeni kişisel rekorlar|New personal records')}</h3>
        <ul>{summary.records.map(record=><li key={record.name}>{record.name} · {number(record.kg)} kg × {record.reps}</li>)}</ul>
      </div>}
      <button className="primary" onClick={onClose}>{t('Bugüne dön|Back to today')}</button>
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
  if(!choices.length) return <section className="section"><h2>{t('Hareket ilerlemesi|Exercise progress')}</h2><p className="muted">{t('İlerlemeyi görmek için bir hareket kaydet.|Log an exercise to see your progress.')}</p></section>;
  const max=Math.max(...points.map(point=>point.kg));
  const maxReps=Math.max(...points.map(point=>point.reps));
  return <section className="section panel">
    <h2>{t('Hareket ilerlemesi|Exercise progress')}</h2>
    <label>{t('Hareket|Exercise')}<select value={groups.get(selected)?selected:choices[0][0]} onChange={event=>setSelected(event.target.value)}>
      {choices.map(([key,items])=><option key={key} value={key}>{nameFor(items[0])}</option>)}
    </select></label>
    <p className="muted progress-caption">{max ? t('Son 8 antrenman günü · en ağır set|Last 8 workout days · heaviest set') : t('Son 8 antrenman günü · en çok tekrar|Last 8 workout days · most reps')}</p>
    <ul className="progress-list">{points.map(point=><li key={point.date}>
      <time dateTime={point.date}>{date(point.date,{day:'numeric',month:'short'})}</time>
      <progress max={max || maxReps} value={max?point.kg:point.reps} aria-label={date(point.date,{day:'numeric',month:'short'})}/>
      <strong>{number(point.kg)} kg × {point.reps}</strong>
    </li>)}</ul>
  </section>;
}

