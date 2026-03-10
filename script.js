// ================================================================
//  BANKER-OS — DEADLOCK AVOIDANCE ENGINE
//  script.js
// ================================================================

// ── Global State ────────────────────────────────────────────────
let n = 0, m = 0;
let total = [], allocation = [], maximum = [], need = [], available = [];
let systemInitialized = false;
let needComputed = false;

// ── BOOT SEQUENCE ────────────────────────────────────────────────
const bootMessages = [
  'Initializing kernel modules...',
  'Loading resource manager...',
  'Starting deadlock detection engine...',
  'Mounting process table...',
  'Allocating virtual memory segments...',
  'Banker\'s Algorithm core loaded.',
  'Safety checker online.',
  'System ready.'
];

window.addEventListener('DOMContentLoaded', () => {
  runBootSequence();
  startClock();
  initCanvas();
});

function runBootSequence() {
  const fill   = document.getElementById('bootFill');
  const logEl  = document.getElementById('bootLog');
  let i = 0;
  const step = () => {
    if (i >= bootMessages.length) {
      setTimeout(() => {
        document.getElementById('bootScreen').classList.add('fade-out');
        setTimeout(() => {
          document.getElementById('bootScreen').style.display = 'none';
          document.getElementById('app').classList.remove('hidden');
        }, 700);
      }, 300);
      return;
    }
    const pct = Math.round(((i + 1) / bootMessages.length) * 100);
    fill.style.width = pct + '%';
    logEl.textContent += '> ' + bootMessages[i] + '\n';
    logEl.scrollTop = logEl.scrollHeight;
    i++;
    setTimeout(step, 260);
  };
  setTimeout(step, 400);
}

// ── CLOCK ────────────────────────────────────────────────────────
function startClock() {
  const el = document.getElementById('tbTime');
  const tick = () => {
    const now = new Date();
    el.textContent = now.toTimeString().slice(0,8);
  };
  tick();
  setInterval(tick, 1000);
}

// ── CANVAS CIRCUIT ANIMATION ─────────────────────────────────────
function initCanvas() {
  const canvas = document.getElementById('bgCanvas');
  const ctx    = canvas.getContext('2d');
  let W, H, particles = [];

  const resize = () => {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  };
  window.addEventListener('resize', resize);
  resize();

  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x  = Math.random() * W;
      this.y  = Math.random() * H;
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = (Math.random() - 0.5) * 0.4;
      this.r  = Math.random() * 1.5 + 0.3;
      this.life = 1;
      this.decay = Math.random() * 0.002 + 0.001;
      this.color = Math.random() > 0.5 ? '#00ffe5' : '#ff6b2b';
    }
    update() {
      this.x += this.vx; this.y += this.vy;
      this.life -= this.decay;
      if (this.life <= 0 || this.x<0||this.x>W||this.y<0||this.y>H) this.reset();
    }
    draw() {
      ctx.save();
      ctx.globalAlpha = this.life * 0.6;
      ctx.fillStyle   = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur  = 6;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  for (let i = 0; i < 100; i++) particles.push(new Particle());

  // Draw connections between close particles
  const drawLines = () => {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i+1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const d  = Math.sqrt(dx*dx + dy*dy);
        if (d < 120) {
          ctx.save();
          ctx.globalAlpha = (1 - d/120) * 0.12;
          ctx.strokeStyle = '#00ffe5';
          ctx.lineWidth   = 0.5;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  };

  const loop = () => {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => { p.update(); p.draw(); });
    drawLines();
    requestAnimationFrame(loop);
  };
  loop();
}

// ── UTILITY ──────────────────────────────────────────────────────
const R_LABELS = ['A','B','C','D','E','F'];

function adjustVal(id, delta) {
  const el = document.getElementById(id);
  const min = parseInt(el.min), max = parseInt(el.max);
  let v = parseInt(el.value) + delta;
  v = Math.max(min, Math.min(max, v));
  el.value = v;
}

