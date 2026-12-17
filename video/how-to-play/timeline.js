const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'en' ? 'en' : 'es';
const DURATION = 45;

const TEXT = {
  es: {
    introTitle: 'CÓMO JUGAR',
    introSub: 'Guía rápida de Elemental Fights',
    objectiveTitle: 'Objetivo',
    healthLabel: 'TU VIDA',
    objectiveNote: '3 cartas en campo',
    prepTitle: 'Preparación e iniciativa',
    initiative: 'Iniciativa',
    attackTitle: 'Ataque y contraataque',
    attacker: 'Atacante',
    target: 'Objetivo',
    attackDie: 'Dado de ataque',
    counter: 'Contraataque',
    actionsTitle: 'Cambio y habilidades',
    swapText: 'Cambia una carta: la entrante hereda la vida perdida.',
    abilityText: 'Usa habilidades activas con tiempo de recarga.',
    fusionTitle: 'Fusión',
    timeTitle: 'Tiempo',
    sudden: '¡Sudden death!',
    modesTitle: 'Modos de juego',
    mode1: '1 vs 1 online',
    mode2: 'Battle Royale',
    mode3: 'Modo Bot',
    mode4: 'Modo DEV',
    mode5: 'Modo historia',
    modesNote: 'El reglamento completo está debajo de este vídeo.',
    subtitles: [
      [0, 3.2, 'Cómo jugar a Elemental Fights'],
      [3.2, 9, 'Reduce la vida del rival a 0 con tus cartas.'],
      [9, 15, 'Prepara tu mano y tira iniciativa para empezar.'],
      [15, 19, 'Elige una carta atacante y un objetivo.'],
      [19, 22, 'El dado decide el daño.'],
      [22, 25, 'Si el rival sobrevive, contraataca.'],
      [25, 28.2, 'Cambia cartas con cuidado: la nueva hereda el daño.'],
      [28.2, 31, 'Las habilidades activas tienen tiempo de recarga.'],
      [31, 36, 'Fusiona dos cartas del mismo elemento.'],
      [36, 40, 'Gestiona el reloj: con poca vida llega el sudden death.'],
      [40, 45, 'Elige tu modo y comienza la batalla.'],
    ],
  },
  en: {
    introTitle: 'HOW TO PLAY',
    introSub: 'Elemental Fights quick guide',
    objectiveTitle: 'Objective',
    healthLabel: 'YOUR HEALTH',
    objectiveNote: '3 cards on the board',
    prepTitle: 'Preparation & initiative',
    initiative: 'Initiative',
    attackTitle: 'Attack & counterattack',
    attacker: 'Attacker',
    target: 'Target',
    attackDie: 'Attack die',
    counter: 'Counterattack',
    actionsTitle: 'Swap & abilities',
    swapText: 'Swap a card: the incoming one inherits the lost health.',
    abilityText: 'Use active abilities with a cooldown.',
    fusionTitle: 'Fusion',
    timeTitle: 'Time',
    sudden: 'Sudden death!',
    modesTitle: 'Game modes',
    mode1: '1 vs 1 online',
    mode2: 'Battle Royale',
    mode3: 'Bot mode',
    mode4: 'DEV mode',
    mode5: 'Story mode',
    modesNote: 'The full rules are right below this video.',
    subtitles: [
      [0, 3.2, 'How to play Elemental Fights'],
      [3.2, 9, 'Reduce the rival’s health to 0 with your cards.'],
      [9, 15, 'Prepare your hand and roll initiative to start.'],
      [15, 19, 'Choose an attacking card and a target.'],
      [19, 22, 'The die decides the damage.'],
      [22, 25, 'If the rival survives, it counterattacks.'],
      [25, 28.2, 'Swap cards carefully: the new card inherits damage.'],
      [28.2, 31, 'Active abilities have a cooldown.'],
      [31, 36, 'Fuse two cards of the same element.'],
      [36, 40, 'Watch the clock: low health triggers sudden death.'],
      [40, 45, 'Pick a mode and start the battle.'],
    ],
  },
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const fadeIO = (t, start, end, fade = 0.25) => {
  if (t < start || t > end) return 0;
  return Math.min(smooth(clamp((t - start) / fade)), smooth(clamp((end - t) / fade)));
};

const strings = TEXT[LANG];
document.documentElement.lang = LANG;

document.getElementById('intro-title').textContent = strings.introTitle;
document.getElementById('intro-sub').textContent = strings.introSub;
document.querySelectorAll('[data-i18n]').forEach((el) => {
  const key = el.getAttribute('data-i18n');
  if (key && strings[key]) el.textContent = strings[key];
});

const scenes = {
  intro: [document.getElementById('scene-intro'), 0, 3.2],
  objective: [document.getElementById('scene-objective'), 3.2, 9],
  prep: [document.getElementById('scene-prep'), 9, 15],
  attack: [document.getElementById('scene-attack'), 15, 25],
  actions: [document.getElementById('scene-actions'), 25, 31],
  fusion: [document.getElementById('scene-fusion'), 31, 36],
  time: [document.getElementById('scene-time'), 36, 40],
  modes: [document.getElementById('scene-modes'), 40, 45],
};

const arrowPath = document.getElementById('arrowPath');
const damagePop = document.getElementById('damagePop');
const counterPop = document.getElementById('counterPop');
const attackDice = document.getElementById('attackDice');
const prepDie = document.getElementById('prepDie');
const fusionLeft = document.querySelector('.fusion-left');
const fusionRight = document.querySelector('.fusion-right');
const fusionGlow = document.querySelector('.fusion-glow');
const fusionResult = document.querySelector('.fusion-result');
const timerRing = document.getElementById('timerRing');
const timerValue = document.getElementById('timerValue');
const suddenLabel = document.getElementById('suddenLabel');
const modeChips = [...document.querySelectorAll('.mode-chip')];
const introLogo = document.querySelector('.intro-logo');
const subtitleText = document.getElementById('subtitleText');
const progressFill = document.getElementById('progressFill');

function renderAt(rawTime) {
  const t = clamp(rawTime, 0, DURATION);

  for (const [el, start, end] of Object.values(scenes)) {
    el.style.opacity = String(fadeIO(t, start, end, 0.28));
  }

  // Intro
  const introT = clamp((t - 0) / 3.2);
  introLogo.style.transform = `scale(${0.94 + introT * 0.06})`;

  // Preparación: dado girando y asentándose
  const prepT = clamp((t - 9) / 6);
  const dieRotation = prepT < 0.45 ? (1 - prepT / 0.45) * 540 : 0;
  prepDie.style.transform = `rotate(${dieRotation}deg) scale(${0.92 + 0.08 * smooth(clamp(prepT / 0.45))})`;

  // Ataque
  const at = t - 15;
  const arrowProgress = smooth(clamp((at - 0.5) / 1.5));
  arrowPath.style.strokeDasharray = '340';
  arrowPath.style.strokeDashoffset = String(340 * (1 - arrowProgress));
  arrowPath.parentElement.style.opacity = String(clamp((at - 0.3) / 0.4));
  attackDice.style.opacity = String(fadeIO(at, 2.1, 6.5, 0.4));
  const damageOpacity = fadeIO(at, 3.2, 6.9, 0.35);
  damagePop.style.opacity = String(damageOpacity);
  damagePop.style.transform = `translateX(-50%) translateY(${(1 - smooth(clamp((at - 3.2) / 0.5))) * 14}px) scale(${0.8 + 0.25 * smooth(clamp((at - 3.2) / 0.45))})`;
  const counterOpacity = fadeIO(at, 6.4, 9.5, 0.35);
  counterPop.style.opacity = String(counterOpacity);
  counterPop.style.transform = `translateX(-50%) translateY(${(1 - smooth(clamp((at - 6.4) / 0.5))) * 12}px)`;

  // Acciones
  const actionsT = clamp((t - 25) / 6);
  const swapEl = document.querySelector('.swap-arrows');
  if (swapEl) swapEl.style.transform = `scale(${1 + Math.sin(actionsT * Math.PI * 8) * 0.08})`;

  // Fusión
  const ft = t - 31;
  const merge = smooth(clamp((ft - 0.5) / 1.8));
  fusionLeft.style.transform = `translateX(${merge * 250}px) scale(${1 - merge * 0.16})`;
  fusionRight.style.transform = `translateX(${-merge * 250}px) scale(${1 - merge * 0.16})`;
  const sourcesOpacity = 1 - smooth(clamp((ft - 2.05) / 0.35));
  fusionLeft.style.opacity = String(sourcesOpacity);
  fusionRight.style.opacity = String(sourcesOpacity);
  const glowOpacity = fadeIO(ft, 1.8, 3.9, 0.4);
  fusionGlow.style.opacity = String(glowOpacity * 0.95);
  fusionGlow.style.transform = `scale(${0.8 + 0.45 * smooth(clamp((ft - 1.8) / 1.5))})`;
  const resultOpacity = smooth(clamp((ft - 2.25) / 0.45));
  fusionResult.style.opacity = String(resultOpacity);
  const resultScale = 0.7 + 0.3 * smooth(clamp((ft - 2.25) / 0.5)) + Math.sin(clamp((ft - 2.7) / 2.2) * Math.PI) * 0.04;
  fusionResult.style.transform = `scale(${resultScale})`;

  // Tiempo
  const tt = t - 36;
  const critical = tt >= 1.8;
  timerRing.classList.toggle('critical', critical);
  timerValue.textContent = critical ? '15s' : '30s';
  const pulse = critical ? 1 + Math.sin((tt - 1.8) * Math.PI * 3) * 0.035 : 1;
  timerRing.style.transform = `scale(${pulse})`;
  suddenLabel.style.opacity = String(smooth(clamp((tt - 1.8) / 0.35)));

  // Modos
  const mt = t - 40;
  modeChips.forEach((chip, index) => {
    const appear = smooth(clamp((mt - index * 0.16) / 0.45));
    chip.style.opacity = String(appear);
    chip.style.transform = `translateY(${(1 - appear) * 18}px)`;
  });

  // Subtítulos
  const current = strings.subtitles.find(([start, end]) => t >= start && t < end);
  subtitleText.textContent = current ? current[2] : '';
  progressFill.style.width = `${(t / DURATION) * 100}%`;
}

window.renderAt = renderAt;
renderAt(0);
