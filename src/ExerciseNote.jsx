import React from 'react';
import {exerciseNoteLimit} from './workoutMetrics.js';

export function PreviousExerciseNote({note,t}) {
  if(!note) return null;
  return <div className="previous-note">
    <strong>{t('notes.previous')}</strong>
    <p className="exercise-note-text">{note}</p>
  </div>;
}

export function ExerciseNoteInput({t,exercise,...props}) {
  return <label className="exercise-note-input">
    {t('notes.optional')}
    <textarea rows={2} maxLength={exerciseNoteLimit} placeholder={t('notes.example')}
      aria-label={exercise ? t('notes.forExercise',{exercise}) : undefined} {...props}/>
  </label>;
}
