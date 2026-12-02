import React,{useEffect,useRef,useState} from 'react';
import {exerciseForm,exerciseDetails,findExercise} from './exerciseForm.js';

export function exerciseLabel(name,t) {
  if(name==='Pull-up') return t('Barfiks|Pull-up');
  if(name==='Push-up') return t('Şınav|Push-up');
  return name;
}

export function FormTips({name, t, onDetails}) {
  const exercise=findExercise(name);
  if(!exercise || !onDetails) return null;
  return <div className="form-tips">
    <p>{t(exerciseForm[exercise][0])}</p>
    <button type="button" className="details-link" onClick={()=>onDetails(exercise)}>{t('Hareket detayına bak|View exercise details')}</button>
  </div>;
}

export function ExerciseLibrary({t,format,onDetails}) {
  const [query,setQuery]=useState('');
  const needle=query.trim().toLocaleLowerCase(format);
  const exercises=Object.keys(exerciseDetails)
    .filter(name=>[name,exerciseLabel(name,t),t(exerciseDetails[name][0])]
      .some(value=>value.toLocaleLowerCase(format).includes(needle)) || findExercise(query)===name)
    .sort((a,b)=>exerciseLabel(a,t).localeCompare(exerciseLabel(b,t),format));
  return <section>
    <h1>{t('Hareket kütüphanesi|Exercise library')}</h1>
    <label className="library-search">{t('Hareket veya bölge ara|Search exercises or muscle groups')}<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    {exercises.length ? <ul className="library-grid">{exercises.map(name=><li key={name}>
      <button className="panel library-item" onClick={()=>onDetails(name)}>
        <strong>{exerciseLabel(name,t)}</strong>
        <span className="muted">{t(exerciseDetails[name][0])}</span>
      </button>
    </li>)}</ul> : <p className="muted">{t('Aramana uygun hareket bulunamadı.|No exercises match your search.')}</p>}
  </section>;
}

export function ExerciseDetail({name,t,onClose}) {
  const dialog=useRef(null);
  useEffect(()=>{dialog.current.showModal();},[]);
  const [area,check,mistake]=exerciseDetails[name];
  const [setup,movement]=exerciseForm[name];
  return <dialog ref={dialog} onClose={onClose} aria-labelledby="exercise-detail-title" className="exercise-detail">
    <div className="dialog-head"><h2 id="exercise-detail-title">{exerciseLabel(name,t)}</h2>
      <button type="button" className="plain" aria-label={t('Kapat|Close')} onClick={()=>dialog.current.close()}>×</button></div>
    <p className="muted exercise-area">{t(area)}</p>
    <h3>{t('Hazırlık|Setup')}</h3><p>{t(setup)}</p>
    <h3>{t('Hareketi yaparken|During the movement')}</h3><p>{t(movement)} {t(check)}</p>
    <h3>{t('Sık yapılan hata|Common mistake')}</h3><p>{t(mistake)}</p>
  </dialog>;
}
