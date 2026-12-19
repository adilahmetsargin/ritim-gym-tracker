import React from 'react';

const weekMs=7*24*60*60*1000;

function weekStart(date) {
  const utc=new Date(date+'T00:00:00Z');
  utc.setUTCDate(utc.getUTCDate()-(utc.getUTCDay()+6)%7);
  return utc.getTime();
}

export function weeklyMeasurementPoints(entries) {
  if(!entries.length) return [];
  const end=weekStart(entries[0][0]);
  const start=Math.max(end-7*weekMs,weekStart(entries.at(-1)[0]));
  const weeks=new Map();
  for(const [date,measurement] of entries) {
    const week=weekStart(date);
    if(week<start) break;
    const point=weeks.get(week) || {};
    for(const metric of ['waistCm','weightLb']) {
      if(point[metric]===undefined && Number.isFinite(measurement[metric])) point[metric]=measurement[metric];
    }
    weeks.set(week,point);
  }
  return Array.from({length:(end-start)/weekMs+1},(_,index)=>{
    const timestamp=start+index*weekMs;
    return {date:new Date(timestamp).toISOString().slice(0,10),...weeks.get(timestamp)};
  });
}

function MeasurementChart({weeks,metric,unit,title,labels}) {
  const {t,date,number}=labels;
  const values=weeks.map(week=>week[metric]).filter(Number.isFinite);
  if(!values.length) return <figure className="measurement-chart">
    <figcaption>{title}</figcaption>
    <p className="muted">{t('measurements.noWeightYet')}</p>
  </figure>;
  const min=Math.max(0,Math.floor(Math.min(...values))-1);
  const max=Math.ceil(Math.max(...values))+1;
  const axisDate=value=>date(value,{day:'numeric',month:'numeric'});
  return <figure className="measurement-chart">
    <figcaption>{title}</figcaption>
    <div className="measurement-chart-content">
      <div className="measurement-axis" aria-hidden="true"><span>{number(max)}</span><span>{number(min)}</span></div>
      <ol className="measurement-bars" aria-label={title}>
        {weeks.map(week=>{
          const value=week[metric];
          const present=Number.isFinite(value);
          const display=present ? number(value)+' '+unit : t('measurements.noEntry');
          return <li key={week.date} aria-label={t('measurements.weekOf',{date:axisDate(week.date)})+' · '+display}>
            <div className="measurement-bar-slot" aria-hidden="true">
              {present && <span className="measurement-bar" style={{height:((value-min)/(max-min))*100+'%'}}>
                <span>{number(value)}</span>
              </span>}
            </div>
            <time dateTime={week.date} aria-hidden="true">{axisDate(week.date)}</time>
          </li>;
        })}
      </ol>
    </div>
  </figure>;
}

export function MeasurementCharts({entries,labels}) {
  const {t}=labels;
  const weeks=weeklyMeasurementPoints(entries);
  if(!weeks.length) return null;
  return <div className="measurement-charts">
    <h3>{t('measurements.trends')}</h3>
    <p className="muted">{t('measurements.chartHint')}</p>
    <div className="measurement-chart-grid">
      <MeasurementChart weeks={weeks} metric="waistCm" unit="cm" title={t('measurements.waist')} labels={labels}/>
      <MeasurementChart weeks={weeks} metric="weightLb" unit="lb" title={t('measurements.weightChart')} labels={labels}/>
    </div>
  </div>;
}
