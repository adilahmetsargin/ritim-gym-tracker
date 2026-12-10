export const exerciseNoteLimit=300;

export function cleanExerciseNote(value) {
  return typeof value==='string' ? value.trim().slice(0,exerciseNoteLimit) : '';
}

export function mostRecentExerciseNote(sortedEntries) {
  return sortedEntries.find(entry=>cleanExerciseNote(entry.note))?.note || '';
}

export function bestSet(sets) {
  return sets.reduce((best,set)=>!best || beats(set,best) ? set : best,null);
}
function beats(set,best) {
  return set.kg>best.kg || (set.kg===best.kg && set.reps>best.reps);
}
export function personalRecords(previous, entries, keyFor) {
  const records=[];
  for(const entry of entries) {
    const best=bestSet(entry.sets);
    const prior=bestSet(previous.filter(item=>item.type==='gym' && keyFor(item.name)===keyFor(entry.name)).flatMap(item=>item.sets));
    if(prior && beats(best,prior)) records.push({name:entry.name,...best});
  }
  return records;
}
export function completedEntries(session, created) {
  return session.exercises.flatMap((exercise,index)=>{
    const sets=exercise.sets.filter(set=>set.done).map(({kg,reps})=>({kg:Number(kg),reps:Number(reps)}));
    const note=cleanExerciseNote(exercise.note);
    const noteInfo=note ? {note} : {};
    const programInfo=session.programId ? {programId:session.programId,programDayIndex:session.programDayIndex} : {};
    return sets.length ? [{...programInfo,...noteInfo,id:session.id+'-'+index,sessionId:session.id,sessionTitle:session.title,type:'gym',name:exercise.name,date:session.date,created:created+index,sets}] : [];
  });
}

export function nextProgramWorkout(programs, logs) {
  if(!programs.length) return null;
  const byId=new Map(programs.map(program=>[program.id,program]));
  const last=logs.reduce((latest,entry)=>{
    if(entry.type!=='gym' || !byId.has(entry.programId)) return latest;
    if(!latest || entry.date>latest.date || (entry.date===latest.date && entry.created>latest.created)) return entry;
    return latest;
  },null);
  const program=byId.get(last?.programId) || programs[0];
  const dayCount=program.days?.length || 1;
  const previousIndex=last?.programDayIndex;
  const dayIndex=Number.isInteger(previousIndex) && previousIndex>=0 && previousIndex<dayCount
    ? (previousIndex+1)%dayCount : 0;
  return {program,dayIndex};
}

export function repeatableSet(sets) {
  const index=sets.findIndex(set=>!set.done);
  if(index<=0) return null;
  return {index,previous:sets[index-1]};
}

export function groupWorkoutEntries(entries) {
  const byWorkout=new Map();
  for(const entry of entries) {
    const key=JSON.stringify([entry.date,entry.sessionId || null]);
    if(!byWorkout.has(key)) byWorkout.set(key,{key,date:entry.date,sessionId:entry.sessionId,created:entry.created,entries:[]});
    const group=byWorkout.get(key);
    group.entries.push(entry);
    group.created=Math.max(group.created,entry.created);
  }
  return [...byWorkout.values()]
    .sort((a,b)=>b.date.localeCompare(a.date) || b.created-a.created)
    .map(group=>({...group,entries:group.entries.sort((a,b)=>a.created-b.created)}));
}

export const defaultWeightIncrease=2.5;

export function suggestWeightIncrease(previous, target) {
  if(!target || !Number.isInteger(target.sets) || target.sets<1 || !Number.isInteger(target.reps) || target.reps<1) return null;
  const increase=target.increase ?? defaultWeightIncrease;
  if(!Number.isFinite(increase) || increase<=0) return null;

  // The caller supplies entries for this exercise, newest first.
  const workouts=new Map();
  for(const entry of previous) {
    const key=entry.sessionId ? 'session:'+entry.sessionId : 'day:'+entry.date;
    if(!workouts.has(key)) workouts.set(key,entry);
    if(workouts.size===2) break;
  }
  if(workouts.size<2) return null;
  const [latest,earlier]=workouts.values();
  const weight=latest.sets[0]?.kg;
  if(!Number.isFinite(weight) || weight<=0) return null;
  const meetsTarget=entry=>entry.sets.length>=target.sets &&
    entry.sets.every(set=>set.kg===weight && set.reps>=target.reps);
  if(!meetsTarget(latest) || !meetsTarget(earlier)) return null;

  return Math.round((weight+increase)*1000)/1000;
}

export function previousExerciseEntries(logs, name, date, keyFor, sessionId) {
  const key=keyFor(name);
  return logs.filter(log=>log.type==='gym' && log.date<=date &&
    (!sessionId || log.sessionId!==sessionId) && keyFor(log.name)===key)
    .sort((a,b)=>b.date.localeCompare(a.date) || b.created-a.created);
}

export function copyWorkoutSets(previousSets) {
  return previousSets.map(({kg,reps})=>({kg,reps,done:false}));
}

export function previousProgramDayEntry(previous, session) {
  if(!session.programId) return undefined;
  return previous.find(entry=>entry.programId===session.programId &&
    (entry.programDayIndex ?? 0)===(session.programDayIndex ?? 0));
}
