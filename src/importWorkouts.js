import {cleanExerciseNote} from './workoutMetrics.js';

function csvRows(text, separator) {
  const rows=[];
  let row=[], value='', quoted=false;
  const input=text.replace(/^\uFEFF/,'');
  for(let i=0;i<input.length;i++) {
    const char=input[i];
    if(char==='"') {
      if(quoted && input[i+1]==='"') {value+='"';i++;}
      else quoted=!quoted;
    } else if(!quoted && char===separator) {
      row.push(value);value='';
    } else if(!quoted && (char==='\n' || char==='\r')) {
      if(char==='\r' && input[i+1]==='\n') i++;
      row.push(value);rows.push(row);row=[];value='';
    } else value+=char;
  }
  if(quoted) throw Error('Invalid CSV');
  if(row.length || value) {row.push(value);rows.push(row);}
  return rows;
}
export async function readWorkoutCsv(file) {
  const text=await file.text();
  const separator=text.split(/\r?\n/,1)[0].includes(';')?';':',';
  const [headers,...rows]=csvRows(text,separator);
  if(!headers || !['Tarih','Date'].includes(headers[0]) || headers[3]!=='Set') throw Error('Invalid Ritim CSV');
  const noteColumn=headers.findIndex(header=>header==='Not' || header==='Note');
  const records=[];
  let record;
  for(const row of rows) {
    const [date,category,name,set,weight,reps]=row;
    if(category!=='Gym') {record=null;continue;}
    const kg=Number(weight?.replace(',','.'));
    const count=Number(reps);
    const setNumber=Number(set);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name?.trim() || !weight || !Number.isFinite(kg) || kg<0 || !Number.isInteger(count) || count<1) throw Error('Invalid workout');
    if(setNumber===1) {
      record={type:'gym',date,name:name.replace(/^'(?=[\s]*[=+@-]|[\t\r\n])/,''),created:Date.now()-records.length,sets:[]};
      const note=cleanExerciseNote(row[noteColumn]?.replace(/^'(?=[\s]*[=+@-]|[\t\r\n])/,''));
      if(note) record.note=note;
      records.push(record);
    }
    if(!record || record.date!==date || setNumber!==record.sets.length+1) throw Error('Invalid sets');
    record.sets.push({kg,reps:count});
  }
  const duplicates=new Map();
  return Promise.all(records.map(async record=>{
    const key=JSON.stringify([record.date,record.name,record.sets]);
    const occurrence=duplicates.get(key)||0;
    duplicates.set(key,occurrence+1);
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key+':'+occurrence));
    const hash=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
    return {...record,id:'csv-'+hash};
  }));
}
