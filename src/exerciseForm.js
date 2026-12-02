export const exerciseForm = {
  'Squat': [
    'guide.squat.setup',
    'guide.squat.movement',
  ],
  'Bench Press': [
    'guide.benchPress.setup',
    'guide.benchPress.movement',
  ],
  'Deadlift': [
    'guide.deadlift.setup',
    'guide.deadlift.movement',
  ],
  'Barbell Row': [
    'guide.barbellRow.setup',
    'guide.barbellRow.movement',
  ],
  'Lat Pulldown': [
    'guide.latPulldown.setup',
    'guide.latPulldown.movement',
  ],
  'Overhead Press': [
    'guide.overheadPress.setup',
    'guide.overheadPress.movement',
  ],
  'Leg Press': [
    'guide.legPress.setup',
    'guide.legPress.movement',
  ],
  'Leg Curl': [
    'guide.legCurl.setup',
    'guide.legCurl.movement',
  ],
  'Leg Extension': [
    'guide.legExtension.setup',
    'guide.legExtension.movement',
  ],
  'Lunge': [
    'guide.lunge.setup',
    'guide.lunge.movement',
  ],
  'Hip Thrust': [
    'guide.hipThrust.setup',
    'guide.hipThrust.movement',
  ],
  'Romanian Deadlift': [
    'guide.romanianDeadlift.setup',
    'guide.romanianDeadlift.movement',
  ],
  'Pull-up': [
    'guide.pullUp.setup',
    'guide.pullUp.movement',
  ],
  'Push-up': [
    'guide.pushUp.setup',
    'guide.pushUp.movement',
  ],
  'Lateral Raise': [
    'guide.lateralRaise.setup',
    'guide.lateralRaise.movement',
  ],
  'Biceps Curl': [
    'guide.bicepsCurl.setup',
    'guide.bicepsCurl.movement',
  ],
  'Triceps Pushdown': [
    'guide.tricepsPushdown.setup',
    'guide.tricepsPushdown.movement',
  ],
  'Calf Raise': [
    'guide.calfRaise.setup',
    'guide.calfRaise.movement',
  ],
  'Incline Dumbbell Press': [
    'guide.inclineDumbbellPress.setup',
    'guide.inclineDumbbellPress.movement',
  ],
  'Face Pull': [
    'guide.facePull.setup',
    'guide.facePull.movement',
  ],
};
const normalizeFormName = name => name.trim().toLocaleLowerCase('en').replace(/[‐‑–—-]/g,' ').replace(/\s+/g,' ');
const aliases = new Map(Object.keys(exerciseForm).map(name=>[normalizeFormName(name),name]));
aliases.set('barfiks','Pull-up');
aliases.set('şınav','Push-up');
aliases.set('back squat','Squat');
aliases.set('barbell bench press','Bench Press');
aliases.set('rdl','Romanian Deadlift');
aliases.set('bicep curl','Biceps Curl');

export const exerciseDetails = {
  'Squat': ['guide.squat.area', 'guide.squat.check', 'guide.squat.mistake'],
  'Bench Press': ['guide.benchPress.area', 'guide.benchPress.check', 'guide.benchPress.mistake'],
  'Deadlift': ['guide.deadlift.area', 'guide.deadlift.check', 'guide.deadlift.mistake'],
  'Barbell Row': ['guide.barbellRow.area', 'guide.barbellRow.check', 'guide.barbellRow.mistake'],
  'Lat Pulldown': ['guide.latPulldown.area', 'guide.latPulldown.check', 'guide.latPulldown.mistake'],
  'Overhead Press': ['guide.overheadPress.area', 'guide.overheadPress.check', 'guide.overheadPress.mistake'],
  'Leg Press': ['guide.squat.area', 'guide.legPress.check', 'guide.legPress.mistake'],
  'Leg Curl': ['guide.legCurl.area', 'guide.legCurl.check', 'guide.legCurl.mistake'],
  'Leg Extension': ['guide.legExtension.area', 'guide.legExtension.check', 'guide.legExtension.mistake'],
  'Lunge': ['guide.squat.area', 'guide.lunge.check', 'guide.lunge.mistake'],
  'Hip Thrust': ['guide.hipThrust.area', 'guide.hipThrust.check', 'guide.hipThrust.mistake'],
  'Romanian Deadlift': ['guide.romanianDeadlift.area', 'guide.romanianDeadlift.check', 'guide.romanianDeadlift.mistake'],
  'Pull-up': ['guide.latPulldown.area', 'guide.pullUp.check', 'guide.pullUp.mistake'],
  'Push-up': ['guide.pushUp.area', 'guide.pushUp.check', 'guide.pushUp.mistake'],
  'Lateral Raise': ['guide.lateralRaise.area', 'guide.lateralRaise.check', 'guide.lateralRaise.mistake'],
  'Biceps Curl': ['guide.bicepsCurl.area', 'guide.bicepsCurl.check', 'guide.bicepsCurl.mistake'],
  'Triceps Pushdown': ['guide.tricepsPushdown.area', 'guide.tricepsPushdown.check', 'guide.tricepsPushdown.mistake'],
  'Calf Raise': ['guide.calfRaise.area', 'guide.calfRaise.check', 'guide.calfRaise.mistake'],
  'Incline Dumbbell Press': ['guide.inclineDumbbellPress.area', 'guide.inclineDumbbellPress.check', 'guide.inclineDumbbellPress.mistake'],
  'Face Pull': ['guide.facePull.area', 'guide.facePull.check', 'guide.facePull.mistake'],
};

export function findExercise(name='') {
  return aliases.get(normalizeFormName(name));
}
