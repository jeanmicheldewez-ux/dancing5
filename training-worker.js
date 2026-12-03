/* global brain, importScripts */
self.window = self;
importScripts('brain.js');

let stopRequested = false;

self.onmessage = async ({ data }) => {
  if (data.type === 'stop') {
    stopRequested = true;
    return;
  }
  try {
    const net = new brain.NeuralNetwork(data.networkOptions);
    if (data.model) net.fromJSON(data.model);
    // Use the same preparation and epoch step as Brain.js train(), keeping
    // the optimizer and weights alive while yielding for STOP messages.
    const { preparedData, status, endTime } = net.prepTraining(data.frames, {
      ...data.options, log: false
    });
    let lastReport = -Infinity;
    let lastYield = performance.now();
    while (!stopRequested && net.trainingTick(preparedData, status, endTime)) {
      const now = performance.now();
      if (now - lastReport >= 100) {
        self.postMessage({ type: 'progress', stats: status });
        lastReport = now;
      }
      if (now - lastYield >= 25 || status.iterations === 1) {
        await new Promise(resolve => setTimeout(resolve, 0));
        lastYield = performance.now();
      }
    }
    self.postMessage({ type: 'complete', stopped: stopRequested, result: status, model: net.toJSON() });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message || String(error) });
  }
};
