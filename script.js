/*
  Lógica:
  - Selector 24/32/64, Home/Restart
  - Giro 3D robusto (caras se animan individualmente)
  - Emparejadas: quedan boca arriba y desactivadas
  - Fallo: se giran de vuelta
  - 64 cartas usa 8 columnas (8×8)
*/

const DEFAULT_GAME_DURATION_MS = 10 * 60 * 1000; // 10 minutos

// 32 pares (texto ↔ imagen). Las “imagen” se verán BLANCAS si no hay archivos en /assets.
const WORDS = [
  { id: 'cat', text: 'cat', image: 'assets/cat.png' },
  { id: 'dog', text: 'dog', image: 'assets/dog.png' },
  { id: 'apple', text: 'apple', image: 'assets/apple.png' },
  { id: 'car', text: 'car', image: 'assets/car.png' },
  { id: 'house', text: 'house', image: 'assets/house.png' },
  { id: 'sun', text: 'sun', image: 'assets/sun.png' },
  { id: 'ball', text: 'ball', image: 'assets/ball.png' },
  { id: 'book', text: 'book', image: 'assets/book.png' },
  { id: 'tree', text: 'tree', image: 'assets/tree.png' },
  { id: 'fish', text: 'fish', image: 'assets/fish.png' },
  { id: 'chair', text: 'chair', image: 'assets/chair.png' },
  { id: 'plane', text: 'plane', image: 'assets/plane.png' },
  { id: 'train', text: 'train', image: 'assets/train.png' },
  { id: 'bird', text: 'bird', image: 'assets/bird.png' },
  { id: 'shoe', text: 'shoe', image: 'assets/shoe.png' },
  { id: 'milk', text: 'milk', image: 'assets/milk.png' },
  { id: 'water', text: 'water', image: 'assets/water.png' },
  { id: 'bread', text: 'bread', image: 'assets/bread.png' },
  { id: 'phone', text: 'phone', image: 'assets/phone.png' },
  { id: 'computer', text: 'computer', image: 'assets/computer.png' },
  { id: 'pencil', text: 'pencil', image: 'assets/pencil.png' },
  { id: 'eyes',   text: 'eyes',   image: 'assets/eyes.png' },
  { id: 'ears',   text: 'ears',   image: 'assets/ears.png' },
  { id: 'nose',   text: 'nose',   image: 'assets/nose.png' },
  { id: 'mouth',  text: 'mouth',  image: 'assets/mouth.png' },
  { id: 'hands',  text: 'hands',  image: 'assets/hands.png' },
  { id: 'legs',   text: 'legs',   image: 'assets/legs.png' },
  { id: 'feet',   text: 'feet',   image: 'assets/feet.png' },
  { id: 'cow',    text: 'cow',    image: 'assets/cow.png' },
  { id: 'horse',  text: 'horse',  image: 'assets/horse.png' },
  { id: 'duck',   text: 'duck',   image: 'assets/duck.png' },
  { id: 'frog',   text: 'frog',   image: 'assets/frog.png' },
];

const gridEl = document.getElementById('grid');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const landingEl = document.getElementById('landing');
const startBtn = document.getElementById('startBtn');
const opt24 = document.getElementById('opt24');
const opt32 = document.getElementById('opt32');
const opt64 = document.getElementById('opt64');
const resultEl = document.getElementById('result');
const finalMsgEl = document.getElementById('finalMsg');
const restartBtn = document.getElementById('restartBtn');
const homeBtn = document.getElementById('homeBtn');
const homeOverlayBtn = document.getElementById('homeOverlayBtn');

