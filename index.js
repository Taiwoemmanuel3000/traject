(function(){
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const GROUND_Y = H - 50;

  // ---- Level definitions ----
  // x,y in canvas px; target has width/height (hit box); obstacles are rects
  const levels = [
    { gravity: 9.8, wind: 0,    shots: 5, cannonX: 70,
      target: {x: 760, w: 46, h: 46}, obstacles: [] },
    { gravity: 9.8, wind: 0,    shots: 5, cannonX: 70,
      target: {x: 840, w: 40, h: 40}, obstacles: [ {x:430, w:26, h:170} ] },
    { gravity: 11.5, wind: 1.2, shots: 5, cannonX: 70,
      target: {x: 700, w: 38, h: 38}, obstacles: [ {x:380, w:24, h:130}, {x:560, w:24, h:230} ] },
    { gravity: 9.8, wind: -2.4, shots: 5, cannonX: 70,
      target: {x: 880, w: 36, h: 36}, obstacles: [ {x:300, w:24, h:200}, {x:520, w:24, h:90} ] },
    { gravity: 14.0, wind: 0,   shots: 4, cannonX: 70,
      target: {x: 650, w: 34, h: 34}, obstacles: [ {x:340, w:24, h:250}, {x:480, w:24, h:60} ] },
    { gravity: 9.8, wind: 3.0,  shots: 4, cannonX: 70,
      target: {x: 900, w: 32, h: 60}, obstacles: [ {x:300, w:22, h:160}, {x:460, w:22, h:280}, {x:680, w:22, h:140} ] },
  ];

  const SCALE = 8; // px per meter (approx, just for physics feel)

  let state = {};

  function newLevelState(idx){
    const lv = levels[idx];
    return {
      levelIdx: idx,
      lv,
      shotsLeft: lv.shots,
      attempts: 1,
      trail: [],          // recorded points of current/last shot
      flying: false,
      proj: null,
      hit: false,
    };
  }

  let progress = { score: 0, totalShots: 0 };

  function groundYForObstacle(o){ return GROUND_Y; }

  function loadLevel(idx, isRetryAttempt){
    state = newLevelState(idx);
    if (isRetryAttempt) state.attempts++;
    updateHud();
    hideOverlays();
    document.getElementById('sessionId').textContent =
      `PAGE ${String(idx+1).padStart(2,'0')} / ${String(levels.length).padStart(2,'0')}  ·  TRIAL ${String(state.attempts).padStart(2,'0')}`;
    draw();
  }

  function hideOverlays(){
    document.getElementById('winOverlay').classList.remove('show');
    document.getElementById('failOverlay').classList.remove('show');
    document.getElementById('doneOverlay').classList.remove('show');
    document.getElementById('fireBtn').disabled = false;
  }

  function updateHud(){
    document.getElementById('shotsStat').textContent = state.shotsLeft;
    document.getElementById('windStat').textContent = state.lv.wind.toFixed(1) + ' m/s';
    document.getElementById('gravStat').textContent = state.lv.gravity.toFixed(1) + ' m/s²';
    document.getElementById('scoreStat').textContent = progress.score;
    const dx = (state.lv.target.x - state.lv.cannonX) / SCALE;
    document.getElementById('distStat').textContent = dx.toFixed(0) + ' m';
  }

  function showToast(msg){
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(()=>t.classList.remove('show'), 1600);
  }

  // ---- Drawing ----
  function drawBackground(){
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle = '#f8efe0';
    ctx.fillRect(0,0,W,H);
    // grid (pencil-on-graph-paper feel)
    ctx.strokeStyle = 'rgba(43,58,74,0.07)';
    ctx.lineWidth = 1;
    for(let x=0;x<W;x+=40){
      ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke();
    }
    for(let y=0;y<H;y+=40){
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke();
    }
    // ground
    ctx.fillStyle = 'rgba(60,110,87,0.10)';
    ctx.fillRect(0, GROUND_Y, W, H-GROUND_Y);
    ctx.strokeStyle = 'rgba(43,58,74,0.55)';
    ctx.beginPath(); ctx.moveTo(0,GROUND_Y); ctx.lineTo(W,GROUND_Y); ctx.stroke();
  }

  function drawCannon(){
    const angle = parseFloat(document.getElementById('angle').value);
    const cx = state.lv.cannonX, cy = GROUND_Y;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#274a3a';
    ctx.beginPath(); ctx.arc(0,0,14,0,Math.PI*2); ctx.fill();
    ctx.rotate(-angle*Math.PI/180);
    ctx.fillStyle = '#c1502e';
    ctx.fillRect(0,-4,38,8);
    ctx.restore();
  }

  function drawObstacles(){
    ctx.fillStyle = 'rgba(92,110,124,0.22)';
    ctx.strokeStyle = 'rgba(43,58,74,0.65)';
    ctx.lineWidth = 1.5;
    state.lv.obstacles.forEach(o=>{
      const y = GROUND_Y - o.h;
      ctx.fillRect(o.x, y, o.w, o.h);
      ctx.strokeRect(o.x, y, o.w, o.h);
    });
  }

  function drawTarget(){
    const t = state.lv.target;
    const y = GROUND_Y - t.h;
    ctx.save();
    ctx.strokeStyle = state.hit ? 'rgba(60,110,87,0.9)' : 'rgba(184,134,59,0.9)';
    ctx.fillStyle = state.hit ? 'rgba(60,110,87,0.20)' : 'rgba(184,134,59,0.16)';
    ctx.lineWidth = 2;
    ctx.fillRect(t.x, y, t.w, t.h);
    ctx.strokeRect(t.x, y, t.w, t.h);
    // crosshair
    ctx.beginPath();
    ctx.moveTo(t.x+t.w/2-8, y+t.h/2); ctx.lineTo(t.x+t.w/2+8, y+t.h/2);
    ctx.moveTo(t.x+t.w/2, y+t.h/2-8); ctx.lineTo(t.x+t.w/2, y+t.h/2+8);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail(){
    if (state.trail.length < 2) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(43,58,74,0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    state.trail.forEach((p,i)=>{
      if (i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawProjectile(){
    if (!state.proj) return;
    ctx.save();
    ctx.fillStyle = '#c1502e';
    ctx.beginPath();
    ctx.arc(state.proj.x, state.proj.y, 5, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
  }

  function draw(){
    drawBackground();
    drawObstacles();
    drawTarget();
    drawTrail();
    drawCannon();
    drawProjectile();
  }

  // ---- Physics ----
  let animHandle = null;

  function fire(){
    if (state.flying || state.shotsLeft <= 0) return;
    const angleDeg = parseFloat(document.getElementById('angle').value);
    const v0 = parseFloat(document.getElementById('velocity').value); // m/s
    const angle = angleDeg * Math.PI/180;
    const g = state.lv.gravity;
    const wind = state.lv.wind; // m/s^2-ish lateral accel, simplistic

    state.shotsLeft--;
    progress.totalShots++;
    updateHud();

    let t = 0;
    const dt = 0.02;
    state.trail = [];
    state.flying = true;
    state.proj = { x: state.lv.cannonX, y: GROUND_Y };
    document.getElementById('fireBtn').disabled = true;

    function step(){
      t += dt;
      const x_m = v0*Math.cos(angle)*t + 0.5*wind*t*t;
      const y_m = v0*Math.sin(angle)*t - 0.5*g*t*t;
      const px = state.lv.cannonX + x_m*SCALE;
      const py = GROUND_Y - y_m*SCALE;

      state.proj = {x:px, y:py};
      state.trail.push({x:px,y:py});
      if (state.trail.length > 400) state.trail.shift();

      // collision with obstacles
      let collided = false;
      for (const o of state.lv.obstacles){
        const oy = GROUND_Y - o.h;
        if (px >= o.x && px <= o.x+o.w && py >= oy && py <= GROUND_Y){
          collided = true; break;
        }
      }

      // target hit check
      const tgt = state.lv.target;
      const ty = GROUND_Y - tgt.h;
      const hitTarget = px >= tgt.x && px <= tgt.x+tgt.w && py >= ty && py <= GROUND_Y;

      // ground / bounds check
      const grounded = py >= GROUND_Y || px > W || px < 0;

      draw();

      if (hitTarget && !collided){
        state.flying = false;
        state.hit = true;
        draw();
        onWin();
        return;
      }
      if (collided){
        state.flying = false;
        draw();
        showToast('Struck an obstacle — adjust your aim');
        afterShotCheck();
        return;
      }
      if (grounded){
        state.flying = false;
        draw();
        showToast('Shot missed — logged in the notebook');
        afterShotCheck();
        return;
      }
      animHandle = requestAnimationFrame(step);
    }
    animHandle = requestAnimationFrame(step);
  }

  function afterShotCheck(){
    document.getElementById('fireBtn').disabled = false;
    updateHud();
    if (state.shotsLeft <= 0 && !state.hit){
      onFail();
    }
  }

  function onWin(){
    progress.score += Math.max(10, state.shotsLeft*20 + 20);
    updateHud();
    const ov = document.getElementById('winOverlay');
    document.getElementById('winMsg').textContent =
      `Solution accepted with ${state.shotsLeft} charge(s) to spare.`;
    ov.classList.add('show');
    document.getElementById('fireBtn').disabled = true;
  }

  function onFail(){
    const ov = document.getElementById('failOverlay');
    ov.classList.add('show');
    document.getElementById('fireBtn').disabled = true;
  }

  function nextLevel(){
    const next = state.levelIdx + 1;
    if (next >= levels.length){
      document.getElementById('totalShots').textContent = progress.totalShots;
      document.getElementById('doneOverlay').classList.add('show');
      return;
    }
    loadLevel(next, false);
  }

  // ---- UI bindings ----
  document.getElementById('angle').addEventListener('input', e=>{
    document.getElementById('angleVal').textContent = e.target.value + '°';
    if (!state.flying){ state.trail = []; state.hit = false; draw(); }
  });
  document.getElementById('velocity').addEventListener('input', e=>{
    document.getElementById('velVal').textContent = e.target.value + ' m/s';
  });
  document.getElementById('fireBtn').addEventListener('click', fire);
  document.getElementById('nextBtn').addEventListener('click', nextLevel);
  document.getElementById('retryBtn').addEventListener('click', ()=> loadLevel(state.levelIdx, true));
  document.getElementById('resetLevelBtn').addEventListener('click', ()=> loadLevel(state.levelIdx, true));
  document.getElementById('restartAllBtn').addEventListener('click', ()=>{
    progress = { score:0, totalShots:0 };
    loadLevel(0, false);
  });

  loadLevel(0, false);
})();