function setStatus(text, cls) {
  const pill = document.getElementById('systemStatus');
  const dot  = pill.querySelector('.status-dot');
  pill.querySelector('.status-text').textContent = text;
  dot.className = 'status-dot ' + (cls || '');
}

function showErr(container, msg) {
  clearErrors();
  const d = document.createElement('div');
  d.className = 'err-msg'; d.id = 'activeErr';
  d.textContent = '⚠ ' + msg;
  document.getElementById(container).appendChild(d);
}
function clearErrors() {
  document.querySelectorAll('.err-msg').forEach(e => e.remove());
}

// ── INIT SYSTEM ──────────────────────────────────────────────────
function initSystem() {
  clearErrors();
  n = parseInt(document.getElementById('numP').value);
  m = parseInt(document.getElementById('numR').value);

  if (!n || n < 1 || n > 8)  return showErr('initBtn', 'Processes: 1–8 required.');
  if (!m || m < 1 || m > 6)  return showErr('initBtn', 'Resource types: 1–6 required.');

  // Total instances inputs
  const ti = document.getElementById('totalInputs');
  ti.innerHTML = '';
  for (let j = 0; j < m; j++) {
    const chip = document.createElement('div');
    chip.className = 'total-chip';
    chip.innerHTML = `
      <label>R<sub>${R_LABELS[j]}</sub></label>
      <input type="number" id="tot_${j}" min="1" max="99" value="${Math.floor(Math.random()*8)+4}"/>
    `;
    ti.appendChild(chip);
  }
  document.getElementById('totalBlock').style.display = 'block';

  // Build matrices
  buildMatrices();
  buildHexNodes();

  // Show UI sections
  document.getElementById('matrixArea').style.display = 'flex';
  document.getElementById('matrixArea').style.flexDirection = 'column';
  document.getElementById('matrixArea').style.gap = '1.25rem';
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('actionRow').style.display = 'flex';
  document.getElementById('resetBtn').style.display = 'block';
  document.getElementById('actionSep').style.display = 'block';

  // Hide need card until computed
  document.getElementById('needCard').classList.add('hidden-card');
  document.getElementById('safeBtn').style.display = 'none';

  // Hide result panel
  document.getElementById('rpIdle').style.display = 'flex';
  document.getElementById('resultArea').style.display = 'none';

  needComputed = false;
  systemInitialized = true;
  setStatus('INITIALIZED', 'active');

  // Pre-fill demo if 4 processes, 3 resources
  if (n === 4 && m === 3) prefillClassicDemo();
}

function buildMatrices() {
  document.getElementById('allocMatrix').innerHTML = renderInputTable('al');
  document.getElementById('maxMatrix').innerHTML   = renderInputTable('mx');
}

function renderInputTable(prefix) {
  let html = '<table><thead><tr><th>PROC</th>';
  for (let j = 0; j < m; j++) html += `<th>R${R_LABELS[j]}</th>`;
  html += '</tr></thead><tbody>';
  for (let i = 0; i < n; i++) {
    html += `<tr><td class="proc-lbl">P${i}</td>`;
    for (let j = 0; j < m; j++)
      html += `<td><input type="number" id="${prefix}_${i}_${j}" min="0" max="99" value="0"/></td>`;
    html += '</tr>';
  }
  html += '</tbody></table>';
  return html;
}

function buildHexNodes() {
  const grid = document.getElementById('hexGrid');
  grid.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const node = document.createElement('div');
    node.className = 'hex-node';
    node.id = `hnode_${i}`;
    node.innerHTML = `<span class="hn-label">P${i}</span><span class="hn-idx">#${i}</span>`;
    grid.appendChild(node);
  }
}

// Classic demo: n=4, m=3 (Silberschatz textbook example)
function prefillClassicDemo() {
  const allocData = [[0,1,0],[2,0,0],[3,0,2],[2,1,1]];
  const maxData   = [[7,5,3],[3,2,2],[9,0,2],[2,2,2]];
  const totals    = [10, 5, 7];
  totals.forEach((v,j) => {
    const el = document.getElementById(`tot_${j}`);
    if (el) el.value = v;
  });
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = document.getElementById(`al_${i}_${j}`);
      const mx= document.getElementById(`mx_${i}_${j}`);
      if (a)  a.value  = allocData[i]?.[j] ?? 0;
      if (mx) mx.value = maxData[i]?.[j]   ?? 0;
    }
}