let state = {
  deck: [],
  flipped: [],
  matchedIds: new Set(),
  score: 0,
  remainingPairs: 12,
  allowClick: true,
  timerMs: DEFAULT_GAME_DURATION_MS,
  endAt: 0,
  tickInterval: null,
  gameOver: false,
  pairsTarget: null, // 12, 16 o 32
};

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function beep(freq=600, duration=0.12, type='sine', gain=0.05){
  const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = gain;
  o.connect(g); g.connect(audioCtx.destination); o.start();
  setTimeout(()=>{ o.stop(); }, duration*1000);
}
function successTone(){ beep(740,0.08,'sine',0.06); setTimeout(()=>beep(880,0.12,'sine',0.06),80); }
function errorTone(){ beep(220,0.12,'square',0.06); }
function startTone(){ beep(523,0.08,'sine',0.05); setTimeout(()=>beep(659,0.08,'sine',0.05),90); setTimeout(()=>beep(784,0.12,'sine',0.05),180); }

function buildDeck(pairCount){
  if(WORDS.length < pairCount){
    alert(`No hay suficientes palabras (hay ${WORDS.length} y necesitas ${pairCount}). Añade más en WORDS.`);
  }
  const chosen = WORDS.slice(0, pairCount);
  const deck = [];
  for(const w of chosen){
    deck.push({ id:w.id, type:'text', label:w.text });
    deck.push({ id:w.id, type:'image', image:w.image, alt:w.text });
  }
  return shuffle(deck);
}
function shuffle(arr){ const a = arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function fmt(ms){ const s=Math.max(0,Math.floor(ms/1000)); const m=Math.floor(s/60); const r=s%60; return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`; }

function startTimer(){
  state.endAt = Date.now() + state.timerMs;
  timerEl.textContent = fmt(state.timerMs);
  clearInterval(state.tickInterval);
  state.tickInterval = setInterval(()=>{
    const left = state.endAt - Date.now();
    if(left <= 0){ timerEl.textContent='00:00'; clearInterval(state.tickInterval); endGame(false); }
    else { timerEl.textContent = fmt(left); }
  }, 250);
}

function endGame(won){
  state.gameOver = true; state.allowClick = false; resultEl.classList.add('show');
  const totalPairs = state.pairsTarget || 12;
  const pairsFound = totalPairs - state.remainingPairs;
  finalMsgEl.textContent = won ? `You found all pairs! 🎉 Score: ${pairsFound}` : `Time's up! ⏰ Your score: ${pairsFound}`;
}
function updateScore(){
  const totalPairs = state.pairsTarget || 12;
  const pairsFound = totalPairs - state.remainingPairs;
  state.score = pairsFound; scoreEl.textContent = state.score;
  if(state.remainingPairs === 0){ endGame(true); }
}

/* Render: “imagen” -> BLANCO para tests sin assets */
function renderCard(card, idx){
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'card';
  el.dataset.index = idx;
  el.setAttribute('aria-label', card.type==='text' ? `Text ${card.label}` : `Image for ${card.alt}`);

  let backHTML;
  if(card.type === 'image'){
    backHTML = `<div class="img-wrap"><img src="${card.image}" alt="${card.alt}"></div>`;
  } else {
    backHTML = `<div class="label">${card.label}</div>`;
  }

  el.innerHTML = `
    <div class="face front"><div class="dot"></div></div>
    <div class="face back">${backHTML}</div>
  `;
  el.addEventListener('click', onCardClick);
  return el;
}

function onCardClick(e){
  e.preventDefault(); e.stopPropagation();
  if(!state.allowClick || state.gameOver) return;

  const el = e.currentTarget;
  const idx = Number(el.dataset.index);
  if(el.classList.contains('matched')) return;
  if(state.flipped.includes(idx)) return;

  flipUp(idx);

  if(state.flipped.length === 2){
    state.allowClick = false;
    const [aIdx,bIdx] = state.flipped;
    const a = state.deck[aIdx], b = state.deck[bIdx];

    if(a.id===b.id && a.type!==b.type){
      setTimeout(()=>{
        markMatch(state.flipped);
        state.flipped = [];
        state.allowClick = true;
        successTone();
      }, 300);
    } else {
      setTimeout(()=>{
        shake(state.flipped);
        setTimeout(()=>{
          flipDownAll(state.flipped);
          state.flipped = [];
          state.allowClick = true;
          errorTone();
        }, 380);
      }, 260);
    }
  }
}

function elByIndex(i){ return gridEl.querySelector(`.card[data-index="${i}"]`); }
function flipUp(i){ elByIndex(i).classList.add('flipped'); state.flipped.push(i); }
function flipDownAll(ix){ for(const i of ix){ elByIndex(i).classList.remove('flipped'); } }
function markMatch(ix){
  for(const i of ix){
    const node = elByIndex(i);
    node.classList.add('matched','pulse'); node.setAttribute('aria-disabled','true');
  }
  state.matchedIds.add(state.deck[ix[0]].id);
  state.remainingPairs--; updateScore();
}
function shake(ix){
  for(const i of ix){
    const node = elByIndex(i);
    node.classList.add('shake'); setTimeout(()=> node.classList.remove('shake'), 480);
  }
}

/********** Ciclo **********/
function initGame(){
  const u = new URL(location.href); const qTime = Number(u.searchParams.get('time'));
  state.timerMs = Number.isFinite(qTime) && qTime>0 ? qTime*1000 : DEFAULT_GAME_DURATION_MS;

  const pairCount = state.pairsTarget || 12;

  state.deck = buildDeck(pairCount);
  state.flipped = []; state.matchedIds = new Set();
  state.score = 0; state.remainingPairs = pairCount;
  state.allowClick = true; state.gameOver = false;

  gridEl.innerHTML='';
  state.deck.forEach((card, idx)=> gridEl.appendChild(renderCard(card, idx)));

  updateScore(); startTimer(); startTone();
}
function restart(){ resultEl.classList.remove('show'); initGame(); }

function goHome(){
  clearInterval(state.tickInterval);
  state = { deck: [], flipped: [], matchedIds:new Set(), score:0, remainingPairs:12, allowClick:true,
            timerMs:DEFAULT_GAME_DURATION_MS, endAt:0, tickInterval:null, gameOver:false, pairsTarget:null };
  gridEl.innerHTML = ''; scoreEl.textContent = '0'; timerEl.textContent = '10:00';
  opt24.classList.remove('active'); opt32.classList.remove('active'); opt64.classList.remove('active');
  startBtn.disabled = true; resultEl.classList.remove('show'); landingEl.classList.remove('hidden');
  gridEl.style.removeProperty('--cols');
}

/********** Selector de tablero **********/
function applyColsForPairs(pairs){
  // 12 pares -> 24 cartas -> 4×6  | 16 pares -> 4×8  | 32 pares -> 8×8
  const cols = (pairs === 32) ? 8 : 4;
  gridEl.style.setProperty('--cols', cols);
}

function selectPairs(btn){
  opt24.classList.remove('active'); opt32.classList.remove('active'); opt64.classList.remove('active');
  btn.classList.add('active');
  const p = Number(btn.dataset.pairs);
  state.pairsTarget = p;
  applyColsForPairs(p);
  startBtn.disabled = false;
}
opt24.addEventListener('click', ()=>selectPairs(opt24));
opt32.addEventListener('click', ()=>selectPairs(opt32));
opt64.addEventListener('click', ()=>selectPairs(opt64));

startBtn.addEventListener('click', ()=>{
  if(!state.pairsTarget){ alert('Elige un tablero: 24, 32 o 64 cartas.'); return; }
  landingEl.classList.add('hidden'); setTimeout(()=>{ initGame(); }, 320);
});
restartBtn.addEventListener('click', ()=> restart());
homeBtn.addEventListener('click', ()=> goHome());
homeOverlayBtn.addEventListener('click', ()=> goHome());
document.addEventListener('keydown', (e)=>{ if(e.key.toLowerCase()==='r' && state.gameOver){ restart(); } });
