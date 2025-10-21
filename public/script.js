
/* v2 script - stable, EASY/HARD, head scale 1.5x */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const timeEl = document.getElementById('time');
const scoreEl = document.getElementById('score');
const modeLabel = document.getElementById('modeLabel');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const replayBtn = document.getElementById('replayBtn');
const modeSelect = document.getElementById('modeSelect');
const menu = document.getElementById('menu');
const gameArea = document.getElementById('gameArea');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayMode = document.getElementById('overlayMode');
const overlayScore = document.getElementById('overlayScore');
const overlayTime = document.getElementById('overlayTime');
const overlayReplay = document.getElementById('overlayReplay');
const overlayMenu = document.getElementById('overlayMenu');

const CANVAS_SIZE = 400;
const GRID = 3;
const PADDING = 12;
const GAP = 12;
const HEAD_SCALE = 1.5;
const holeSize = (CANVAS_SIZE - PADDING*2 - (GRID-1)*GAP) / GRID;
const holes = [];
for(let r=0;r<GRID;r++){
  for(let c=0;c<GRID;c++){
    const x = PADDING + c*(holeSize+GAP);
    const y = PADDING + r*(holeSize+GAP);
    holes.push({x,y,w:holeSize,h:holeSize, up:false, until:0, star:null, hitText:null, hitSince:0});
  }
}
let headImg = new Image();
headImg.src = 'assets/devil.png';

let gameDuration = 30;
let timeLeft = 30;
let timerInterval = null;
let running = false;
let paused = false;
let popTimers = [];
let popIntervalHandle = null;
let lastHole = -1;
let score = 0;
let combo = 1;
let comboTimer = null;

function applyMode(mode){
  if(mode==='easy'){ gameDuration = 30; modeLabel.textContent = 'EASY'; }
  else if(mode==='hard'){ gameDuration = 20; modeLabel.textContent = 'HARD'; }
  timeLeft = gameDuration; timeEl.textContent = timeLeft;
}
function randomInt(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
function randomHole(){ let idx = randomInt(0, holes.length-1); if(idx===lastHole) idx = (idx+1)%holes.length; lastHole = idx; return idx; }

function startPopping(mode){
  clearPops();
  let baseFreq = mode === 'hard' ? 600 : 900;
  popIntervalHandle = setInterval(()=>{
    if(!running || paused) return;
    const idx = randomHole();
    const hole = holes[idx];
    const stay = mode === 'hard' ? randomInt(450,900) : randomInt(600,1200);
    hole.up = true;
    hole.until = performance.now() + stay;
    const t = setTimeout(()=>{ hole.up = false; }, stay);
    popTimers.push(t);
  }, baseFreq);
}
function clearPops(){ if(popIntervalHandle){ clearInterval(popIntervalHandle); popIntervalHandle = null; } popTimers.forEach(t=>clearTimeout(t)); popTimers = []; }

function draw(){
  ctx.clearRect(0,0,CANVAS_SIZE,CANVAS_SIZE);
  holes.forEach(h=>{
    // well
    roundRect(ctx, h.x, h.y, h.w, h.h, 12, '#0b0b0b', true);
    ctx.globalAlpha = 0.12;
    roundRect(ctx, h.x+2, h.y + h.h*0.6, h.w-4, h.h*0.4, 12, '#fff', true);
    ctx.globalAlpha = 1;
  });
  holes.forEach(h=>{
    if(h.up){
      const iw = h.w * 0.9 * HEAD_SCALE;
      const ih = iw * (headImg.height / headImg.width || 1);
      const dx = h.x + (h.w - iw)/2;
      const visibleY = h.y + h.h*(1 - 0.52);
      const bounce = Math.sin(performance.now()/60 + (h.x+h.y)) * 4;
      const dy = visibleY - ih/2 + bounce;
      ctx.drawImage(headImg, dx, dy, iw, ih);
    }
    if(h.hitText){
      ctx.save();
      ctx.globalAlpha = h.hitText.alpha || 1;
      ctx.fillStyle = '#ff2b2b';
      ctx.font = 'bold 18px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(h.hitText.text, h.x + h.w/2, h.y + h.hitText.y);
      ctx.restore();
      const elapsed = (performance.now() - h.hitSince)/1000;
      h.hitText.y = -6 - elapsed*36;
      h.hitText.alpha = Math.max(0, 1 - elapsed*1.4);
      if(h.hitText.alpha <= 0) h.hitText = null;
    }
    if(h.star){
      const s = h.star;
      const e = (performance.now() - s.t) / 700;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - e);
      ctx.translate(s.x, s.y - e*40);
      ctx.beginPath();
      ctx.fillStyle = 'gold';
      ctx.moveTo(0,-8);
      for(let i=0;i<5;i++){ ctx.rotate(Math.PI/5); ctx.lineTo(0,-4); ctx.rotate(Math.PI/5); ctx.lineTo(0,-8); }
      ctx.fill();
      ctx.restore();
      if(e >= 1) h.star = null;
    }
  });
  requestAnimationFrame(draw);
}
function roundRect(ctx,x,y,w,h,r,fillStyle,fill){ if(typeof r === 'undefined') r = 6; ctx.beginPath(); ctx.moveTo(x+r, y); ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r); ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r); ctx.closePath(); if(fillStyle) ctx.fillStyle = fillStyle; if(fill) ctx.fill(); else ctx.stroke(); }

