export function createWindAmbience(url: string) {
  let enabled = false;
  let decoded: Promise<AudioBuffer> | undefined;
  let playing: { source: AudioBufferSourceNode; volume: GainNode } | undefined;

  function start(context: AudioContext, output: AudioNode) {
    if (enabled) return;
    enabled = true;
    decoded ??= fetch(url).then(response => {
      if (!response.ok) throw new Error(`Wind audio unavailable: ${response.status}`);
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes));
    void decoded.then(buffer => {
      if (!enabled || playing) return;
      const source = context.createBufferSource(), volume = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      volume.gain.value = 0;
      volume.gain.setTargetAtTime(.243, context.currentTime, .09);
      source.connect(volume).connect(output);
      source.onended = () => { source.disconnect(); volume.disconnect(); };
      playing = { source, volume };
      source.start();
    }).catch(() => { decoded = undefined; enabled = false; });
  }

  function stop(context: AudioContext) {
    enabled = false;
    if (!playing) return;
    const { source, volume } = playing;
    const now = context.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(0, now, .025);
    source.stop(now + .15);
    playing = undefined;
  }

  return { start, stop };
}
