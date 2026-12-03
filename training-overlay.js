/* Presentation only: the existing Brain.js training stays in dancer-6.js. */
(() => {
  let worker, panel, canvas, lastFocus, closingTimer;
  function close() {
    clearTimeout(closingTimer);
    if (worker) worker.terminate();
    worker = null;
    if (panel) panel.remove();
    panel = null;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }
  window.TrainingOverlay = {
    async open({ name, samples, iterations, target }) {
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
      canvas = panel.querySelector('canvas');
      try {
        if (typeof canvas.transferControlToOffscreen === 'function') {
          worker = new Worker('training-viz-worker.js');
          const offscreen = canvas.transferControlToOffscreen();
          worker.postMessage({ type: 'init', canvas: offscreen, iterations, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }, [offscreen]);
        }
      } catch (error) {
        console.warn('Training animation unavailable', error);
        if (worker) worker.terminate();
        worker = null;
      }
      if (!worker) {
        const note = document.createElement('p');
        note.className = 'training-fallback';
        note.textContent = 'Training in progress. Live animation is unavailable in this browser.';
        canvas.replaceWith(note);
      }
      // Allow the overlay to paint before the unchanged synchronous trainer starts.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 40))));
    },
    update(stats) { if (worker) worker.postMessage({ type: 'stats', ...stats }); },
    finish(stats) {
      this.update(stats);
      if (!panel) return;
      panel.querySelector('.training-state').textContent = 'Model trained · ready to dance';
      panel.querySelector('.training-badge').textContent = 'COMPLETE';
      if (worker) worker.postMessage({ type: 'done' });
      closingTimer = setTimeout(close, 1600);
    },
    close
  };
})();
