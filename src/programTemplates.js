function routine(title, movements) {
  return {
    title,
    rest: 120,
    exercises: movements.map(([name])=>name),
    targets: movements.map(([,sets,reps])=>({sets,reps})),
  };
}

export const programTemplates = [
  {
    id:'five-by-five', title:'5×5',
    note:'Deadlift 1×5, squat sonrası toplam yükü sınırlayan tek çalışma setidir. Isınma setleri buna dahil değildir.|The 1×5 deadlift is one working set to limit fatigue after squats. Warm-up sets are separate.',
    days:[
      routine('5×5 A', [['Squat',5,5],['Bench Press',5,5],['Barbell Row',5,5]]),
      routine('5×5 B', [['Squat',5,5],['Overhead Press',5,5],['Deadlift',1,5]]),
    ],
  },
  {
    id:'three-by-five', title:'3×5',
    days:[
      routine('3×5 A', [['Squat',3,5],['Bench Press',3,5],['Deadlift',1,5]]),
      routine('3×5 B', [['Squat',3,5],['Overhead Press',3,5],['Barbell Row',3,5]]),
    ],
  },
  {
    id:'full-body', title:'Full Body|Full Body',
    days:[
      routine('Full Body A', [['Squat',3,8],['Bench Press',3,8],['Lat Pulldown',3,10],['Romanian Deadlift',2,10],['Lateral Raise',2,12]]),
      routine('Full Body B', [['Leg Press',3,10],['Overhead Press',3,8],['Barbell Row',3,10],['Leg Curl',2,12],['Calf Raise',2,15]]),
    ],
  },
  {
    id:'ppl', title:'Push / Pull / Legs',
    days:[
      routine('Push', [['Bench Press',3,8],['Overhead Press',3,8],['Incline Dumbbell Press',3,10],['Lateral Raise',3,12],['Triceps Pushdown',2,12]]),
      routine('Pull', [['Barbell Row',3,8],['Lat Pulldown',3,10],['Face Pull',3,12],['Biceps Curl',3,12]]),
      routine('Legs', [['Squat',3,8],['Romanian Deadlift',3,8],['Leg Press',3,10],['Leg Curl',2,12],['Calf Raise',3,15]]),
    ],
  },
  {
    id:'upper-lower', title:'Upper / Lower',
    days:[
      routine('Upper', [['Bench Press',3,8],['Barbell Row',3,8],['Overhead Press',2,10],['Lat Pulldown',3,10],['Biceps Curl',2,12],['Triceps Pushdown',2,12]]),
      routine('Lower', [['Squat',3,8],['Romanian Deadlift',3,8],['Leg Extension',2,12],['Leg Curl',2,12],['Calf Raise',3,15]]),
    ],
  },
];
