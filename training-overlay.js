(() => {
  let chart, panel, lastFocus, closingTimer, clockTimer;
  function formatDuration(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    if (!minutes) return rest + 's';
    return minutes + 'm' + (rest ? rest + 's' : '');
  }
  function close() {
    clearTimeout(closingTimer);
    clearInterval(clockTimer);
    chart?.close();
    chart = null;
    if (panel) panel.remove();
    panel = null;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }
  window.TrainingOverlay = {
    open({ name, samples, iterations, target, durationMs, onStop }) {
      close();
      lastFocus = document.activeElement;
      panel = document.createElement('div');
      panel.className = 'training-overlay';
      panel.innerHTML = `<section class="training-card" role="dialog" aria-modal="true" aria-labelledby="training-title" tabindex="-1">
        <header class="training-heading"><div><span class="training-eyebrow">DANCING5 / NEURAL STUDIO</span><h2 id="training-title">Learning to move<span class="training-pulse">.</span></h2></div><div class="training-run-controls">
          <span class="training-badge">LIVE TRAINING</span>
          <span class="training-clock" role="timer" aria-label="Elapsed time / time limit"></span>
          <button type="button" class="training-stop">STOP</button>
        </div></header>
        <div class="training-model"></div>
        <canvas class="training-chart" width="1200" height="520" role="img" aria-label="Animated neural network and live training error curve"></canvas>
        <footer class="training-footer"><span class="training-state" role="status" aria-live="polite">Finding the rhythm</span><span class="training-target"></span></footer>
      </section>`;
      panel.querySelector('.training-model').textContent = `${name || 'Dancer model'} · ${samples.toLocaleString()} training frames`;
      panel.querySelector('.training-target').textContent = `TARGET ERROR ${target}`;
      document.body.append(panel);
      const stop = panel.querySelector('.training-stop');
      const clock = panel.querySelector('.training-clock');
      const start = performance.now();
      const limit = formatDuration(Math.round(durationMs / 1000));
      const tick = () => { clock.textContent = formatDuration(Math.floor((performance.now() - start) / 1000)) + '/' + limit; };
      tick();
      clockTimer = setInterval(tick, 200);
      stop.focus();
      stop.addEventListener('click', () => {
        stop.disabled = true;
        panel.querySelector('.training-state').textContent = 'Finishing current iteration�';
        panel.querySelector('.training-card').focus();
        onStop();
      }, { once: true });
      panel.addEventListener('keydown', event => { if (event.key === 'Tab') event.preventDefault(); });
      chart = createTrainingChart(panel.querySelector('canvas'), iterations);
    },
    update(stats) { chart?.update(stats); },
    finish(stats, stopped) {
      this.update(stats);
      if (!panel) return;
      panel.querySelector('.training-state').textContent = 'Model trained · ready to dance';
      panel.querySelector('.training-badge').textContent = stopped ? 'STOPPED' : 'COMPLETE';
      chart?.finish();
      closingTimer = setTimeout(close, 1600);
    },
    close
  };
})();
