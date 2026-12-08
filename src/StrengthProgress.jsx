import React,{useState} from 'react';
import {bestSet,groupWorkoutEntries,suggestWeightIncrease} from './workoutMetrics.js';

const repsAtWeight=(sets,kg)=>sets.reduce((total,set)=>total+(set.kg===kg ? set.reps : 0),0);

function TrainingChart({workouts,labels}) {
  const {t,date,number}=labels;
  const [mode,setMode]=useState('weight');
  const [chosenWeight,setChosenWeight]=useState(null);
  const recent=workouts.slice(0,8);
  const weights=[...new Set(recent.flatMap(workout=>workout.sets.map(set=>set.kg)))].sort((a,b)=>b-a);
  const kg=weights.includes(chosenWeight) ? chosenWeight : bestSet(workouts[0].sets).kg;
  const points=[...recent].reverse().flatMap(workout=>{
    if(mode==='weight') {
      const best=bestSet(workout.sets);
      return [{...workout,value:best.kg,label:number(best.kg)+' kg × '+number(best.reps)}];
    }
    const reps=repsAtWeight(workout.sets,kg);
    return reps ? [{...workout,value:reps,label:t('strength.reps',{count:number(reps)})}] : [];
  });
  const max=Math.max(1,...points.map(point=>point.value));
  return <div className="strength-chart">
    <div className="actions" role="group" aria-label={t('strength.chart')}>
      <button className="plain" aria-pressed={mode==='weight'} onClick={()=>setMode('weight')}>{t('strength.weight')}</button>
      <button className="plain" aria-pressed={mode==='reps'} onClick={()=>setMode('reps')}>{t('strength.sameWeightReps')}</button>
    </div>
    {mode==='reps' && <label>{t('strength.selectWeight')}<select value={kg} onChange={event=>setChosenWeight(Number(event.target.value))}>
      {weights.map(weight=><option key={weight} value={weight}>{number(weight)} kg</option>)}
    </select></label>}
    <p className="muted progress-caption">{t(mode==='weight'?'strength.weightCaption':'strength.repsCaption')}</p>
    <ul className="progress-list">{points.map(point=><li key={point.key}>
      <time dateTime={point.date}>{date(point.date,{day:'numeric',month:'short'})}</time>
      <span className="strength-bar" aria-hidden="true"><span style={{width:(point.value/max*100)+'%'}}/></span>
      <strong>{point.label}</strong>
    </li>)}</ul>
  </div>;
}

function RecentWorkout({workout,label,labels}) {
  const {t,date,number}=labels;
  if(!workout) return <div><h4>{label}</h4><p className="muted">{t('strength.noPreviousWorkout')}</p></div>;
  return <div>
    <h4>{label}</h4>
    <time className="muted" dateTime={workout.date}>{date(workout.date,{year:'numeric',month:'short',day:'numeric'})}</time>
    <ol>{workout.sets.map((set,index)=><li key={index}>{number(set.kg)} kg × {number(set.reps)}</li>)}</ol>
  </div>;
}

function StrengthCard({name,workouts,targets,logs,labels}) {
  const {t,number}=labels;
  const [open,setOpen]=useState(false);
  const [latest,previous]=workouts;
  const top=bestSet(latest.sets);
  const previousTop=previous && bestSet(previous.sets);
  const previousReps=previous && repsAtWeight(previous.sets,top.kg);
  const delta=previousReps ? repsAtWeight(latest.sets,top.kg)-previousReps : null;
  const suggestions=targets.flatMap(({key,title,target})=>{
    const kg=suggestWeightIncrease(logs,target);
    return kg===null ? [] : [{key,title,kg}];
  });
  return <details className="panel strength-card" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary><span><strong>{name}</strong><small>{t('strength.lastBestSet')} · {number(top.kg)} kg × {number(top.reps)}</small></span>
      {delta>0 && <strong className="strength-gain">{t('strength.moreReps',{count:number(delta),weight:number(top.kg)})}</strong>}
      {!(delta>0) && previousTop && top.kg>previousTop.kg && <strong className="strength-gain">+{number(top.kg-previousTop.kg)} kg</strong>}
    </summary>
    {open && <div className="strength-card-detail">
      <div className="strength-comparison">
        <RecentWorkout workout={latest} label={t('strength.latest')} labels={labels}/>
        <RecentWorkout workout={previous} label={t('strength.previous')} labels={labels}/>
      </div>
      <TrainingChart workouts={workouts} labels={labels}/>
      {!!suggestions.length && <div className="weight-suggestion strength-suggestions">
        <h3>{t('strength.suggestedWeight')}</h3>
        {suggestions.map(suggestion=><p key={suggestion.key}><strong>{number(suggestion.kg)} kg</strong> · {suggestion.title}</p>)}
        <p className="muted">{t('progression.targetMetTwice')}</p>
      </div>}
    </div>}
  </details>;
}

export function StrengthProgress({logs,programs,labels,keyFor,nameFor}) {
  const {t,format}=labels;
  const [query,setQuery]=useState('');
  const groups=new Map();
  for(const entry of logs) {
    if(entry.type!=='gym' || !entry.sets.length) continue;
    const key=keyFor(entry.name);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(entry);
  }
  const targets=new Map();
  for(const program of programs) {
    (program.days || [program]).forEach((day,dayIndex)=>day.exercises.forEach((name,i)=>{
      const target=day.targets?.[i];
      if(!target) return;
      const key=keyFor(name);
      if(!targets.has(key)) targets.set(key,[]);
      targets.get(key).push({key:program.id+':'+dayIndex,title:program.days ? program.title+' · '+day.title : program.title,target});
    }));
  }
  const needle=query.trim().toLocaleLowerCase(format);
  const cards=[...groups].map(([key,entries])=>({key,entries,name:nameFor(entries[0])}))
    .filter(({key,name})=>!needle || name.toLocaleLowerCase(format).includes(needle) || keyFor(query)===key)
    .sort((a,b)=>a.name.localeCompare(b.name,format));
  return <section className="section strength-progress">
    <h2>{t('strength.title')}</h2>
    {!groups.size ? <p className="muted">{t('strength.empty')}</p> : <>
      <label className="library-search">{t('strength.search')}<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      {!cards.length && <p className="muted">{t('exercises.noExercisesMatchYourSearch')}</p>}
      <div className="strength-cards">{cards.map(({key,name,entries})=>{
        const previous=[...entries].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);
        const workouts=groupWorkoutEntries(previous).map(group=>({...group,sets:group.entries.flatMap(entry=>entry.sets)}));
        return <StrengthCard key={key} name={name} workouts={workouts} targets={targets.get(key)||[]} logs={previous} labels={labels}/>;
      })}</div>
    </>}
  </section>;
}