// ── COMPUTE NEED MATRIX ──────────────────────────────────────────
function computeNeedMatrix() {
  clearErrors();

  // Read total
  total = [];
  for (let j = 0; j < m; j++) {
    const v = parseInt(document.getElementById(`tot_${j}`).value);
    if (isNaN(v) || v < 1) return showErr('matrixArea', `Total for R${R_LABELS[j]} must be ≥ 1.`);
    total.push(v);
  }

  // Read allocation
  allocation = [];
  for (let i = 0; i < n; i++) {
    allocation[i] = [];
    for (let j = 0; j < m; j++) {
      const v = parseInt(document.getElementById(`al_${i}_${j}`).value);
      if (isNaN(v) || v < 0) return showErr('matrixArea', `Allocation[P${i}][R${R_LABELS[j]}] must be ≥ 0.`);
      allocation[i][j] = v;
    }
  }

  // Read maximum
  maximum = [];
  for (let i = 0; i < n; i++) {
    maximum[i] = [];
    for (let j = 0; j < m; j++) {
      const v = parseInt(document.getElementById(`mx_${i}_${j}`).value);
      if (isNaN(v) || v < 0) return showErr('matrixArea', `Maximum[P${i}][R${R_LABELS[j]}] must be ≥ 0.`);
      maximum[i][j] = v;
    }
  }

  // Validate alloc ≤ max
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++)
      if (allocation[i][j] > maximum[i][j])
        return showErr('matrixArea', `Alloc[P${i}][R${R_LABELS[j]}]=${allocation[i][j]} exceeds Max=${maximum[i][j]}.`);

  // Validate sum alloc ≤ total
  for (let j = 0; j < m; j++) {
    const s = allocation.reduce((a,r) => a + r[j], 0);
    if (s > total[j])
      return showErr('matrixArea', `Sum of Alloc column R${R_LABELS[j]} (${s}) > Total (${total[j]}).`);
  }

  // Compute Need
  need = [];
  for (let i = 0; i < n; i++) {
    need[i] = [];
    for (let j = 0; j < m; j++) need[i][j] = maximum[i][j] - allocation[i][j];
  }

  // Compute Available
  available = [];
  for (let j = 0; j < m; j++) {
    const s = allocation.reduce((a,r) => a + r[j], 0);
    available[j] = total[j] - s;
  }

  // Render Need table
  let html = '<table><thead><tr><th>PROC</th>';
  for (let j = 0; j < m; j++) html += `<th>R${R_LABELS[j]}</th>`;
  html += '</tr></thead><tbody>';
  for (let i = 0; i < n; i++) {
    html += `<tr><td class="proc-lbl">P${i}</td>`;
    for (let j = 0; j < m; j++)
      html += `<td><span class="read-val val-need">${need[i][j]}</span></td>`;
    html += '</tr>';
  }
  html += '</tbody></table>';
  document.getElementById('needMatrix').innerHTML = html;
  document.getElementById('needCard').classList.remove('hidden-card');

  // Render Available
  let avHtml = '';
  for (let j = 0; j < m; j++) {
    avHtml += `<div class="avail-chip">
      <span class="ac-label">R${R_LABELS[j]}</span>
      <span class="ac-val">${available[j]}</span>
    </div>`;
  }
  document.getElementById('availDisplay').innerHTML = avHtml;
  document.getElementById('availHeaderWrap').style.display = 'block';

  // Show Find Safe Sequence button
  document.getElementById('safeBtn').style.display = 'inline-flex';

  needComputed = true;
  setStatus('NEED COMPUTED', 'active');
}

