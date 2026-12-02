import React from 'react';
import {groupWorkoutEntries} from './workoutMetrics.js';

export function WorkoutHistory({items, programs, labels, matches, nameFor, onEdit}) {
  const {t,date,number}=labels;
  const programById=new Map(programs.map(program=>[program.id,program]));
  const groups=groupWorkoutEntries(items).filter(group=>group.entries.some(matches));
  if(!groups.length) return <div className="panel"><p className="muted">{t('history.noEntriesMatchYourFilters')}</p></div>;
  return <div className="workout-history">{groups.map(group=>{
    const program=programById.get(group.entries[0].programId);
    const programTitle=program?.days?.[group.entries[0].programDayIndex]?.title || program?.title;
    const title=group.sessionId
      ? group.entries.find(entry=>entry.sessionTitle)?.sessionTitle || programTitle || t('history.workout')
      : t('history.individualExerciseLogs');
    const sets=group.entries.reduce((sum,entry)=>sum+entry.sets.length,0);
    const exercises=group.entries.length;
    return <details key={group.key} className="panel history-workout">
      <summary>
        <span><strong>{title}</strong><small>{number(exercises)} {t(exercises===1?'programs.exercise':'programs.exercises')} · {number(sets)} {t(sets===1?'set':'programs.sets2')}</small></span>
        <time dateTime={group.date}>{date(group.date,{day:'numeric',month:'short',year:'numeric'})}</time>
      </summary>
      <ul className="history-workout-entries">{group.entries.map(entry=><li key={entry.id}>
        <div><strong>{nameFor(entry)}</strong><p className="muted">{entry.sets.map(set=>number(set.kg)+' kg × '+number(set.reps)).join(' · ')}</p>{entry.note && <p className="exercise-note-text"><strong>{t('notes.label')}</strong> · {entry.note}</p>}</div>
        <button className="plain" onClick={()=>onEdit(entry)} aria-label={t('common.edit')+' · '+nameFor(entry)}>{t('common.edit')}</button>
      </li>)}</ul>
    </details>;
  })}</div>;
}
