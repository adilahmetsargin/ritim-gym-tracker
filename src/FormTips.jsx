import React,{useEffect,useRef,useState} from 'react';
import {exerciseForm,exerciseDetails,findExercise} from './exerciseForm.js';

export function exerciseLabel(name,t) {
  if(name==='Pull-up') return t('app.pullUp');
  if(name==='Push-up') return t('app.pushUp');
  return name;
}

export function FormTips({name, t, onDetails, custom}) {
  const exercise=findExercise(name);
  if(!name.trim() || !onDetails) return null;
  return <div className="form-tips">
    {exercise && <p>{t(exerciseForm[exercise][0])}</p>}
    {!exercise && custom && <p>{custom}</p>}
    <button type="button" className="details-link" onClick={()=>onDetails(exercise || name)}>{t(exercise || custom ? 'exercises.viewExerciseDetails' : 'exercises.addGuide')}</button>
  </div>;
}

export function ExerciseLibrary({t,format,onDetails,customNames=[]}) {
  const [query,setQuery]=useState('');
  const needle=query.trim().toLocaleLowerCase(format);
  const exercises=[...Object.keys(exerciseDetails),...customNames]
    .filter(name=>[name,exerciseLabel(name,t),t(exerciseDetails[name]?.[0] || 'exercises.customGuide')]
      .some(value=>value.toLocaleLowerCase(format).includes(needle)) || findExercise(query)===name)
    .sort((a,b)=>exerciseLabel(a,t).localeCompare(exerciseLabel(b,t),format));
  return <section>
    <h1>{t('exercises.exerciseLibrary')}</h1>
    <label className="library-search">{t('exercises.searchExercisesOrMuscleGroups')}<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    {exercises.length ? <ul className="library-grid">{exercises.map(name=><li key={name}>
      <button className="panel library-item" onClick={()=>onDetails(name)}>
        <strong>{exerciseLabel(name,t)}</strong>
        <span className="muted">{t(exerciseDetails[name]?.[0] || 'exercises.customGuide')}</span>
      </button>
    </li>)}</ul> : <p className="muted">{t('exercises.noExercisesMatchYourSearch')}</p>}
  </section>;
}

export function ExerciseDetail({name,t,onClose,custom,onSaveCustom}) {
  const dialog=useRef(null);
  useEffect(()=>{dialog.current.showModal();},[]);
  const guide=findExercise(name);
  const [draft,setDraft]=useState(custom || '');
  const [error,setError]=useState(false);
  const [saving,setSaving]=useState(false);
  const [area,check,mistake]=exerciseDetails[guide] || [];
  const [setup,movement]=exerciseForm[guide] || [];
  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError(false);
    try {
      await onSaveCustom(draft.trim());
      dialog.current?.close();
    } catch {setError(true);}
    finally {setSaving(false);}
  }
  return <dialog ref={dialog} onClose={onClose} aria-labelledby="exercise-detail-title" className="exercise-detail">
    <div className="dialog-head"><h2 id="exercise-detail-title">{exerciseLabel(name,t)}</h2>
      <button type="button" className="plain" aria-label={t('common.close')} onClick={()=>dialog.current.close()}>×</button></div>
    {guide ? <>
    <p className="muted exercise-area">{t(area)}</p>
    <h3>{t('exercises.setup')}</h3><p>{t(setup)}</p>
    <h3>{t('exercises.duringTheMovement')}</h3><p>{t(movement)} {t(check)}</p>
    <h3>{t('exercises.commonMistake')}</h3><p>{t(mistake)}</p>
    </> : <form onSubmit={save}>
      <label>{t('exercises.customGuide')}<textarea value={draft} onChange={event=>setDraft(event.target.value)} maxLength={1000} rows={5} disabled={saving}/></label>
      {error && <p className="error" role="alert">{t('exercises.guideError')}</p>}
      <button className="primary" disabled={saving}>{t('exercises.saveGuide')}</button>
    </form>}
  </dialog>;
}