// ── SAFETY ALGORITHM ─────────────────────────────────────────────
function safetyCheck(avail, alloc, nd, np, nm) {
  const work   = avail.slice();
  const finish = Array(np).fill(false);
  const seq    = [];
  const steps  = [];

  steps.push({ type:'info', badge:'INIT', msg:`Work ← Available = [${work.join(', ')}]` });

  let count = 0, iteration = 0;
  while (count < np && iteration < np * np) {
    iteration++;
    let found = false;
    for (let i = 0; i < np; i++) {
      if (finish[i]) continue;
      let ok = true;
      for (let j = 0; j < nm; j++) if (nd[i][j] > work[j]) { ok = false; break; }

      if (ok) {
        const before = work.slice();
        for (let j = 0; j < nm; j++) work[j] += alloc[i][j];
        finish[i] = true; seq.push(i); found = true; count++;
        steps.push({
          type:'ok', badge:`P${i} ✓`,
          msg:`Need[P${i}]=[${nd[i].join(',')}] ≤ Work[${before.join(',')}] → <strong>P${i} executes</strong> → Work=[${work.join(', ')}]`
        });
        break;
      } else {
        steps.push({
          type:'skip', badge:`P${i} ✗`,
          msg:`Need[P${i}]=[${nd[i].join(',')}] > Work[${work.join(',')}] — waiting`
        });
      }
    }
    if (!found) break;
  }

  const safe = finish.every(Boolean);
  if (safe) steps.push({ type:'info', badge:'DONE', msg:'All processes completed — <strong>SAFE STATE</strong> ✓' });
  else {
    const stuck = finish.map((f,i) => !f ? `P${i}` : null).filter(Boolean);
    steps.push({ type:'info', badge:'FAIL', msg:`Deadlock! Stuck processes: <strong>${stuck.join(', ')}</strong>` });
  }

  return { safe, sequence: seq, steps };
}

// ── FIND SAFE SEQUENCE ───────────────────────────────────────────
function findSafeSequence() {
  if (!needComputed) return;
  clearErrors();

  const { safe, sequence, steps } = safetyCheck(available.slice(), allocation, need, n, m);

  // Show result panel
  document.getElementById('rpIdle').style.display = 'none';
  document.getElementById('resultArea').style.display = 'flex';

  // Verdict
  const vb = document.getElementById('verdictBox');
  const vs = document.getElementById('verdictState');
  if (safe) {
    vb.className = 'verdict-box verdict-safe';
    vs.textContent = '✅ SAFE STATE';
    setStatus('SAFE STATE', 'safe');
  } else {
    vb.className = 'verdict-box verdict-unsafe';
    vs.textContent = '❌ UNSAFE STATE';
    setStatus('UNSAFE STATE', 'unsafe');
  }

  // Safe sequence chain
  const seqSec = document.getElementById('seqSection');
  if (safe && sequence.length > 0) {
    seqSec.style.display = 'block';
    const cn = document.getElementById('chainNodes');
    cn.innerHTML = '';
    sequence.forEach((p, i) => {
      const chip = document.createElement('span');
      chip.className = 'chain-node';
      chip.style.animationDelay = `${i * 0.12}s`;
      chip.textContent = `P${p}`;
      cn.appendChild(chip);
      if (i < sequence.length - 1) {
        const arr = document.createElement('span');
        arr.className = 'chain-arrow'; arr.textContent = '→';
        cn.appendChild(arr);
      }
    });
  } else {
    seqSec.style.display = 'none';
  }

  // Execution log
  const logEl = document.getElementById('logEntries');
  logEl.innerHTML = '';
  steps.forEach((s, idx) => {
    const d = document.createElement('div');
    d.className = `log-entry ${s.type}`;
    d.style.animationDelay = `${idx * 0.06}s`;
    d.innerHTML = `<span class="log-badge">${s.badge}</span><span class="log-msg">${s.msg}</span>`;
    logEl.appendChild(d);
  });

  // Animate hex nodes for safe sequence
  if (safe) {
    for (let i = 0; i < n; i++) {
      const node = document.getElementById(`hnode_${i}`);
      if (node) node.className = 'hex-node';
    }
    sequence.forEach((p, i) => {
      setTimeout(() => {
        const node = document.getElementById(`hnode_${p}`);
        if (node) node.className = 'hex-node done';
      }, 300 + i * 250);
    });
  }

  // Build request sim
  buildRequestSim();
}

