// 고양이 목소리와 효과음. 동글동글한 그림에 어울리게, 짧고 높은 만화 같은 소리를 직접 계산한다.
(function (root) {
  const RATE = 22050;
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  // 색 번호 순서의 목소리 높이(Hz): 치즈, 까망, 회색, 삼색, 초코, 벚꽃, 민트, 달밤
  const VOICES = [900, 760, 830, 980, 700, 1200, 1090, 860];

  // 소리의 느낌. time은 길이(초), soft가 크면 둥글고 작으면 또렷하다. mouth는 다문 입, 벌린 입, 오므린 입의 울림(Hz)
  const TONE = { time: 0.36, soft: 1.5, mouth: [900, 2900, 1100], from: 0.72, to: 0.78 };

  // 짧은 "먀옹". short면 더 짧은 "먁"
  function meow(color, short, tone = TONE) {
    const time = short ? 0.15 : tone.time;
    const open = short ? 0.45 : 0.38; // 입을 가장 크게 벌리는 때
    const end = short ? 0.95 : tone.to;
    const size = Math.round(time * RATE);
    const out = new Float32Array(size);
    const count = Math.floor(9000 / VOICES[color]);
    let phase = 0;
    let max = 0;
    for (let i = 0; i < size; i++) {
      const t = i / size;
      const rise = smooth(0, open, t);
      const fall = smooth(open, 0.95, t);
      const pitch = VOICES[color] * (tone.from + (1 - tone.from) * rise - (1 - end) * fall);
      const mouth = tone.mouth[0] + (tone.mouth[1] - tone.mouth[0]) * rise + (tone.mouth[2] - tone.mouth[1]) * fall;
      phase += (2 * Math.PI * pitch) / RATE;
      let sum = Math.sin(phase);
      for (let k = 2; k <= count; k++) sum += (Math.sin(phase * k) / k ** tone.soft) * (0.12 + 1.3 * Math.exp(-(((pitch * k - mouth) / 900) ** 2)));
      out[i] = sum * smooth(0, 0.1, t) * (0.4 + 0.6 * rise) * (1 - smooth(0.6, 1, t));
      max = Math.max(max, Math.abs(out[i]));
    }
    return out.map((v) => (v * 0.8) / max);
  }

  // 소리를 내는 곳. isOn이 거짓이면 아무 소리도 내지 않는다.
  function speaker(isOn) {
    let audio = null;
    const kept = new Map();

    // 소리를 못 내는 환경이면 조용히 넘어간다
    function use(make) {
      if (!isOn()) return;
      try {
        audio = audio || new AudioContext();
        audio.resume();
        make();
      } catch {
        // 게임은 소리 없이도 할 수 있다
      }
    }

    function source(name, make) {
      if (!kept.has(name)) {
        const data = make();
        const buffer = audio.createBuffer(1, data.length, RATE);
        buffer.getChannelData(0).set(data);
        kept.set(name, buffer);
      }
      const node = audio.createBufferSource();
      node.buffer = kept.get(name);
      return node;
    }

    function play(notes) {
      use(() => notes.forEach(([from, to, at, length]) => {
        const start = audio.currentTime + at;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(to, start + length);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + length + 0.02);
      }));
    }

    // 긴 고양이일수록 조금 낮고 길게 운다. 같은 고양이도 매번 조금씩 다르게 운다.
    function sayMeow(color, { len = 1, short = false } = {}) {
      use(() => {
        const node = source(`${color}${short}`, () => meow(color, short));
        const gain = audio.createGain();
        node.playbackRate.value = (1.06 - len * 0.06) * (0.96 + Math.random() * 0.08);
        gain.gain.value = short ? 0.2 : 0.28;
        node.connect(gain).connect(audio.destination);
        node.start();
      });
    }

    return { play, meow: sayMeow };
  }

  const api = { RATE, VOICES, TONE, meow, speaker };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CatVoice = api;
})(typeof self !== 'undefined' ? self : this);
