// hud.js — HUD DOM: objektif + resource, bar bahan bakar/lambung, radar
// minimap (canvas 2D top-down), log penemuan, toast, dan overlay layar.
export class HUD {
  constructor() {
    this.el = {};
    for (const id of ['objective', 'rempah', 'kristal', 'fuel-fill', 'hull-fill', 'fuel-num', 'hull-num',
      'speed', 'log', 'toast', 'title-screen', 'pause-screen', 'over-screen', 'complete-screen',
      'complete-stats', 'over-stats', 'radar', 'save-note']) {
      this.el[id] = document.getElementById(id);
    }
    this.radarCtx = this.el.radar.getContext('2d');
    this.logEntries = [];
    this.toastTimer = null;
  }

  show(id) { this.el[id].classList.remove('hidden'); }
  hide(id) { this.el[id].classList.add('hidden'); }

  showTitle(hasSave, best) {
    this.show('title-screen');
    this.hide('pause-screen'); this.hide('over-screen'); this.hide('complete-screen');
    document.getElementById('continue-btn').style.display = hasSave ? '' : 'none';
    this.el['save-note'].textContent = best
      ? `Rekor terbaik: ${best.score} poin — ${best.time}`
      : 'Belum ada rekor. Terbanglah, Kapten.';
  }
  showPause() { this.show('pause-screen'); }
  hidePause() { this.hide('pause-screen'); }
  showOver(stats) {
    this.el['over-stats'].textContent = stats;
    this.show('over-screen');
  }
  showComplete(stats) {
    this.el['complete-stats'].textContent = stats;
    this.show('complete-screen');
  }
  hideOverlays() {
    for (const id of ['title-screen', 'pause-screen', 'over-screen', 'complete-screen']) this.hide(id);
  }

  toast(text, ms = 2600) {
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), ms);
  }

  addLog(text) {
    this.logEntries.push(text);
    if (this.logEntries.length > 30) this.logEntries.shift();
    this.el.log.innerHTML = this.logEntries.slice(-5).map((t) => `<div>${t}</div>`).join('');
  }

  update(state) {
    this.el['rempah'].textContent = `${state.rempah}/8`;
    this.el['kristal'].textContent = `${state.kristal}/4`;
    this.el['fuel-fill'].style.width = `${Math.max(0, state.fuel)}%`;
    this.el['hull-fill'].style.width = `${Math.max(0, state.hull)}%`;
    this.el['fuel-num'].textContent = `${Math.round(state.fuel)}%`;
    this.el['hull-num'].textContent = `${Math.round(state.hull)}%`;
    this.el.speed.textContent = `${Math.round(state.speed)} u/dtk`;
    this.el['fuel-fill'].classList.toggle('low', state.fuel < 25);
    this.el['hull-fill'].classList.toggle('low', state.hull < 30);
    this.el.objective.textContent = state.objective;
    this.drawRadar(state);
  }

  drawRadar(state) {
    const ctx = this.radarCtx;
    const S = 180, C = S / 2, scale = C / 470;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(8, 18, 32, 0.85)';
    ctx.beginPath(); ctx.arc(C, C, C - 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
    ctx.stroke();
    const dot = (x, z, color, r) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(C + x * scale, C + z * scale, r, 0, Math.PI * 2); ctx.fill();
    };
    dot(0, 0, '#ffd166', 4);
    for (const p of state.planets) dot(p.x, p.z, '#' + p.color.toString(16).padStart(6, '0'), Math.max(2.5, p.radius * 0.16));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(C + state.station.x * scale - 3, C + state.station.z * scale - 3, 6, 6);
    for (const pk of state.pickups) {
      if (pk.collected) continue;
      dot(pk.x, pk.z, pk.type === 'rempah' ? '#ffd166' : '#4cc9f0', 1.6);
    }
    for (const a of state.asteroidsNear) dot(a.x, a.z, '#8d99ae', 1.2);
    // kapal: segitiga putih searah yaw
    ctx.save();
    ctx.translate(C + state.ship.x * scale, C + state.ship.z * scale);
    ctx.rotate(Math.atan2(-state.ship.fx, -state.ship.fz));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