// ── REQUEST SIMULATOR ────────────────────────────────────────────
function buildRequestSim() {
  const sel = document.getElementById('reqProc');
  sel.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const opt = document.createElement('option');
    opt.value = i; opt.textContent = `P${i}`;
    sel.appendChild(opt);
  }

  const rrf = document.getElementById('reqResFields');
  rrf.innerHTML = '';
  for (let j = 0; j < m; j++) {
    const chip = document.createElement('div');
    chip.className = 'req-chip';
    chip.innerHTML = `
      <label>R${R_LABELS[j]}</label>
      <input type="number" id="rq_${j}" min="0" max="99" value="0"/>
    `;
    rrf.appendChild(chip);
  }
}

function simulateRequest() {
  const rr = document.getElementById('reqResult');
  const pi = parseInt(document.getElementById('reqProc').value);
  const req = [];

  for (let j = 0; j < m; j++) {
    const v = parseInt(document.getElementById(`rq_${j}`).value);
    if (isNaN(v) || v < 0) {
      rr.style.display = 'block';
      rr.className = 'req-result warn';
      rr.textContent = `⚠ R${R_LABELS[j]} request must be ≥ 0.`;
      return;
    }
    req.push(v);
  }

  rr.style.display = 'block';

  // Check 1: Request ≤ Need
  for (let j = 0; j < m; j++) {
    if (req[j] > need[pi][j]) {
      rr.className = 'req-result unsafe';
      rr.innerHTML = `❌ ERROR: P${pi} requests R${R_LABELS[j]}=${req[j]} but Need=${need[pi][j]}.<br>Process exceeded its maximum claim!`;
      return;
    }
  }

  // Check 2: Request ≤ Available
  for (let j = 0; j < m; j++) {
    if (req[j] > available[j]) {
      rr.className = 'req-result warn';
      rr.innerHTML = `⏳ WAIT: R${R_LABELS[j]} unavailable. Requested ${req[j]}, Available ${available[j]}.`;
      return;
    }
  }

  // Pretend-allocate
  const nAvail = available.slice();
  const nAlloc = allocation.map(r => r.slice());
  const nNeed  = need.map(r => r.slice());
  for (let j = 0; j < m; j++) {
    nAvail[j]     -= req[j];
    nAlloc[pi][j] += req[j];
    nNeed[pi][j]  -= req[j];
  }

  const { safe, sequence } = safetyCheck(nAvail, nAlloc, nNeed, n, m);

  if (safe) {
    rr.className = 'req-result safe';
    rr.innerHTML = `✅ REQUEST GRANTED — System remains safe.<br>New sequence: ${sequence.map(p=>'P'+p).join(' → ')}`;
  } else {
    rr.className = 'req-result unsafe';
    rr.innerHTML = `❌ REQUEST DENIED — Granting would cause UNSAFE STATE.<br>P${pi} must wait.`;
  }
}

// ── HARD RESET ───────────────────────────────────────────────────
function hardReset() {
  n = m = 0;
  total = allocation = maximum = need = available = [];
  systemInitialized = needComputed = false;
  clearErrors();

  document.getElementById('numP').value = 4;
  document.getElementById('numR').value = 3;
  document.getElementById('totalBlock').style.display = 'none';
  document.getElementById('totalInputs').innerHTML = '';

  document.getElementById('matrixArea').style.display = 'none';
  document.getElementById('emptyState').style.display = 'flex';

  document.getElementById('hexGrid').innerHTML = '<div class="hex-idle">Initialize to<br/>view nodes</div>';
  document.getElementById('availHeaderWrap').style.display = 'none';
  document.getElementById('availDisplay').innerHTML = '';

  document.getElementById('rpIdle').style.display = 'flex';
  document.getElementById('resultArea').style.display = 'none';
  document.getElementById('resetBtn').style.display = 'none';

  setStatus('SYSTEM IDLE', '');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
