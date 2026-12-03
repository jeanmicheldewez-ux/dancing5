/* global brain, importScripts */
self.window = self;
importScripts('brain.js');

self.onmessage = ({ data }) => {
  try {
    const net = new brain.NeuralNetwork(data.networkOptions);
    if (data.model) net.fromJSON(data.model);
    let lastReport = -Infinity;
    const result = net.train(data.frames, {
      ...data.options,
      log: false,
      callbackPeriod: 1,
      callback(stats) {
        const now = performance.now();
        if (now - lastReport >= 100) {
          self.postMessage({ type: 'progress', stats });
          lastReport = now;
        }
      }
    });
    self.postMessage({ type: 'complete', result, model: net.toJSON() });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message || String(error) });
  }
};
