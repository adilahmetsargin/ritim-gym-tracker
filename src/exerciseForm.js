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
  'Hip Adduction': ['guide.hipAdduction.setup', 'guide.hipAdduction.movement'],
  'Hip Abduction': ['guide.hipAbduction.setup', 'guide.hipAbduction.movement'],
  'Machine Chest Press': ['guide.machineChestPress.setup', 'guide.machineChestPress.movement'],
  'Plate-Loaded Bench Press': ['guide.plateLoadedBenchPress.setup', 'guide.plateLoadedBenchPress.movement'],
  'Hack Squat': ['guide.hackSquat.setup', 'guide.hackSquat.movement'],
  'Seated Calf Raise': ['guide.seatedCalfRaise.setup', 'guide.seatedCalfRaise.movement'],
  'Seated Cable Row': ['guide.seatedCableRow.setup', 'guide.seatedCableRow.movement'],
  'Pec Deck': ['guide.pecDeck.setup', 'guide.pecDeck.movement'],
  'Reverse Pec Deck': ['guide.reversePecDeck.setup', 'guide.reversePecDeck.movement'],
  'Machine Shoulder Press': ['guide.machineShoulderPress.setup', 'guide.machineShoulderPress.movement'],
  'Assisted Pull-up': ['guide.assistedPullUp.setup', 'guide.assistedPullUp.movement'],
  'Smith Machine Bench Press': ['guide.smithMachineBenchPress.setup', 'guide.smithMachineBenchPress.movement'],
  'Smith Machine Squat': ['guide.smithMachineSquat.setup', 'guide.smithMachineSquat.movement'],
  'Ab Crunch Machine': ['guide.abCrunchMachine.setup', 'guide.abCrunchMachine.movement'],
  'Cable Fly': ['guide.cableFly.setup', 'guide.cableFly.movement'],
  'Cable Kickback': ['guide.cableKickback.setup', 'guide.cableKickback.movement'],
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
  'Hip Adduction': ['guide.hipAdduction.area', 'guide.hipAdduction.check', 'guide.hipAdduction.mistake'],
  'Hip Abduction': ['guide.hipAbduction.area', 'guide.hipAbduction.check', 'guide.hipAbduction.mistake'],
  'Machine Chest Press': ['guide.machineChestPress.area', 'guide.machineChestPress.check', 'guide.machineChestPress.mistake'],
  'Plate-Loaded Bench Press': ['guide.plateLoadedBenchPress.area', 'guide.plateLoadedBenchPress.check', 'guide.plateLoadedBenchPress.mistake'],
  'Hack Squat': ['guide.hackSquat.area', 'guide.hackSquat.check', 'guide.hackSquat.mistake'],
  'Seated Calf Raise': ['guide.seatedCalfRaise.area', 'guide.seatedCalfRaise.check', 'guide.seatedCalfRaise.mistake'],
  'Seated Cable Row': ['guide.seatedCableRow.area', 'guide.seatedCableRow.check', 'guide.seatedCableRow.mistake'],
  'Pec Deck': ['guide.pecDeck.area', 'guide.pecDeck.check', 'guide.pecDeck.mistake'],
  'Reverse Pec Deck': ['guide.reversePecDeck.area', 'guide.reversePecDeck.check', 'guide.reversePecDeck.mistake'],
  'Machine Shoulder Press': ['guide.machineShoulderPress.area', 'guide.machineShoulderPress.check', 'guide.machineShoulderPress.mistake'],
  'Assisted Pull-up': ['guide.assistedPullUp.area', 'guide.assistedPullUp.check', 'guide.assistedPullUp.mistake'],
  'Smith Machine Bench Press': ['guide.smithMachineBenchPress.area', 'guide.smithMachineBenchPress.check', 'guide.smithMachineBenchPress.mistake'],
  'Smith Machine Squat': ['guide.smithMachineSquat.area', 'guide.smithMachineSquat.check', 'guide.smithMachineSquat.mistake'],
  'Ab Crunch Machine': ['guide.abCrunchMachine.area', 'guide.abCrunchMachine.check', 'guide.abCrunchMachine.mistake'],
  'Cable Fly': ['guide.cableFly.area', 'guide.cableFly.check', 'guide.cableFly.mistake'],
  'Cable Kickback': ['guide.cableKickback.area', 'guide.cableKickback.check', 'guide.cableKickback.mistake'],
};

const machineAliases = [
  ['Hip Adduction', ["Hip", "Hip Adductor", "Inner Thigh", "Inner Thigh Machine", "Hip Adductor Machine"]],
  ['Hip Abduction', ["Hip Abductor", "Outer Thigh", "Outer Thigh Machine", "Hip Abductor Machine"]],
  ['Machine Chest Press', ["Chest Press", "Seated Chest Press"]],
  ['Plate-Loaded Bench Press', ["Supine Bench Press", "Magnum Supine Bench Press"]],
  ['Hack Squat', ["Hack Squat Machine", "Magnum Hack Squat"]],
  ['Seated Calf Raise', ["Seated Calf Machine", "Seated Calf"]],
  ['Seated Cable Row', ["Seated Row", "Seated Low Row", "Cable Row", "Low Row"]],
  ['Pec Deck', ["Pec Fly", "Pec Deck Fly", "Chest Fly Machine", "Machine Chest Fly", "Machine Fly"]],
  ['Reverse Pec Deck', ["Rear Delt Fly", "Reverse Fly Machine", "Rear Delt Machine"]],
  ['Machine Shoulder Press', ["Shoulder Press Machine", "Seated Shoulder Press"]],
  ['Assisted Pull-up', ["Assisted Pullup", "Assisted Chin Up Machine", "Assisted Pull-up Machine"]],
  ['Smith Machine Bench Press', ["Smith Bench Press", "Smith Bench"]],
  ['Smith Machine Squat', ["Smith Squat"]],
  ['Ab Crunch Machine', ["Ab Machine", "Ab Crunch", "Abdominal Crunch Machine"]],
  ['Cable Fly', ["Cable Crossover", "Cable Chest Fly"]],
  ['Cable Kickback', ["Glute Kickback", "Cable Glute Kickback", "Cable Hip Extension"]],
];
for(const [name,labels] of machineAliases) {
  for(const label of labels) aliases.set(normalizeFormName(label),name);
}

export function findExercise(name='') {
  return aliases.get(normalizeFormName(name));
}
