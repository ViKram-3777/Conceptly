// A very small neural network, written out in full: 2 inputs, two hidden layers of 8, 1 output.
// It learns by backpropagation with the Adam optimiser.
const SIZES = [2, 8, 8, 1];

export const createNetwork = () => {
  const layers = SIZES.slice(1).map((outputs, l) => {
    const inputs = SIZES[l];
    const spread = Math.sqrt(2 / (inputs + outputs)) * 1.4;
    const size = (inputs + 1) * outputs; // the extra one is the bias
    return {
      inputs,
      outputs,
      weights: Float32Array.from({ length: size }, () => (Math.random() * 2 - 1) * spread),
      grads: new Float32Array(size),
      momentum: new Float32Array(size),
      velocity: new Float32Array(size),
      values: new Float32Array(outputs),
      errors: new Float32Array(outputs),
    };
  });
  const input = new Float32Array(2);
  let step = 0;

  const predict = (x, y) => {
    input[0] = x;
    input[1] = y;
    let previous = input;
    layers.forEach((layer, l) => {
      for (let o = 0; o < layer.outputs; o++) {
        const row = o * (layer.inputs + 1);
        let sum = layer.weights[row + layer.inputs];
        for (let i = 0; i < layer.inputs; i++) sum += layer.weights[row + i] * previous[i];
        layer.values[o] = l === layers.length - 1 ? 1 / (1 + Math.exp(-sum)) : Math.tanh(sum);
      }
      previous = layer.values;
    });
    return previous[0];
  };

  // One pass over every example. Returns the share it currently gets right.
  const train = (examples, rate = 0.02) => {
    if (!examples.length) return 0;
    let right = 0;
    layers.forEach((layer) => layer.grads.fill(0));

    examples.forEach((example) => {
      const guess = predict(example.x, example.y);
      if (guess > 0.5 === example.label > 0.5) right++;
      for (let l = layers.length - 1; l >= 0; l--) {
        const layer = layers[l];
        const before = l ? layers[l - 1].values : input;
        const after = layers[l + 1];
        for (let o = 0; o < layer.outputs; o++) {
          if (!after) layer.errors[o] = guess - example.label;
          else {
            let blame = 0;
            for (let n = 0; n < after.outputs; n++) {
              blame += after.errors[n] * after.weights[n * (after.inputs + 1) + o];
            }
            layer.errors[o] = blame * (1 - layer.values[o] ** 2);
          }
          const row = o * (layer.inputs + 1);
          for (let i = 0; i < layer.inputs; i++) layer.grads[row + i] += layer.errors[o] * before[i];
          layer.grads[row + layer.inputs] += layer.errors[o];
        }
      }
    });

    step++;
    layers.forEach(({ weights, grads, momentum, velocity }) => {
      for (let i = 0; i < weights.length; i++) {
        const grad = grads[i] / examples.length + weights[i] * 0.0005;
        momentum[i] = momentum[i] * 0.9 + grad * 0.1;
        velocity[i] = velocity[i] * 0.999 + grad * grad * 0.001;
        const m = momentum[i] / (1 - 0.9 ** step);
        const v = velocity[i] / (1 - 0.999 ** step);
        weights[i] -= (rate * m) / (Math.sqrt(v) + 1e-8);
      }
    });
    return right / examples.length;
  };

  return { predict, train, steps: () => step };
};
