(() => {
  let chart, panel, lastFocus, closingTimer;
  function close() {
    clearTimeout(closingTimer);
    chart?.close();
    chart = null;
    if (panel) panel.remove();
    panel = null;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }
  window.TrainingOverlay = {
    open({ name, samples, iterations, target }) {
      close();
      lastFocus = document.activeElement;
      panel = document.createElement('div');
      panel.className = 'training-overlay';
      panel.innerHTML = `<section class="training-card" role="dialog" aria-modal="true" aria-labelledby="training-title" tabindex="-1">
        <header class="training-heading"><div><span class="training-eyebrow">DANCING5 / NEURAL STUDIO</span><h2 id="training-title">Learning to move<span class="training-pulse">.</span></h2></div><span class="training-badge">LIVE TRAINING</span></header>
        <div class="training-model"></div>
        <canvas class="training-chart" width="1200" height="520" role="img" aria-label="Animated neural network and live training error curve"></canvas>
        <footer class="training-footer"><span class="training-state" role="status" aria-live="polite">Finding the rhythm</span><span class="training-target"></span></footer>
      </section>`;
      panel.querySelector('.training-model').textContent = `${name || 'Dancer model'} · ${samples.toLocaleString()} training frames`;
      panel.querySelector('.training-target').textContent = `TARGET ERROR ${target}`;
      document.body.append(panel);
      panel.querySelector('.training-card').focus();
      // Keep keyboard focus in the modal without introducing training controls.
      panel.addEventListener('keydown', event => { if (event.key === 'Tab') event.preventDefault(); });
      chart = createTrainingChart(panel.querySelector('canvas'), iterations);
    },
    update(stats) { chart?.update(stats); },
    finish(stats) {
      this.update(stats);
      if (!panel) return;
      panel.querySelector('.training-state').textContent = 'Model trained · ready to dance';
      panel.querySelector('.training-badge').textContent = 'COMPLETE';
      chart?.finish();
      closingTimer = setTimeout(close, 1600);
    },
    close
  };
})();