canvas.addEventListener('click', (e)=>{ handlePointer(e.clientX, e.clientY); });
canvas.addEventListener('touchstart', (ev)=>{ ev.preventDefault(); const t = ev.touches[0]; handlePointer(t.clientX, t.clientY); }, {passive:false});
function handlePointer(cx, cy){ if(!running || paused) return; const rect = canvas.getBoundingClientRect(); const x = (cx - rect.left) * (canvas.width / rect.width); const y = (cy - rect.top) * (canvas.height / rect.height); for(let i=0;i<holes.length;i++){ const h = holes[i]; if(x >= h.x && x <= h.x + h.w && y >= h.y + h.h*0.15 && y <= h.y + h.h){ if(h.up){ doHit(h); } else { doMiss(); } break; } } }
function doHit(h){ if(comboTimer) clearTimeout(comboTimer); comboTimer = setTimeout(()=>{ combo = 1; }, 1200); combo++; const points = Math.round(1 * combo * 1); score += points; scoreEl.textContent = score; h.up = false; h.hitText = {text:'(III)', y:-6, alpha:1}; h.hitSince = performance.now(); h.star = {x: h.x + h.w/2, y: h.y + h.h*0.3, t: performance.now()}; try{ playHit(); }catch(e){} }
function doMiss(){ combo = 1; }
let audioCtx = null; function ensureAudio(){ if(audioCtx) return; audioCtx = new (window.AudioContext||window.webkitAudioContext)(); }
function playHit(){ ensureAudio(); const o = audioCtx.createOscillator(); const g = audioCtx.createGain(); o.type = 'square'; o.frequency.value = 240; g.gain.setValueAtTime(0.0001, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime+0.01); g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime+0.2); o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+0.2); }

function startGame(mode){ applyMode(mode); score = 0; scoreEl.textContent = score; timeLeft = gameDuration; timeEl.textContent = timeLeft; running = true; paused = false; menu.classList.add('hidden'); gameArea.classList.remove('hidden'); pauseBtn.disabled = false; replayBtn.disabled = true; clearPops(); startPopping(mode); const startTs = performance.now(); if(timerInterval) clearInterval(timerInterval); timerInterval = setInterval(()=>{ if(paused) return; const elapsed = Math.floor((performance.now() - startTs)/1000); const left = Math.max(0, gameDuration - elapsed); timeLeft = left; timeEl.textContent = left; if(left <= 0){ endGame(mode); } }, 250); requestAnimationFrame(draw); try{ ensureAudio(); }catch(e){} }
function endGame(mode){ running = false; paused = false; clearPops(); if(timerInterval){ clearInterval(timerInterval); timerInterval = null; } holes.forEach(h=>h.up=false); overlayTitle.textContent = "Game Over"; overlayMode.textContent = "MODE: " + (mode==='hard' ? 'HARD' : 'EASY'); overlayScore.textContent = "SCORE: " + score; overlayTime.textContent = "TIME: " + gameDuration + "s"; overlay.classList.remove('hidden'); overlay.setAttribute('aria-hidden','false'); pauseBtn.disabled = true; replayBtn.disabled = false; }
startBtn.addEventListener('click', ()=>{ const mode = modeSelect.value; startGame(mode); });
pauseBtn.addEventListener('click', ()=>{ if(!running) return; paused = !paused; pauseBtn.textContent = paused ? 'Resume' : 'Pause'; if(paused) clearPops(); else startPopping(modeSelect.value); });
replayBtn.addEventListener('click', ()=>{ if(!running){ startGame(modeSelect.value); } });
overlayReplay.addEventListener('click', ()=>{ overlay.classList.add('hidden'); startGame(modeSelect.value); });
overlayMenu.addEventListener('click', ()=>{ overlay.classList.add('hidden'); menu.classList.remove('hidden'); gameArea.classList.add('hidden'); });
document.addEventListener('click', function unlock(){ try{ ensureAudio(); }catch(e){} document.removeEventListener('click', unlock); }, {once:true});
holes.forEach(h=> roundRect(ctx, h.x, h.y, h.w, h.h, 12, '#0b0b0b', true));
requestAnimationFrame(draw);
