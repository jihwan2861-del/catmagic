// 매장의 손님, 고양이, 점장을 그리고, 고양이를 두 손으로 들어 옮기게 한다. 쓰는 법은 매장-약속.md의 5절에 있다.
// 누가 무엇을 할지는 life.js가 정한다. 여기서는 그 모습을 보여 주고 손가락을 받는다.
(function (root) {
  const LIFT = 266; // 들린 고양이의 발이 내려올 곳보다 조금 위에 떠 있게 올리는 높이(그림 픽셀)
  const GRIP = 70; // 들린 그림에서 두 손이 받친 곳
  const HOLD = 0.18; // 이만큼(초) 누르고 있거나
  const SLIP = 6; // 이만큼(화면 픽셀) 끌면 들린다
  const HIP = 0.31; // 서 있는 손님의 엉덩이 높이(칸)
  const FLY = 0.7; // 계산대에서 자리까지 음식이 날아가는 시간
  const TRICKS = { stroke: 1.2, feed: 2.3, stretch: 1.6, dance: 2.1 }; // 재주를 부리는 시간
  const PINK = '#ef6f8d';
  const SHADE = 'rgb(92 56 64 / .2)';
  const FONT = 'Jua, "Malgun Gothic", sans-serif';

  const limit = (v, min, max) => Math.max(min, Math.min(max, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const soft = (k) => 1 - (1 - k) ** 3;
  const hump = (k) => Math.sin(Math.PI * limit(k, 0, 1)); // 0에서 올라갔다가 0으로 돌아온다
  const rad = (deg) => (deg * Math.PI) / 180;
  const rear = (face) => face === 0 || face === 270; // 뒷모습으로 그리는 방향
  const turned = (face) => face === 90 || face === 270; // 좌우로 뒤집는 방향

  // ---- 작은 그림 ----
  function oval(c, x, y, w, h, fill) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 7);
    c.fillStyle = fill;
    c.fill();
  }
  function outline(c, width = 5) {
    Object.assign(c, { lineWidth: width, lineJoin: 'round', strokeStyle: root.CafeStage.INK });
    c.stroke();
  }
  function letters(c, text, x, y, size, fill) {
    Object.assign(c, { font: `${size}px ${FONT}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: size * 0.26, strokeStyle: '#fff', fillStyle: fill });
    c.strokeText(text, x, y);
    c.fillText(text, x, y);
  }
  const inOval = (dx, dy, w, h) => (dx / w) ** 2 + (dy / h) ** 2 < 1;
  // 꼬리가 (x, y)를 가리키는 말풍선. push는 몸통을 옆으로 미는 거리
  function bubble(c, x, y, w, h, width = 5, push = 0) {
    const [l, t, r, b, k] = [x + push - w / 2, y - h - 14, x + push + w / 2, y - 14, Math.min(h / 2, 26)];
    c.beginPath();
    c.moveTo(x + 9, b);
    c.lineTo(x, y);
    c.lineTo(x - 9, b);
    c.arcTo(l, b, l, t, k);
    c.arcTo(l, t, r, t, k);
    c.arcTo(r, t, r, b, k);
    c.arcTo(r, b, l, b, k);
    c.closePath();
    c.fillStyle = '#fffdf9';
    c.fill();
    outline(c, width);
  }
  // 띄어쓴 곳에서 줄을 바꾼다
  function wrap(c, text, wide) {
    const lines = [''];
    for (const word of text.split(' ')) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (lines.at(-1) && c.measureText(next).width > wide) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    return lines;
  }

  // 잠깐 나타났다 사라지는 것. k는 0에서 1까지
  const MARKS = {
    heart(c) {
      const s = 24;
      c.beginPath();
      c.moveTo(0, s);
      c.bezierCurveTo(-s * 1.8, -s * 0.1, -s * 0.9, -s * 1.4, 0, -s * 0.4);
      c.bezierCurveTo(s * 0.9, -s * 1.4, s * 1.8, -s * 0.1, 0, s);
      c.closePath();
      c.fillStyle = PINK;
      c.fill();
      outline(c);
    },
    coin(c, k, { text }) {
      oval(c, 0, 0, 25, 25, '#fdc422');
      outline(c);
      oval(c, 0, 6, 9, 7.5, '#a86c10');
      for (const [x, y] of [[-10, -4], [0, -10], [10, -4]]) oval(c, x, y, 4, 5, '#a86c10');
      letters(c, text, 52, 2, 40, '#a86c10');
    },
    note: (c, k, { text }) => letters(c, text, 0, 0, 44, '#e0567a'),
    puff(c, k) {
      for (const side of [-1, 1]) for (const [x, y, r] of [[58, 4, 13], [80, -4, 9]]) oval(c, side * (x + 26 * soft(k)), y, r * (1 - k * 0.6), r * 0.75 * (1 - k * 0.6), 'rgb(255 253 249 / .9)');
    },
  };

  let shelf = null; // 한 번 불러온 그림은 카페를 닫았다 열어도 다시 쓴다

  function create({ stage, cats = () => [], open = () => true, calm = false, voice = {}, onCoins = () => {}, onCat = () => {}, onOwner = () => {} }) {
    const nothing = () => {};
    const { CafeFloor: F, CafeLifeRules, ActorPics } = root;
    if (!CafeLifeRules || !ActorPics) return { refresh: nothing, pause: nothing, act: nothing, say: nothing, where: () => null, stop: nothing };
    const { spot, SZ } = F;
    const pics = shelf = shelf || root.CafeStage.book('images/actors/', ActorPics);
    const { play = nothing, meow = nothing } = voice;
    const views = new Map(); // 손님이나 고양이 → 화면의 물건
    const marks = []; // 하트, 코인처럼 잠깐 보이는 것
    const colors = new Map(); // 고양이 번호 → 털색. 목소리가 달라진다
    let now = 0;
    let paused = false;
    let messy = false; // 가구에 올라앉은 순서를 다시 맞춰야 하는지
    let hand = null; // 누르고 있거나 들고 있는 고양이
    let talk = { text: '', face: 'smile', until: 0 };
    let mood = { face: 'smile', until: 0 };

    const paint = (c, name, [x, y], options) => pics.paint(c, name, x, y, options);
    const feet = (a) => spot(a.x, a.y, a.z);
    const crown = (a) => (a.kind === 'cat' ? 128 : a.cell || a.x < 0 ? 325 : 285); // 발이나 앉은 곳에서 정수리까지
    const big = () => limit(0.5 / stage.camera.zoom, 1, 1.5); // 멀리서 볼 때 하트와 말풍선이 너무 작아지지 않게

    function mark(kind, [x, y], { time = 1, delay = 0, rise = 70, side = 0, text = '' } = {}) {
      marks.push({ kind, x, y, at: -delay, time, rise, side, text });
    }
    const hearts = (a, count, delay = 0) => {
      const [x, y] = feet(a);
      for (let i = 0; i < count; i++) mark('heart', [x + (i - (count - 1) / 2) * 46, y - crown(a) - (i % 2) * 16], { delay: delay + i * 0.12, time: 1.1, side: (i - (count - 1) / 2) * 14 });
    };
    const feel = (face, time) => { mood = { face, until: now + time }; };

    // ---- 규칙이 알려 주는 일 ----
    const REACT = {
      enter: () => feel('wave', 1.8),
      order: () => feel('happy', 1.6),
      sad: () => feel('flustered', 2.6),
      greet: ({ cat }) => { viewOf(cat).smile = 1.8; hearts(cat, 1); },
      joy({ guest, cat, by }) {
        hearts(guest, by === 'hand' ? 3 : 1);
        if (cat) viewOf(cat).smile = 2.4;
        if (by === 'hand') play([[784, 880, 0.06, 0.08], [988, 1100, 0.15, 0.14]]);
      },
      pay({ guest, amount }) {
        const [x, y] = feet(guest);
        mark('coin', [x - 20, y - crown(guest)], { time: 1.3, rise: 90, text: `+${amount}` });
        play([[988, 988, 0, 0.06], [1319, 1319, 0.06, 0.16]]);
        feel('happy', 1.4);
        onCoins(amount);
      },
    };

    const list = cats();
    for (const { id, color } of list) colors.set(id, color);
    const rules = CafeLifeRules.create({ store: stage.store, cats: list, open, seated: F.seats(stage.store).length > 6 ? 3 : 1, tell: (e) => (REACT[e.type] || nothing)(e) });

    // ---- 화면의 물건 ----
    function viewOf(a) {
      if (views.has(a)) return views.get(a);
      const cat = a.kind === 'cat';
      const v = { actor: a, area: [0, 0, 0, 0], tall: cat ? 0.8 : 2.2, on: null, age: (a.n ?? a.id) * 1.7, smile: 0, jump: 0, squash: 0, trick: null, fall: null, state: '', fed: 9, dish: null, seen: false };
      v.draw = (c) => { v.seen = (cat ? drawCat : drawGuest)(c, a, v); };
      // 그림을 불러오는 동안에는 그림자나 말풍선만 돌아다니지 않게 한다
      v.shadow = (c) => { if (v.seen) drawShadow(c, a, v); };
      v.over = (c) => { if (v.seen) (cat ? drawSleep : drawWish)(c, a, v); };
      v.hits = (px, py) => {
        const [x, y] = feet(a);
        if (cat) return inOval(px - x, py - y + 52, 90, 80);
        const sit = a.cell ? 0 : 42; // 앉으면 머리가 낮아진다
        return inOval(px - x, py - y + 230 - sit, 92, 96) || (Math.abs(px - x) < 56 && py > y - 150 + sit && py < y + 20 + sit);
      };
      views.set(a, v);
      return stage.add(v);
    }
    function forget(a, v) {
      stage.remove(v);
      if (v.dish) stage.remove(v.dish);
      views.delete(a);
    }

    function follow(a, dt) {
      const v = viewOf(a);
      v.age += dt;
      for (const key of ['smile', 'jump', 'squash']) v[key] = Math.max(0, v[key] - dt);
      if (v.trick && !a.to && !a.hop && (v.trick.at += dt) > v.trick.time) v.trick = null;
      if (v.fall && (v.fall.at += dt) >= v.fall.time) {
        v.fall = null;
        v.squash = 0.3;
        play([[300, 190, 0, 0.09]]);
        mark('puff', feet(a), { time: 0.4, rise: 0 });
      }
      if (v.hopping && !a.hop) v.squash = 0.24;
      v.hopping = !!a.hop;

      // 가구에 올라앉으면 그 가구 바로 위에 그린다. 뛰어오르내릴 때는 절반까지 떠난 쪽에 있는 것으로 본다.
      const half = a.kind === 'cat' ? 0.3 : 0.26;
      let [x, y] = [a.x, a.y];
      let seat = a.cell ? null : a.spot;
      if (a.hop) {
        const { spot: s, up, part, from, to } = a.hop;
        seat = up === part > 0.5 ? s : null;
        if (!seat) [x, y] = up ? from : to;
      }
      v.area = [x - half, y - half, x + half, y + half];
      v.hidden = a.state === 'held' || a.state === 'away';
      ride(v, seat && stage.part(seat.thing.n, seat.part), x + y);
      if (a.kind === 'guest') feed(a, v, dt);
    }
    function ride(v, on, depth) {
      if (on !== v.on) messy = true;
      Object.assign(v, { on, depth });
    }
    // 한 가구에 올라앉은 이들은 뒤에서 앞으로 차례대로 그리게 다시 넣는다
    function tidy() {
      messy = false;
      const riders = [...views.values()].flatMap((v) => (v.dish ? [v, v.dish] : [v])).filter((v) => v.on).sort((p, q) => p.depth - q.depth);
      for (const v of riders) {
        stage.remove(v);
        stage.add(v);
      }
    }

    // 자리에 앉으면 계산대에서 음식이 날아와 앞에 놓인다
    function feed(g, v, dt) {
      if (g.state === 'eat' && v.state && v.state !== 'eat') {
        v.fed = 0;
        play([[620, 760, 0, 0.07]]);
      }
      v.state = g.state;
      v.fed += dt;
      const dish = g.state === 'eat' && v.fed >= FLY ? g.spot.dish : null;
      if (dish) {
        if (!v.dish) v.dish = stage.add({ on: null, tall: 0.4, draw: (c) => paint(c, g.food, spot(...v.dish.at), { high: 1 + 0.3 * hump((v.fed - FLY) / 0.25) }) });
        const [x, y] = dish;
        const i = F.partsOf(g.spot.thing).findIndex(({ area: [x0, y0, x1, y1] }) => x > x0 && x < x1 && y > y0 && y < y1);
        Object.assign(v.dish, { at: dish, area: [x - 0.2, y - 0.2, x + 0.2, y + 0.2] });
        ride(v.dish, i < 0 ? null : stage.part(g.spot.thing.n, i), x + y);
      } else if (v.dish) {
        stage.remove(v.dish);
        v.dish = null;
      }
    }
    const lap = (g) => { const [x, y] = feet(g); return [x + (turned(g.face) ? -24 : 24), y + 2]; }; // 소파에서는 무릎 위에 놓는다

    // ---- 그리기 ----
    function drawShadow(c, a, v) {
      if (v.on || v.fall) return;
      const [x, y] = spot(a.x, a.y);
      const size = (a.kind === 'cat' ? 62 : 52) * (1 - limit(a.z, 0, 1) * 0.4);
      c.save();
      c.globalAlpha *= a.kind === 'guest' ? limit((a.x + 0.5) / 0.8, 0, 1) : 1;
      oval(c, x, y, size, size * 0.46, SHADE);
      c.restore();
    }

    function drawGuest(c, g, v) {
      const back = rear(g.face);
      const name = `guest-${g.look}:`;
      let [x, y] = feet(g);
      let [pose, turn, high] = ['stand', 0, 1 + (calm ? 0 : 0.006 * Math.sin(v.age * 2.4))];
      if (g.state === 'eat' || g.state === 'up' || g.hop) {
        const munch = g.state === 'eat' && v.fed > FLY + 0.4 && v.age % 4.6 < 2.6; // 먹다가 쉬다가 한다
        if (g.hop) y -= HIP * SZ * (g.hop.up ? 1 - g.hop.part : g.hop.part);
        pose = g.glad > 0 && !back ? 'joy' : munch && !back ? (v.age % 0.5 < 0.25 ? 'eat' : 'joy') : 'sit';
        if (munch && !calm) y -= Math.abs(Math.sin(v.age * 6.3)) * 4;
      } else if (g.to) {
        pose = ['walk1', 'stand', 'walk2', 'stand'][Math.min(3, Math.floor(g.part * 4))];
        if (g.mood === 'sad' && !back) pose = 'sad';
        if (!calm) {
          turn = 0.025 * Math.sin(g.part * Math.PI * 2);
          y -= Math.abs(Math.sin(g.part * Math.PI * 2)) * 7;
        }
      } else if (!back) pose = g.mood === 'sad' ? 'sad' : g.glad > 0 ? 'glad' : 'stand';
      if (!calm) y -= hump(1 - v.jump / 0.4) * 30;
      const alpha = limit((g.x + 0.5) / 0.8, 0, 1); // 문가에서 서서히 나타나고 사라진다
      const flip = turned(g.face);
      const side = flip ? -1 : 1;
      const shown = paint(c, name + pose + (back ? '-back' : ''), [x, y], { flip, turn, high, alpha });
      if (g.bag) paint(c, 'bag', [x - side * 46, y - 10], { alpha });
      if (g.state === 'eat' && v.fed >= FLY && !g.spot.dish) paint(c, g.food, lap(g));
      return shown;
    }

    // 고양이의 하는 일마다 [그림, 너비, 높이, 기울기, 떠오른 높이]. t는 그 고양이의 시간
    const ACTS = {
      sit: (t, back) => [back ? 'back' : 'sit', 1 - 0.008 * Math.sin(t * 2.6), 1 + 0.018 * Math.sin(t * 2.6), 0, 0],
      nap: (t) => ['nap', 1 - 0.014 * Math.sin(t * 1.7), 1 + 0.032 * Math.sin(t * 1.7), 0, 0],
      // 장난감을 톡톡 치다가 돌아보며 웃는다
      play: (t) => (t % 3.2 < 2.3 ? ['hop-back', 1, 1, 0.08 * Math.sin(t * 9), 20 * Math.abs(Math.sin(t * 4.5))] : ['happy', 1, 1, 0, 12 * Math.abs(Math.sin(t * 7))]),
      scratch: (t) => ['back', 0.97, 1.08 + 0.05 * Math.sin(t * 19), 0.02 * Math.sin(t * 19), 0],
      eat: (t) => ['back', 1.02, 0.95 + 0.035 * Math.sin(t * 8), 0.04 * Math.sin(t * 8), 0],
    };
    const SHOWS = {
      stroke: (t) => [1.03, 0.94 + 0.035 * Math.sin(t * 15), 0, 0],
      feed: (t) => [1.02, t > 0.45 && t < 1.6 ? 0.95 + 0.05 * Math.sin(t * 25) : 1, 0, 0],
      // 웅크렸다가 위로 쭉 늘어난다
      stretch(t) {
        const high = t < 0.25 ? mix(1, 0.78, t / 0.25) : t < 0.5 ? mix(0.78, 1.55, soft((t - 0.25) / 0.25)) : t < 1.15 ? 1.52 + 0.03 * Math.sin(t * 22) : mix(1.55, 1, soft((t - 1.15) / 0.45));
        return [1 / Math.sqrt(high), high, 0, 0];
      },
      dance: (t) => [1, 1 + 0.05 * Math.sin(t * 21), 0.17 * Math.sin(t * 10.5), 26 * Math.abs(Math.sin(t * 10.5))],
    };

    function drawCat(c, a, v) {
      const back = rear(a.face);
      let flip = turned(a.face);
      let [x, y] = feet(a);
      let [pose, wide, high, turn, lift] = [back ? 'hop-back' : 'hop', 1, 1, 0, 0];
      if (v.fall) {
        const k = v.fall.at / v.fall.time;
        x += v.fall.x * (1 - k);
        y += v.fall.y * (1 - k * k);
        [wide, high] = [0.92, 1.16];
      } else if (a.hop) {
        [wide, high] = [1 - 0.07 * hump(a.hop.part), 1 + 0.12 * hump(a.hop.part)];
      } else if (a.to) { // 웅크렸다가 통 뛰고, 내려앉으며 납작해진다
        const k = (a.part - 0.16) / 0.66;
        if (k > 0 && k < 1) [wide, high, lift] = [1 - 0.05 * hump(k), 1 + 0.08 * hump(k), 30 * hump(k)];
        else high = 1 - 0.13 * (k <= 0 ? limit(a.part / 0.16, 0, 1) : hump((a.part - 0.82) / 0.36 + 0.5));
      } else if (v.trick) {
        pose = 'happy';
        [wide, high, turn, lift] = SHOWS[v.trick.kind](v.trick.at);
        if (v.trick.kind === 'dance' && v.trick.at % 1.2 > 0.6) flip = !flip;
      } else {
        const glad = v.smile > 0 || (a.act === 'sit' && a.plan && a.plan.guest && v.age % 5 < 2);
        [pose, wide, high, turn, lift] = ACTS[a.state === 'rest' ? a.act : 'sit'](v.age, back);
        if (glad && pose === 'sit') pose = 'happy';
      }
      if (calm) [wide, high, turn, lift] = [1, 1, 0, 0];
      else if (v.squash) high *= 1 - 0.2 * hump(v.squash / 0.3);
      if (v.on) oval(c, x, y, 60, 26, 'rgb(92 56 64 / .16)');
      const shown = paint(c, `cat-${a.id}:${pose}`, [x, y - lift], { flip, wide, high, turn });
      if (v.trick && v.trick.kind === 'feed') stage.pics.paint(c, v.trick.at < 1.5 ? 'bowl-full' : 'bowl', x + (flip ? -62 : 62), y + 32, { wide: 0.8, high: 0.8 });
      return shown;
    }

    // 잠든 고양이의 z
    function drawSleep(c, a, v) {
      if (paused || a.act !== 'nap' || a.state !== 'rest' || v.trick || v.fall) return;
      const [x, y] = feet(a);
      for (let i = 0; i < 3; i++) {
        const k = calm ? 0.3 + i * 0.2 : (v.age * 0.32 + i / 3) % 1;
        c.save();
        c.globalAlpha *= hump(k);
        letters(c, 'z', x + 34 + 42 * k, y - 118 - 78 * k, (24 + 18 * k) * big(), '#8a78bd');
        c.restore();
      }
    }

    // 손님의 말풍선: 주문하는 음식, 오래 기다릴 때는 점 세 개
    function drawWish(c, g, v) {
      if (g.state !== 'order' && !(g.state === 'line' && g.wait > 18)) return;
      const [x, y] = feet(g);
      const size = big() * (calm ? 1 : 1 + 0.03 * Math.sin(v.age * 4));
      c.save();
      c.translate(x, y - crown(g));
      c.scale(size, size);
      if (g.state === 'order') {
        bubble(c, 0, 0, 108, 100);
        paint(c, g.food, [0, -32]);
      } else {
        bubble(c, 0, 0, 92, 60);
        for (const i of [-1, 0, 1]) oval(c, i * 22, -44, 7, 7, root.CafeStage.INK);
      }
      c.restore();
    }

    function drawMark(c, m) {
      if (m.at < 0) return;
      const k = Math.min(1, m.at / m.time);
      const up = calm ? 0 : soft(k);
      const size = big() * (calm ? 1 : Math.min(1, 0.4 + k * 6));
      c.save();
      c.globalAlpha *= limit((1 - k) * 3.5, 0, 1);
      c.translate(m.x + m.side * up, m.y - m.rise * up);
      c.scale(size, size);
      MARKS[m.kind](c, k, m);
      c.restore();
    }

    // 계산대에서 자리로 날아가는 음식
    function drawFlying(c) {
      const { desk } = rules.world;
      if (!desk) return;
      for (const [g, v] of views) {
        if (g.kind !== 'guest' || g.state !== 'eat' || v.fed >= FLY) continue;
        const k = v.fed / FLY;
        const from = spot((desk.staff.x + desk.order.x) / 2, (desk.staff.y + desk.order.y) / 2, 1);
        const to = g.spot.dish ? spot(...g.spot.dish) : lap(g);
        if (calm) paint(c, g.food, to, { alpha: k });
        else paint(c, g.food, [mix(from[0], to[0], k), mix(from[1], to[1], k) - hump(k) * 170], { turn: 0.25 * Math.sin(k * 12) });
      }
    }

    // ---- 점장 ----
    const owner = {
      owner: true, area: [0, 0, 0, 0], tall: 2.3, face: 180, x: 0, y: 0, z: 0,
      draw(c) {
        const look = now < talk.until ? talk.face : now < mood.until ? mood.face : 'smile';
        const options = { flip: turned(owner.face), high: calm ? 1 : 1 + 0.007 * Math.sin(now * 2.2) };
        paint(c, `owner:${look}`, feet(owner), options) || paint(c, 'owner:smile', feet(owner), options);
      },
      shadow: (c) => oval(c, ...feet(owner), 56, 26, SHADE),
      hits(px, py) {
        const [x, y] = feet(owner);
        return Math.abs(px - x) < 100 && py > y - 350 && py < y - 90;
      },
    };
    stage.add(owner);
    // 커피 기계와 진열장 사이로 얼굴이 보이게 가운데에서 반 칸 비켜 선다
    function standOwner() {
      const desk = F.desk(stage.store);
      owner.hidden = paused || !desk;
      if (!desk) return;
      const { x, y, face } = desk.staff;
      Object.assign(owner, turned(face) ? { face, x, y: y - 0.55 } : { face, x: x - 0.55, y });
      owner.area = [owner.x - 0.3, owner.y - 0.3, owner.x + 0.3, owner.y + 0.3];
    }

    // 점장의 말풍선. 글자는 확대해도 늘 같은 크기로 보인다.
    function drawTalk(c) {
      if (now >= talk.until || owner.hidden) return;
      const { zoom, x: middle } = stage.camera;
      const [px, py] = feet(owner);
      c.save();
      c.translate(px, py - 364);
      c.scale(1 / zoom, 1 / zoom);
      c.font = `16px ${FONT}`;
      const lines = wrap(c, talk.text, 190);
      const wide = Math.max(...lines.map((line) => c.measureText(line).width)) + 30;
      const half = stage.canvas.clientWidth / 2;
      const at = (px - middle) * zoom;
      const edge = Math.max(0, half - 8 - wide / 2);
      const push = limit(limit(at, -edge, edge) - at, 26 - wide / 2, wide / 2 - 26); // 화면 밖으로 나가지 않게 옆으로 민다
      bubble(c, 0, 0, wide, lines.length * 21 + 18, 3, push);
      Object.assign(c, { fillStyle: root.CafeStage.INK, textAlign: 'center', textBaseline: 'middle' });
      lines.forEach((line, i) => c.fillText(line, push, -14 - 9 - 21 * (lines.length - i - 0.5)));
      c.restore();
    }

    // ---- 두 손으로 들기 ----
    const film = document.createElement('canvas'); // 들린 고양이의 그림. 얇게 잘라 휘게 그린다
    const heldName = (id) => `cat-${id}:held`;

    function press(point) {
      if (paused || hand) return null;
      const item = point.hit((i) => i.actor);
      if (!item || item.actor.kind !== 'cat' || item.fall) return null;
      const cat = item.actor;
      const at = feet(cat);
      const me = { cat, since: now, from: [point.clientX, point.clientY], gap: [at[0] - point.px, at[1] - point.py], goal: at, at: [...at], up: 0, angle: 0, spin: 0, tip: 0, stretch: calm ? 1 : 0.62, pull: 0, land: null };
      hand = me;
      rules.hold(cat.id, 0.3);
      return {
        move(p) {
          if (hand !== me) return;
          me.goal = [p.px + me.gap[0], p.py + me.gap[1]];
          if (!me.up && Math.hypot(p.clientX - me.from[0], p.clientY - me.from[1]) > SLIP) pickUp(me);
        },
        up() {
          if (hand !== me) return;
          if (me.up) return putDown(me, aim(me));
          hand = null;
          act(cat.id, 'stroke');
          onCat(cat.id);
        },
        cancel: () => letGo(me),
      };
    }

    function pickUp(me) {
      const { cat } = me;
      me.home = { x: cat.x, y: cat.y, key: cat.spot && cat.spot.key };
      if (!rules.grab(cat.id)) { hand = null; return; }
      const v = viewOf(cat);
      Object.assign(v, { trick: null, hidden: true });
      Object.assign(me, { up: 0.001, land: aim(me) });
      film.width = 0;
      meow(colors.get(cat.id) || 0, { short: true });
    }

    // 손이 가리키는 바닥. 가구 위라면 뒤에 숨지 않게 그 앞을, 손님 위라면 손님이 있는 곳을 준다.
    function under(px, py) {
      const [x, y] = F.tile(px, py);
      const item = stage.hit(px, py, (i) => (i.thing && !i.flat) || (i.actor && i.actor.kind === 'guest'));
      if (!item) return [x, y];
      if (item.actor) return [item.actor.x, item.actor.y];
      const step = Math.min(item.area[2] - x, item.area[3] - y) + 0.5;
      return [x + step, y + step];
    }

    // 놓으면 내려올 곳. 방석이나 소파, 장난감이 가까이 있으면 그 자리로 간다.
    function aim(me) {
      const [px, py] = me.goal;
      const far = (s) => {
        const [x, y] = s.out ? spot(s.thing.x + 0.5, s.thing.y + 0.5) : feet(s);
        return Math.hypot(x - px, y - py);
      };
      const near = rules.world.spots.filter((s) => far(s) < 82 && !rules.taken.has(s.key)).sort((a, b) => far(a) - far(b))[0];
      const [x, y] = under(px, py);
      const key = near ? near.key : null;
      return { x, y, key, place: rules.landing(me.cat.id, x, y, key) };
    }

    function putDown(me, { x, y, key }) {
      const { cat } = me;
      hand = null;
      if (!rules.drop(cat.id, x, y, key)) return;
      const [px, py] = feet(cat);
      const [dx, dy] = [me.at[0] - px, me.at[1] - 70 - py];
      const v = viewOf(cat);
      v.hidden = false;
      v.fall = { x: calm ? 0 : dx, y: calm ? 0 : dy, at: 0, time: calm ? 0.01 : 0.2 + Math.min(0.2, Math.hypot(dx, dy) / 1500) };
      rules.hold(cat.id, 0.9);
    }
    // 손가락이 사라졌을 때는 있던 자리로 돌려놓는다
    function letGo(me) {
      if (!me || hand !== me) return;
      if (me.up) putDown(me, me.home);
      hand = null;
    }

    // 손을 따라가는 움직임. 옆으로 끌면 몸이 뒤처지고, 위로 들면 더 길어진다(hold.js와 같은 용수철).
    function swing(me, dt) {
      if (!me.up) {
        if (now - me.since > HOLD) pickUp(me);
        return;
      }
      me.up = Math.min(1, me.up + dt / 0.16);
      me.land = aim(me);
      if (calm) {
        me.at = [...me.goal];
        return;
      }
      const { zoom } = stage.camera;
      const k = 1 - Math.exp(-dt * 24);
      const [dx, dy] = [(me.goal[0] - me.at[0]) * k, (me.goal[1] - me.at[1]) * k];
      me.at = [me.at[0] + dx, me.at[1] + dy];
      if (!(dt > 0)) return;
      me.spin += ((limit((dx / dt) * zoom * 0.05, -40, 40) - me.angle) * 120 - me.spin * 7) * dt;
      me.angle += me.spin * dt;
      me.tip += (me.angle - me.tip) * (1 - Math.exp(-dt * 9)); // 발끝은 더 늦게 따라온다
      me.pull += ((1.04 + limit((-dy / dt) * zoom * 0.0004, -0.2, 0.2) - me.stretch) * 190 - me.pull * 9) * dt;
      me.stretch = limit(me.stretch + me.pull * dt, 0.6, 1.5);
    }

    function drawHeld(c, me) {
      const { id } = me.cat;
      const [dx, dy, w, h] = pics.table[heldName(id)];
      if (!film.width) {
        [film.width, film.height] = [w, h];
        if (!pics.paint(film.getContext('2d'), heldName(id), -dx, -dy)) film.width = 0; // 아직 그림을 불러오는 중이다
      }
      const top = GRIP - dy; // 그림 안에서 손이 받친 줄
      const long = h - top;
      const { stretch } = me;
      const bend = Math.tan(rad((me.angle * 0.35 + me.tip * 0.65) * 0.62)) * long * stretch;
      c.save();
      c.translate(me.at[0], me.at[1] + GRIP - mix(150, LIFT, soft(me.up)));
      c.rotate(rad(me.angle * 0.32));
      if (film.width) {
        c.drawImage(film, 0, 0, w, top + 2, dx, -top, w, top + 2); // 이음매가 비치지 않게 조금 겹친다
        for (let i = 0; i < long; i += 6) { // 조각마다 조금씩 더 밀고 기울여서 매끈하게 잇는다
          const t = i / long;
          const wide = mix(1, 1 / Math.sqrt(stretch), Math.min(1, t * 3));
          const tall = Math.min(7, long - i);
          c.save();
          c.transform(1, 0, (-2 * bend * t) / (long * stretch), 1, -bend * t * t, i * stretch);
          c.drawImage(film, 0, top + i, w, tall, dx * wide, 0, w * wide, tall * stretch);
          c.restore();
        }
      }
      paint(c, 'hands', [0, -GRIP]);
      c.beginPath(); // 손등에 걸친 앞발만 다시 그린다. 팔 안쪽은 몸 그림에 이미 있다
      c.rect(-130, -60, 60, 70);
      c.rect(70, -60, 60, 70);
      c.clip();
      paint(c, `cat-${id}:held-front`, [0, -GRIP]);
      c.restore();
    }

    // 내려올 칸은 바닥에, 올라앉을 자리는 가구 위에 보여 준다
    function showCell(c) {
      if (paused || !hand || !hand.up || !hand.land.place) return;
      const { cell, spot: s } = hand.land.place;
      const [x, y] = cell || (s.floor ? s.cell : [-1]);
      if (x < 0) return;
      stage.tiles(c, [x + 0.05, y + 0.05, x + 0.95, y + 0.95], 'rgb(255 255 255 / .6)', PINK, 7);
    }
    function showSpot(c) {
      const { spot: s, cell } = hand.land.place || {};
      if (s && !s.floor) {
        const [x, y] = feet(s);
        oval(c, x, y, 76, 36, 'rgb(255 255 255 / .55)');
        outline(c, 7);
        c.strokeStyle = PINK;
        c.stroke();
      }
      const at = s || (cell && { x: cell[0] + 0.5, y: cell[1] + 0.5 });
      const fan = at && rules.fan(at.x, at.y); // 여기에 놓으면 기뻐할 손님
      if (!fan) return;
      const [x, y] = feet(fan);
      c.save();
      c.translate(x, y - crown(fan) - 20);
      c.scale(big(), big());
      MARKS.heart(c);
      c.restore();
    }

    // ---- 재주와 말 ----
    function act(id, kind) {
      const cat = rules.find(id);
      if (!cat || !TRICKS[kind] || paused || cat.state === 'held' || cat.state === 'away') return;
      viewOf(cat).trick = { kind, at: 0, time: TRICKS[kind] };
      rules.hold(id, TRICKS[kind] + 0.2, kind !== 'stroke');
      const color = colors.get(id) || 0;
      if (kind === 'stroke') {
        meow(color, { short: true });
        hearts(cat, 2);
      } else if (kind === 'feed') {
        play([[330, 260, 0.5, 0.07], [330, 260, 0.75, 0.07], [330, 260, 1, 0.07], [600, 900, 1.5, 0.16]]);
        hearts(cat, 3, 1.6);
      } else if (kind === 'stretch') meow(color, { len: 3 });
      else {
        play([[523, 523, 0, 0.12], [659, 659, 0.18, 0.12], [523, 523, 0.36, 0.12], [784, 784, 0.54, 0.2]]);
        const [x, y] = feet(cat);
        for (const i of [0, 1, 2]) mark('note', [x + (i - 1) * 64, y - 140], { delay: i * 0.45, time: 1.1, side: (i - 1) * 20, text: i % 2 ? '♫' : '♪' });
      }
    }

    const live = document.createElement('p'); // 점장의 말을 화면 읽기에도 전한다
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%)';
    stage.canvas.after(live);
    function say(text, face = 'smile') {
      talk = { text, face, until: now + limit(1.8 + text.length * 0.09, 2.4, 6.5) };
      live.textContent = text;
    }

    function tap(point) {
      if (paused) return false;
      const item = point.hit((i) => i.actor || i.owner);
      if (!item) return false;
      if (item.owner) onOwner();
      else if (item.actor.kind === 'guest') { // 손님은 폴짝 뛰며 인사한다
        item.jump = 0.4;
        item.actor.glad = Math.max(item.actor.glad, 1.2);
        mark('note', [feet(item.actor)[0], feet(item.actor)[1] - crown(item.actor)], { time: 0.9, rise: 40, text: '♪' });
        play([[620, 780, 0, 0.07]]);
      } else return false;
      return true;
    }

    // ---- 시간 ----
    function frame(dt) {
      if (paused) return;
      now += dt;
      rules.step(dt);
      if (hand) swing(hand, dt);
      const everyone = new Set([...rules.guests, ...rules.cats]);
      for (const [a, v] of views) if (!everyone.has(a)) forget(a, v);
      for (const a of everyone) follow(a, dt);
      if (messy) tidy();
      for (let i = marks.length - 1; i >= 0; i--) if ((marks[i].at += dt) > marks[i].time) marks.splice(i, 1);
    }
    function drawOver(c) {
      if (paused) return;
      c.save();
      drawFlying(c);
      for (const m of marks) drawMark(c, m);
      drawTalk(c);
      if (hand && hand.up) {
        showSpot(c);
        drawHeld(c, hand);
      }
      c.restore();
    }

    function refresh() {
      const all = cats();
      colors.clear();
      for (const { id, color } of all) colors.set(id, color);
      rules.refresh(all);
      if (hand && !rules.cats.includes(hand.cat)) hand = null;
      standOwner();
      messy = true;
    }
    function pause(on) {
      if (paused === !!on) return;
      if (on) letGo(hand);
      paused = !!on;
      if (paused) {
        marks.length = 0;
        for (const v of views.values()) for (const item of [v, v.dish]) if (item) item.hidden = true;
        owner.hidden = true;
      } else {
        for (const v of views.values()) if (v.dish) v.dish.hidden = false;
        refresh();
      }
    }

    standOwner();
    stage.frames.add(frame);
    stage.under.add(showCell);
    stage.over.add(drawOver);
    const quit = [stage.onDown(press, 10), stage.onTap(tap, 10)];
    frame(0);

    // 지금 보이는 것부터 불러오고, 나머지 손님은 뒤에서 천천히 불러온다
    const names = Object.keys(ActorPics);
    const first = names.filter((n) => !n.startsWith('guest-') && (!n.startsWith('cat-') || colors.has(Number(n.match(/\d+/)[0]))));
    pics.load(first).then(() => pics.load(names.filter((n) => n.startsWith('guest-'))));

    return {
      refresh, pause, act, say, rules,
      where(id) {
        const cat = rules.find(id);
        return cat && cat.state !== 'away' ? [cat.x, cat.y] : null;
      },
      stop() {
        letGo(hand);
        for (const off of quit) off();
        stage.frames.delete(frame);
        stage.under.delete(showCell);
        stage.over.delete(drawOver);
        for (const [a, v] of [...views]) forget(a, v);
        stage.remove(owner);
        live.remove();
      },
    };
  }

  root.CafeLife = { create };
})(self);
