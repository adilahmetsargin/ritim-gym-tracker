import React,{useState} from 'react';
import {MeasurementCharts} from './MeasurementCharts.jsx';

export function BodyMeasurements({measurements={},today,labels,onSave}) {
  const {t,date,number,format}=labels;
  const [selectedDate,setSelectedDate]=useState(today);
  const [waist,setWaist]=useState(measurements[today]?.waistCm ?? '');
  const [weight,setWeight]=useState(measurements[today]?.weightLb ?? '');
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState('');
  const entries=Object.entries(measurements).sort(([a],[b])=>b.localeCompare(a));
  const [latest,previous]=entries;
  const change=previous ? latest[1].waistCm-previous[1].waistCm : null;

  function selectDate(value) {
    setSelectedDate(value);
    setWaist(measurements[value]?.waistCm ?? '');
    setWeight(measurements[value]?.weightLb ?? '');
    setNotice('');
  }

  async function submit(event) {
    event.preventDefault();
    if(saving) return;
    setSaving(true);
    setNotice('');
    try {
      await onSave(selectedDate,{waistCm:Number(waist),weightLb:weight===''?null:Number(weight)});
      setNotice('measurements.saved');
    } catch {
      setNotice('measurements.error');
    } finally {setSaving(false);}
  }

  return <section className="section panel body-measurements" aria-labelledby="body-measurements-heading">
    <h2 id="body-measurements-heading">{t('measurements.title')}</h2>
    <p className="muted">{t('measurements.weeklyHint')}</p>
    {latest && <p className="measurement-latest">
      <strong>{t('measurements.latest',{waist:number(latest[1].waistCm)})}</strong>
      {change!==null && <span>{t('measurements.change',{
        change:change.toLocaleString(format,{maximumFractionDigits:1,signDisplay:'exceptZero'}),
      })}</span>}
    </p>}
    <form onSubmit={submit} className="measurement-form">
      <label>{t('app.date')}<input type="date" required max={today} value={selectedDate} disabled={saving} onChange={event=>selectDate(event.target.value)}/></label>
      <label>{t('measurements.waist')}<input type="number" min="0.1" step="0.1" inputMode="decimal" required value={waist} disabled={saving} onChange={event=>{setWaist(event.target.value);setNotice('');}}/></label>
      <label>{t('measurements.weight')}<input type="number" min="0.1" step="0.1" inputMode="decimal" value={weight} disabled={saving} onChange={event=>{setWeight(event.target.value);setNotice('');}}/></label>
      <button className="primary" disabled={saving}>{t(measurements[selectedDate]?'measurements.update':'measurements.save')}</button>
      {notice && <p className={notice==='measurements.error'?'error':undefined} role={notice==='measurements.error'?'alert':'status'}>{t(notice)}</p>}
    </form>
    <MeasurementCharts entries={entries} labels={labels}/>
    {!!entries.length && <ul className="measurement-history">
      {entries.map(([loggedDate,entry])=><li key={loggedDate}>
        <time dateTime={loggedDate}>{date(loggedDate,{day:'numeric',month:'short',year:'numeric'})}</time>
        <span><strong>{number(entry.waistCm)} cm</strong>{entry.weightLb!=null && ' · '+number(entry.weightLb)+' lb'}</span>
        <button type="button" className="plain" disabled={saving} onClick={()=>selectDate(loggedDate)}>{t('common.edit')}</button>
      </li>)}
    </ul>}
  </section>;
}
