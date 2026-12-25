// 퍼즐 화면, 그리고 모든 화면을 잇는 일(맨 아래). 화면을 오가는 차례는 flow.js에 있다.
{
  const R = self.CatRules;
  const LEVELS = self.CatLevels;
  const { UNIT, W, COATS, cat, boxed, heldHeight, snore } = self.CatArt;
  const { Ui, holdCat, sparkle, star, CatShop: Shop, CatPlayer: Player, CatHome: Home, Windows } = self;

  const UNDOS = 3;
  const CUSHIONS = 1; // 정식 게임에서는 첫 방석은 광고를 보고 받는다. 지금은 그냥 준다. 두 번째부터는 코인으로 산다.
  const PEEKS = 1; // 상자를 들춰 볼 수 있는 횟수
  const CHECK_LIMIT = 4000; // 막혔는지 확인할 때 살펴볼 상태 수
  const STORE = 'mallangnyang-prototype-1'; // 예전 이름이지만, 바꾸면 그동안의 기록이 사라진다

  const TIPS = {
    1: '고양이를 들어 다른 기둥으로 옮겨요. 차례로 눌러도 돼요.',
    2: '같은 고양이와 만나면 하나로 길어져요. 네 칸을 채우면 완성!',
    3: '빈 기둥은 잠깐 옮겨 두는 자리예요.',
    11: '잠든 고양이는 옮길 수 없어요. 치즈냥을 완성하면 모두 깨어나요.',
    16: '고양이가 다섯 색으로 늘었어요.',
    22: '이제 여섯 색이에요.',
    31: '상자 속 고양이는 맨 위로 오면 나와요. 검은냥을 완성하면 상자가 모두 열려요.',
    41: '민트냥이 왔어요. 이제 일곱 색이에요.',
    61: '빈 기둥이 하나뿐이에요. 회색냥을 완성하면 방석이 생겨요.',
    63: '보라냥이 왔어요. 이제 여덟 색이에요.',
    81: '삼색냥을 완성하면 되돌리기를 1번 더 받아요.',
    100: '마지막 스테이지예요!',
  };

  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- 저장: 이 브라우저에만 남는다 ----
  const saved = { reached: 1, sound: true, unlock: false, log: {}, game: null };
  try {
    Object.assign(saved, JSON.parse(localStorage.getItem(STORE)) || {});
  } catch {
    // 저장소를 못 쓰는 환경이면 처음부터 시작한다
  }
  Shop.setUp(saved);
  self.CafeRules.setUp(saved);
  self.CafeStore.setUp(saved);
  self.CafeBranch.setUp(saved);
  Player.setUp(saved);
  // 예전에 끝까지 깬 기록이면 다음 스테이지를 열어 준다
  for (const n in saved.log) if (saved.log[n].cleared) saved.reached = Math.max(saved.reached, Math.min(Number(n) + 1, LEVELS.length));
  if (saved.game && (!LEVELS[saved.game.level - 1] || R.isWon(saved.game.state))) saved.game = null; // 이어서 할 수 없는 판
  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(saved));
    } catch {
      // 저장하지 못해도 게임은 계속된다
    }
  };

  let open = false; // 퍼즐 화면이 보이는지
  let level = 1; // 지금 스테이지
  let state = [];
  let history = [];
  let undos = 0;
  let cushions = 0;
  let moves = 0;
  let peeks = 0;
  let peeking = false; // 들춰 볼 상자를 고르는 중
  let gifted = false; // 삼색냥의 되돌리기는 한 판에 한 번만 준다
  let helped = false; // 도우미는 한 판에 한 번만 부른다
  let undone = 0; // 이번 판에서 되돌리기와 방석 단추를 쓴 횟수. 발바닥 도장을 정한다.
  let laid = 0;
  let picked = -1;
  let deadMoves = 0;
  let help = {};
  let finishFlight = null;
  let checkTimer = 0;
  let grab = null; // 기둥을 누르고 있는 손가락이나 마우스
  let tappedAt = -1000;

  // ---- 소리 ----
  const voice = self.CatVoice.speaker(() => saved.sound);
  const { play } = voice;
  const SOUNDS = {
    pick: [[420, 560, 0, 0.07]],
    pour: [[260, 620, 0, 0.16], [620, 480, 0.13, 0.09]],
    wrong: [[210, 150, 0, 0.14]],
    done: [[523, 530, 0, 0.13], [659, 665, 0.1, 0.13], [784, 800, 0.2, 0.24]],
    wake: [[700, 1100, 0.32, 0.12], [900, 1400, 0.44, 0.16]],
    win: [[523, 523, 0.25, 0.14], [659, 659, 0.38, 0.14], [784, 784, 0.51, 0.14], [1047, 1060, 0.64, 0.4]],
  };

  // ---- 그리기 ----
  // 코드에서 jar는 고양이가 앉는 기둥이나 방석 하나를 뜻한다
  const JAR_W = 76;
  const JAR_H = 186;
  const FLOOR = 178;

  // 이어진 같은 조각은 한 마리의 긴 고양이로 그린다
  function groupsOf(jar) {
    const groups = [];
    jar.c.forEach((v, p) => {
      const last = groups[groups.length - 1];
      if (last && last.v === v && !R.isBoxed(v)) last.len++; // 상자끼리는 같은 색이어도 티가 나지 않게 따로 그린다
      else groups.push({ v, p, len: 1 });
    });
    return groups;
  }

  function jarSvg(jar) {
    const small = jar.cap === 1;
    const floor = small ? 46 : FLOOR;
    const groups = groupsOf(jar);
    // 아래 고양이의 귀가 보이도록 위에서부터 그린다
    const cats = groups.map((g, i) => {
      const asleep = R.isAsleep(g.v);
      const y = floor - (g.p + g.len) * UNIT + 3;
      if (R.isBoxed(g.v)) return `<g transform="translate(8 ${y})">${boxed}</g>`;
      const mood = jar.done ? 'happy' : asleep ? 'asleep' : '';
      const top = i === groups.length - 1 ? ' class="top"' : '';
      return `<g${top}><g transform="translate(8 ${y})">${cat(R.colorOf(g.v), g.len, mood)}${asleep ? snore(51, -3) : ''}</g></g>`;
    }).reverse().join('');
    if (small) {
      return `<svg viewBox="0 0 ${JAR_W} 64" aria-hidden="true"><rect class="post" x="2" y="41" width="72" height="20" rx="10" style="fill:#fbb1be"/><path d="M10 47Q38 53 66 47" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>${cats}</svg>`;
    }
    const stars = jar.done ? star(2, 62, 6) + star(75, 100, 7) + star(3, 146, 5) : '';
    return `<svg viewBox="0 0 ${JAR_W} ${JAR_H}" aria-hidden="true"><rect class="post" x="6" y="12" width="64" height="171" rx="18"/>${cats}${stars}</svg>`;
  }

  function jarLabel(jar, index) {
    const place = jar.cap === 1 ? '방석' : `기둥 ${index + 1}`;
    if (jar.done) return `${place}, ${COATS[jar.c[0]].name} 완성`;
    if (!jar.c.length) return `${place}, 비어 있음`;
    return `${place}, 위에서부터 ${jar.c.map((v) => (R.isBoxed(v) ? '상자' : (R.isAsleep(v) ? '잠든 ' : '') + COATS[R.colorOf(v)].name)).reverse().join(', ')}`;
  }

  const MOVING = /landed|merged|finished|woken|wrong/; // 한 번만 움직이는 표시. 기둥을 새로 만들어야 움직임이 처음부터 나온다.

  function render(view, marks) {
    if (!open) return;
    const shown = view || state;
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.jar : undefined;
    const guide = level === 1 && !view ? guideJar() : -1;
    const namesOf = (i) => {
      const names = ['jar'];
      if (shown[i].done) names.push('full');
      if (i === picked) names.push('picked');
      if (i === guide || (peeking && shown[i].c.some(R.isBoxed))) names.push('hint');
      if (marks && marks.landed === i) names.push('landed');
      if (marks && marks.merged === i) names.push('merged');
      if (marks && marks.finished === i) names.push('finished');
      if (marks && marks.woken && marks.woken.has(i)) names.push('woken');
      if (marks && marks.wrong === i) names.push('wrong');
      return names.join(' ');
    };
    // 그대로인 기둥은 다시 그리지 않는다. 빠르고, 눈 깜빡임도 끊기지 않는다.
    const old = new Map([...$('stage').querySelectorAll('.jar')].map((e) => [Number(e.dataset.jar), e]));
    const jars = [];
    const pads = [];
    shown.forEach((jar, i) => {
      const names = namesOf(i);
      const look = JSON.stringify(jar);
      let element = old.get(i);
      if (!element || element.look !== look || MOVING.test(names) || MOVING.test(element.className)) {
        element = document.createElement('button');
        element.type = 'button';
        element.dataset.jar = i;
        element.look = look;
        element.innerHTML = jarSvg(jar);
        element.setAttribute('aria-label', jarLabel(jar, i));
      }
      element.className = names;
      element.setAttribute('aria-pressed', i === picked);
      (jar.cap === 1 ? pads : jars).push(element);
    });
    const per = perRow(jars.length, pads.length > 0);
    const rows = [];
    for (let i = 0; i < jars.length; i += per) rows.push(['shelf', jars.slice(i, i + per)]);
    if (pads.length) rows.push(['cushions', pads]);
    layOut(rows);
    const stage = $('stage');
    stage.style.setProperty('--gap', `${gapOf(per)}px`);
    stage.style.setProperty('--jar', `${Math.max(40, Math.min(100, jarWidth(per, Math.ceil(jars.length / per), pads.length > 0)))}px`);
    if (focused !== undefined) {
      const again = $('stage').querySelector(`[data-jar="${focused}"]`);
      if (again) again.focus({ preventScroll: true });
    }

    $('title').textContent = `스테이지 ${level}`;
    $('hope').innerHTML = Windows.stamps(Player.pawsNow(saved, level, { undo: undone, cushion: laid })); // 지금 깨면 받을 도장
    $('undo-left').textContent = undos;
    $('cushion-left').textContent = cushions;
    $('undo').classList.toggle('is-off', !undos || !history.length);
    $('cushion').classList.toggle('is-off', !cushions && saved.coins < Shop.CUSHION_PRICE);
    const boxes = LEVELS[level - 1].jars.some((c) => c.some(R.isBoxed));
    $('peek').hidden = !boxes;
    $('peek-left').textContent = peeks;
    $('peek').classList.toggle('is-off', !peeks);
    $('peek').setAttribute('aria-pressed', peeking);
    for (const id of ['undo', 'cushion', 'restart']) $(id).classList.toggle('is-hint', !!help[id]);
  }

  // 자리가 그대로면 바뀐 기둥만 끼워 넣고, 줄이 달라졌으면 줄부터 새로 만든다
  function layOut(rows) {
    const stage = $('stage');
    const same = stage.children.length === rows.length && rows.every(([name, list], r) => stage.children[r].className === name && stage.children[r].children.length === list.length);
    if (!same) {
      stage.replaceChildren(...rows.map(([name, list]) => {
        const row = document.createElement('div');
        row.className = name;
        row.append(...list);
        return row;
      }));
      return;
    }
    rows.forEach(([, list], r) => list.forEach((element, i) => {
      const now = stage.children[r].children[i];
      if (now !== element) now.replaceWith(element);
    }));
  }

  // 한 줄에 몇 개씩 놓을지. 다섯 개까지는 한 줄이고, 더 많으면 한 줄과 두 줄 가운데 기둥이 커지는 쪽이다(눕힌 휴대폰에서만 한 줄이 된다).
  function perRow(count, pads) {
    const half = Math.ceil(count / 2);
    return count <= 5 || jarWidth(count, 1, pads) > jarWidth(half, 2, pads) ? count : half;
  }

  const gapOf = (per) => (per > 4 ? 0 : 5); // 기둥 그림에 이미 양옆 여백이 있다

  // 한 줄에 per개씩 rows줄을 놓을 때 기둥 하나의 너비
  function jarWidth(per, rows, pads) {
    const stage = $('stage');
    const wide = (stage.clientWidth - gapOf(per) * (per - 1)) / per;
    const room = stage.clientHeight - rows * 26 - 12;
    return Math.min(wide, room / (rows * (JAR_H / JAR_W) + (pads ? 64 / JAR_W : 0)));
  }

  const solve = (s) => R.solve(s, { limit: CHECK_LIMIT, powers: R.powersAt(level) });

  const say = (text) => { $('message').textContent = text; };
  const tip = () => TIPS[level] || '';
  // 지난 안내를 지운다. 막혔다는 안내는 풀릴 때까지 남긴다.
  function clearNote() {
    if (help.undo || help.cushion || help.restart) return;
    say(level === 1 || moves < 2 ? tip() : '');
  }

  // 스테이지 1에서만 다음에 누를 기둥을 알려 준다
  function guideJar() {
    if (R.isWon(state)) return -1;
    const answer = solve(state);
    if (!answer.path || !answer.path.length) return -1;
    const [from, to] = answer.path[0];
    if (picked < 0) return from;
    return picked === from ? to : -1;
  }

  // ---- 움직임 ----
  // 기둥 안에서 pieces번째 조각까지 찬 고양이의 왼쪽 위가 화면 어디인지
  function spotIn(jar, box, pieces) {
    const scale = box.width / JAR_W;
    return { x: box.left + 8 * scale, y: box.top + ((jar.cap === 1 ? 46 : FLOOR) - pieces * UNIT + 3) * scale };
  }

  const jarElement = (i) => $('stage').querySelector(`[data-jar="${i}"]`);

  // held는 손에서 놓은 자리. 없으면 기둥에서 뛰어오른다.
  function fly(before, from, to, count, held, done) {
    const source = jarElement(from);
    const target = jarElement(to);
    if (calm.matches || !source || !target || !source.animate) return done();
    const a = source.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const scale = a.width / JAR_W;
    const start = spotIn(before[from], a, before[from].c.length);
    const end = spotIn(before[to], b, before[to].c.length + count);
    const color = R.colorOf(before[from].c[before[from].c.length - 1]);
    if (held) {
      const above = Math.min(held.y, b.top - count * UNIT * 0.5 * scale);
      return glide(color, count, scale, [
        { transform: atHand(held, count, scale), easing: 'ease-out' },
        { transform: at(end.x, above, 0.88, 1.2), offset: 0.45, easing: 'ease-in' },
        { transform: at(end.x, end.y, 1, 1) },
      ], 260, done);
    }
    const rise = Math.min(a.top, b.top) - (count * UNIT * 0.5 + 6) * scale;
    glide(color, count, scale, [
      { transform: at(start.x, start.y - 15 * scale, 1, 1), easing: 'ease-out' },
      { transform: at(start.x, rise, 0.9, 1.1), offset: 0.3, easing: 'ease-in-out' },
      { transform: at(end.x, rise, 0.9, 1.1), offset: 0.65, easing: 'ease-in' },
      { transform: at(end.x, end.y, 1, 1) },
    ], 380, done);
  }

  const at = (x, y, sx, sy) => `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;

  // 손에서 막 놓인, 아직 길게 늘어난 모습
  function atHand(corner, len, scale) {
    const h = len * UNIT - 3;
    const long = heldHeight(len);
    return at(corner.x, corner.y + ((long - h) / 2) * scale, 0.95, long / h);
  }

  // 고양이 한 마리를 정해진 길로 움직이고, 끝나면 done을 부른다
  function glide(color, len, scale, frames, duration, done) {
    const h = len * UNIT - 3;
    const box = document.createElement('div');
    box.className = 'flying';
    box.innerHTML = `<svg width="${W * scale}" height="${h * scale}" viewBox="0 0 ${W} ${h}" style="overflow:visible;display:block" aria-hidden="true">${cat(color, len, 'happy')}</svg>`;
    document.body.append(box);
    box.firstChild.style.transformOrigin = '50% 50%';
    const motion = box.animate(frames, { duration });
    const finish = () => {
      if (finishFlight !== finish) return;
      finishFlight = null;
      motion.cancel();
      box.remove();
      done();
    };
    finishFlight = finish;
    motion.onfinish = finish;
  }

  // ---- 진행 ----
  const logOf = (n) => saved.log[n] || (saved.log[n] = { tries: 0, cleared: false, firstTry: false, moves: 0, undo: 0, cushion: 0, seconds: 0 });

  function keepGame() {
    saved.game = { level, state, history, undos, cushions, moves, peeks, gifted, helped, undone, laid };
    save();
  }

  // 들고 있거나 날아가는 고양이를 제자리에 두고 다음 일을 받는다
  function settle() {
    letGo();
    if (finishFlight) finishFlight();
  }

  function start(n, resume) {
    settle();
    clearTimeout(checkTimer);
    level = n;
    const fresh = { state: R.createState(LEVELS[n - 1].jars), history: [], undos: UNDOS, cushions: CUSHIONS, moves: 0, peeks: PEEKS, gifted: false, helped: false, undone: 0, laid: 0 };
    ({ state, history, undos, cushions, moves, peeks, gifted, helped, undone, laid } = { ...fresh, ...resume });
    peeking = false;
    picked = -1;
    deadMoves = 0;
    help = {};
    say(tip());
    keepGame();
    render();
    drawHelper();
  }

  const colorOnTop = (i) => R.colorOf(state[i].c[state[i].c.length - 1]);

  // quiet면 고를 때 울지 않는다. 방금 들면서 이미 울었을 때 쓴다.
  function press(i, quiet) {
    if (finishFlight) finishFlight();
    if (R.isWon(state)) return;
    const jar = state[i];
    if (peeking) return peekAt(i);
    if (picked < 0) {
      if (jar.done || !jar.c.length) return;
      if (!R.topRun(jar)) return refuseSleeper(i);
      picked = i;
      clearNote();
      if (!quiet) voice.meow(colorOnTop(i), { short: true });
      return render();
    }
    if (picked === i) {
      picked = -1;
      return render();
    }
    if (!R.pourCount(state, picked, i)) {
      // 옮길 수 있는 다른 고양이를 눌렀으면 고르기를 바꾼다
      if (R.topRun(jar)) {
        picked = i;
        clearNote();
        if (!quiet) voice.meow(colorOnTop(i), { short: true });
        return render();
      }
      return refusePour(i);
    }
    pourTo(i);
  }

  function refuseSleeper(i) {
    say('잠든 고양이예요. 치즈냥을 완성하면 깨어나요.');
    play(SOUNDS.wrong);
    render(null, { wrong: i });
  }

  function refusePour(i) {
    const jar = state[i];
    say(jar.done || jar.c.length >= jar.cap ? '그 기둥은 가득 찼어요.' : '같은 고양이 위에만 올릴 수 있어요.');
    play(SOUNDS.wrong);
    render(null, { wrong: i });
  }

  function pourTo(to, held) {
    clearTimeout(checkTimer);
    const from = picked;
    const before = state;
    const result = R.pour(before, from, to, { powers: R.powersAt(level) });
    if (result.power === R.CALICO && !gifted) {
      gifted = true;
      undos++;
      result.gift = true;
    }
    const record = logOf(level);
    if (!moves) {
      record.tries++;
      record.startedAt = record.startedAt || Date.now();
    }
    history.push(before);
    state = result.state;
    moves++;
    picked = -1;
    keepGame();

    const middle = R.cloneState(before);
    middle[from].c.length -= result.count;
    render(middle);
    play(SOUNDS.pour);
    fly(before, from, to, result.count, held, () => land(to, result));
  }

  // ---- 고양이 들기 ----
  // 누른 채 움직이거나 잠깐 누르고 있으면 들린다. 기둥 위에서 놓으면 붓고, 다른 곳에서 놓으면 제자리로 돌아간다.
  const HOLD_MS = 220;
  const SLOP = 7;

  function grabJar(event) {
    const jar = event.target.closest('[data-jar]');
    if (!jar || grab || event.button || !event.isPrimary) return;
    grab = { id: event.pointerId, jar: Number(jar.dataset.jar), x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, touch: event.pointerType !== 'mouse', moved: false, refused: false, cat: null };
    grab.timer = setTimeout(lift, HOLD_MS);
    // 들면서 기둥을 새로 그려도 손가락을 놓치지 않게 선반 전체가 움직임을 받는다
    $('stage').setPointerCapture(event.pointerId);
  }

  function lift() {
    clearTimeout(grab.timer);
    if (finishFlight) finishFlight();
    const i = grab.jar;
    const jar = state[i];
    if (peeking || R.isWon(state) || jar.done || !jar.c.length) return;
    const len = R.topRun(jar);
    if (!len) {
      // 잠든 고양이는 끌었을 때만 말해 준다. 가만히 누른 것은 손을 뗄 때 누르기로 처리한다.
      if (!grab.moved) return;
      grab.refused = true;
      return refuseSleeper(i);
    }
    picked = -1;
    clearNote();
    render();
    const element = jarElement(i);
    const box = element.getBoundingClientRect();
    const scale = box.width / JAR_W;
    const spot = spotIn(jar, box, jar.c.length);
    element.classList.add('lifted');
    document.body.classList.add('holding');
    grab.scale = scale;
    grab.height = heldHeight(len) * scale;
    grab.cat = holdCat({ color: colorOnTop(i), len, scale, x: spot.x + (W / 2) * scale, y: spot.y, calm: calm.matches });
    voice.meow(colorOnTop(i), { len });
    if (!calm.matches) sparkle('lift', spot.x, spot.y, scale, len);
    carry();
  }

  // 고양이 정수리의 높이. 마우스는 겨드랑이를 잡고, 손가락으로 들면 손에 가려지지 않게 고양이를 손끝 위로 올린다
  const headY = () => grab.y - (grab.touch ? grab.height + 34 * grab.scale : 46 * grab.scale);

  function carry() {
    grab.cat.follow(grab.x, headY());
    const over = jarUnderCat();
    state.forEach((_, i) => jarElement(i).classList.toggle('target', i === over && R.pourCount(state, grab.jar, i) > 0));
  }

  // 고양이 몸 한가운데에서 가장 가까운 기둥. 너무 멀면 -1
  function jarUnderCat() {
    const y = headY() + grab.height / 2;
    let best = -1;
    let least = 34;
    state.forEach((_, i) => {
      const r = jarElement(i).getBoundingClientRect();
      const far = Math.hypot(Math.max(r.left - grab.x, 0, grab.x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (far >= least) return;
      least = far;
      best = i;
    });
    return best;
  }

  function moveGrab(event) {
    if (!grab || event.pointerId !== grab.id || grab.refused) return;
    grab.x = event.clientX;
    grab.y = event.clientY;
    if (!grab.moved && Math.hypot(grab.x - grab.startX, grab.y - grab.startY) > SLOP) {
      grab.moved = true;
      if (!grab.cat) return lift();
    }
    if (grab.cat) carry();
  }

  function dropGrab(event) {
    if (!grab || event.pointerId !== grab.id) return;
    tappedAt = performance.now();
    const { jar: from, cat: held, moved, refused } = grab;
    if (!held || !moved) {
      letGo();
      if (!refused) press(from, !!held);
      return;
    }
    const to = jarUnderCat();
    const corner = held.corner();
    const { scale } = grab;
    letGo();
    if (to >= 0 && R.pourCount(state, from, to)) {
      picked = from;
      return pourTo(to, corner);
    }
    if (to >= 0 && to !== from) refusePour(to);
    returnCat(from, corner, scale);
  }

  // 손에서 놓는다. 고양이는 화면에서 원래 기둥에 다시 보인다.
  function letGo() {
    if (!grab) return;
    clearTimeout(grab.timer);
    if (grab.cat) {
      grab.cat.remove();
      document.body.classList.remove('holding');
      jarElement(grab.jar).classList.remove('lifted');
      $('stage').querySelectorAll('.target').forEach((e) => e.classList.remove('target'));
    }
    grab = null;
  }

  function returnCat(i, corner, scale) {
    const element = jarElement(i);
    if (calm.matches || !element.animate) return;
    const jar = state[i];
    const len = R.topRun(jar);
    const home = spotIn(jar, element.getBoundingClientRect(), jar.c.length);
    element.classList.add('lifted');
    glide(R.colorOf(jar.c[jar.c.length - 1]), len, scale, [
      { transform: atHand(corner, len, scale), easing: 'ease-in-out' },
      { transform: at(home.x, home.y, 1, 1) },
    ], 220, () => render(null, { landed: i }));
  }

  function land(to, result) {
    const marks = { landed: to };
    const top = groupsOf(state[to]).pop();
    const joined = top.len > result.count; // 같은 고양이를 만나 하나로 길어졌다
    if (joined) {
      marks.landed = -1;
      marks.merged = to;
    }
    if (!calm.matches) {
      const box = jarElement(to).getBoundingClientRect();
      const spot = spotIn(state[to], box, state[to].c.length);
      sparkle(joined ? 'join' : 'land', spot.x, spot.y, box.width / JAR_W, top.len);
    }
    if (result.opened.length) marks.woken = new Set(result.opened.map(([j]) => j));
    if (result.completed !== null) {
      marks.landed = marks.merged = -1;
      marks.finished = to;
      play(SOUNDS.done);
      const name = COATS[result.completed].name;
      const news = result.woke.length ? '잠든 고양이가 깨어났어요.'
        : result.power === R.BLACK && result.opened.length ? '상자가 모두 열렸어요.'
          : result.power === R.GRAY ? '방석이 하나 생겼어요.'
            : result.gift ? '되돌리기를 1번 더 받았어요.' : '';
      if (result.woke.length) marks.woken = new Set([...result.woke, ...result.opened].map(([j]) => j));
      if (news) play(SOUNDS.wake);
      say(`${name} 완성! ${news}`.trim());
    } else {
      say(level === 1 || moves < 2 ? tip() : '');
    }
    if (R.isWon(state)) {
      help = {};
      render(null, marks);
      return win();
    }
    render(null, marks);
    checkStuck(true);
  }

  // 풀 수 없게 됐는지 확인한다. 바로 말하지 않고, 더 할 것이 없거나 세 번 더 헤맸을 때 알려 준다.
  function checkStuck(moved) {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      if (grab) return checkStuck(moved);
      const lost = solve(state).solvable === false;
      deadMoves = !lost ? 0 : moved ? deadMoves + 1 : Math.max(1, deadMoves);
      const none = !R.usefulMoves(state).length;
      const wasHelping = Object.keys(help).length > 0;
      help = {};
      if (none || deadMoves > 3 || (lost && wasHelping)) {
        const alive = (s) => solve(s).solvable !== false;
        help.undo = undos > 0 && history.slice(-undos).some(alive);
        help.cushion = cushions > 0 && alive(R.addCushion(state));
        help.restart = !help.undo && !help.cushion;
        say(help.undo && help.cushion ? '길이 막혔어요. 되돌리거나 방석을 놓아 보세요.'
          : help.undo ? '길이 막혔어요. 되돌려 보세요.'
            : help.cushion ? '길이 막혔어요. 방석을 놓아 보세요.'
              : '길이 막혔어요. 다시 시작해 보세요.');
        render();
      } else if (wasHelping) {
        say('');
        render();
      }
    }, 320);
  }

  function undo() {
    settle();
    if (R.isWon(state)) return;
    if (!history.length) return say('아직 되돌릴 것이 없어요.');
    if (!undos) return say('되돌리기를 다 썼어요.');
    state = history.pop();
    undos--;
    picked = -1;
    logOf(level).undo++;
    undone++;
    keepGame();
    clearNote();
    play(SOUNDS.pick);
    render();
    checkStuck(false);
  }

  function cushion() {
    settle();
    if (R.isWon(state)) return;
    if (!cushions) return offerCushion();
    cushions--;
    layCushion();
  }

  // 두 번째 방석부터는 코인으로 산다
  function offerCushion() {
    const price = Shop.CUSHION_PRICE;
    if (saved.coins < price) return say(`방석을 더 놓으려면 ${price}코인이 필요해요. 지금은 ${saved.coins}코인이 있어요.`);
    $('ask-note').textContent = `방석을 하나 더 놓을까요? 지금은 ${saved.coins}코인이 있어요.`;
    $('ask-yes').innerHTML = `놓기 ${Ui.icon('coin')}${price}`;
    Ui.open($('ask'));
  }

  function layCushion() {
    state = R.addCushion(state);
    history = history.map(R.addCushion);
    picked = -1;
    logOf(level).cushion++;
    laid++;
    keepGame();
    play(SOUNDS.pick);
    say('방석에는 고양이 한 조각을 올려 둘 수 있어요.');
    help = {};
    render();
    checkStuck(false);
  }

  // ---- 상자 들추기 ----
  function peek() {
    settle();
    if (R.isWon(state)) return;
    if (!peeks) return say('상자는 한 판에 한 번만 들춰 볼 수 있어요.');
    if (!state.some((j) => j.c.some(R.isBoxed))) return say('들춰 볼 상자가 없어요.');
    peeking = !peeking;
    picked = -1;
    say(peeking ? '들춰 볼 상자가 있는 기둥을 누르세요.' : tip());
    render();
  }

  // 그 기둥에서 가장 위에 있는 상자를 연다
  function peekAt(i) {
    const p = state[i].c.findLastIndex(R.isBoxed);
    if (p < 0) return say('이 기둥에는 상자가 없어요. 다른 기둥을 누르세요.');
    peeking = false;
    peeks--;
    changeAll((s) => R.openAt(s, i, p));
    play(SOUNDS.wake);
    say(`상자 속에는 ${COATS[R.colorOf(state[i].c[p])].name}이 있었어요.`);
    render(null, { woken: new Set([i]) });
  }

  // 되돌려도 사라지지 않게 지난 상태까지 함께 바꾼다
  function changeAll(change) {
    state = change(state);
    history = history.map(change);
    keepGame();
  }

  // ---- 도우미 ----
  // 배부른 고양이는 한 번 도와준다. 사료를 먹이면 다시 도울 수 있다.
  const helpersOf = () => Object.keys(saved.cats).map((id) => Shop.CATS[id]).filter((c) => self.CatHelp[c.color]);
  const canHelp = () => level >= Shop.HELP_FROM && !helped && helpersOf().length > 0;

  function drawHelper() {
    const ready = canHelp();
    $('help-badge').hidden = !ready;
    $('call').disabled = !ready;
  }

  function openHelpers() {
    settle();
    if (!canHelp() || R.isWon(state)) return;
    $('helpers').innerHTML = helpersOf().map((c) => {
      const full = saved.cats[c.id].full;
      return `<li>${Home.pet(c, '')}<div><strong>${c.name}</strong><p>${self.CatHelp[c.color]}</p></div>${full
        ? `<button type="button" class="ui-btn is-main is-small" data-help="${c.id}">부르기</button>`
        : `<button type="button" class="ui-btn is-small${saved.food ? '' : ' is-off'}" data-feed="${c.id}" aria-label="${c.name}에게 사료 주기, 남은 사료 ${saved.food}개">${Ui.icon('food')}주기 <b class="ui-count">${saved.food}</b></button>`}</li>`;
    }).join('');
    if (!$('help').open) {
      $('help-note').textContent = '한 판에 한 마리만 도와줘요. 도와준 고양이는 배가 고파져요.';
      Ui.open($('help'));
    }
  }

  function callHelper(id) {
    const c = Shop.CATS[id];
    const nothing = (mark) => !state.some((j) => j.c.some(mark));
    if (c.color === R.CHEESE && nothing(R.isAsleep)) return void ($('help-note').textContent = '지금은 잠든 고양이가 없어요.');
    if (c.color === R.BLACK && nothing(R.isBoxed)) return void ($('help-note').textContent = '지금은 열 상자가 없어요.');
    helped = true;
    saved.cats[id].full = false;
    Ui.close($('help'));
    const woken = new Set();
    const mark = c.color === R.CHEESE ? R.isAsleep : R.isBoxed;
    if (c.color < R.GRAY) state.forEach((j, i) => { if (j.c.some(mark)) woken.add(i); });
    if (c.color === R.CHEESE) changeAll((s) => R.wakeAll(s));
    if (c.color === R.BLACK) changeAll((s) => R.openAll(s));
    if (c.color === R.GRAY) changeAll(R.addCushion);
    if (c.color === R.CALICO) undos++;
    keepGame();
    picked = -1;
    help = {};
    play(SOUNDS.wake);
    $('helper-cat').innerHTML = cat(c.color, 1, 'happy');
    say(`${c.name}의 도움! ${['잠든 고양이가 모두 깨어났어요.', '상자가 모두 열렸어요.', '방석이 하나 생겼어요.', '되돌리기를 1번 더 받았어요.'][c.color]}`);
    render(null, { woken });
    drawHelper();
    checkStuck(false);
  }

  // 다 풀었다. 기록하고 결과를 보여 주는 일은 flow.js가 맡는다.
  function win() {
    const { startedAt } = logOf(level);
    play(SOUNDS.win);
    flow.won({ stage: level, undo: undone, cushion: laid, moves, seconds: Math.round((Date.now() - (startedAt || Date.now())) / 1000) });
  }

  // ---- 열고 닫기 ----
  const Puzzle = {
    open({ stage, resume }) {
      open = true;
      $('app').hidden = $('room').hidden = false;
      start(stage, resume ? saved.game : undefined);
      Windows.focusOn($('app'), $('open-pause'));
    },
    close() {
      settle();
      clearTimeout(checkTimer);
      open = false;
      $('app').hidden = $('room').hidden = true;
    },
  };

  async function pause() {
    settle();
    if (R.isWon(state)) return;
    const pick = await Windows.pause();
    if (pick === 'retry') start(level);
    if (pick === 'home') flow.home();
  }

  // ---- 연결 ----
  $('stage').addEventListener('pointerdown', grabJar);
  addEventListener('pointermove', moveGrab);
  addEventListener('pointerup', dropGrab);
  addEventListener('pointercancel', (event) => { if (grab && event.pointerId === grab.id) letGo(); });
  $('stage').addEventListener('contextmenu', (event) => event.preventDefault());
  // 손가락과 마우스는 위에서 처리했으므로, 여기서는 키보드와 보조 기기의 누르기만 받는다
  $('stage').addEventListener('click', (event) => {
    if (event.detail && performance.now() - tappedAt < 400) return;
    const jar = event.target.closest('[data-jar]');
    if (jar) press(Number(jar.dataset.jar));
  });
  $('undo').addEventListener('click', undo);
  $('cushion').addEventListener('click', cushion);
  $('peek').addEventListener('click', peek);
  $('call').addEventListener('click', openHelpers);
  $('helpers').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.help) return callHelper(Number(button.dataset.help));
    if (!Shop.feed(saved, Number(button.dataset.feed))) return void ($('help-note').textContent = '사료가 없어요. 카페의 고양이 목록에서 살 수 있어요.');
    save();
    play(SOUNDS.done);
    openHelpers();
    $('help-note').textContent = '냠냠! 이제 도와줄 수 있어요.';
  });
  $('ask-yes').addEventListener('click', () => {
    Ui.close($('ask'));
    if (Shop.pay(saved, Shop.CUSHION_PRICE)) layCushion();
  });
  $('restart').addEventListener('click', () => { if (!R.isWon(state)) start(level); });
  $('open-pause').addEventListener('click', pause);
  // Esc는 하던 것을 한 단계씩 그만둔다: 들고 있던 고양이, 들추기, 고른 고양이, 그다음에는 잠깐 멈춤
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !open || document.querySelector('dialog[open]')) return;
    event.preventDefault(); // 이 Esc가 방금 연 멈춤 창까지 닫지 않게 한다
    if (grab) letGo();
    else if (peeking) peek();
    else if (picked >= 0) {
      picked = -1;
      render();
    } else pause();
  });
  const resized = new ResizeObserver(() => { if (!finishFlight && !(grab && grab.cat)) render(); });
  resized.observe($('app'));

  // ---- 화면 잇기 ----
  const { TitleView, MapView, LevelView, ResultView, CafeView } = self;
  const flow = self.CatFlow.create({
    saved, save,
    cover: (swap) => { play([[330, 190, 0.1, 0.1]]); return self.cover(swap); },
    screens: { title: TitleView, home: Home, map: MapView, play: Puzzle },
    windows: { notice: LevelView.notice, story: CafeView.tell, ready: Windows.ready, result: ResultView.show, levelUp: LevelView.up },
  });
  CafeView.init({ voice });
  Windows.init({ saved, save, play, onChange: Home.refresh });
  LevelView.init({ saved, play });
  ResultView.init({ play });
  Home.init({ saved, save, voice, flow });
  MapView.init({ saved, play, onPick: flow.pick, onBack: flow.home });
  TitleView.init({ saved, onStart: flow.enter });
  $('helper-cat').innerHTML = cat(0, 1, '');
  flow.start();

  // 타이틀이 보이는 동안 카페 그림을 받아 둔다. 타이틀 그림이 먼저 뜨게 조금 기다린다.
  Promise.race([new Promise((done) => addEventListener('load', done)), self.wait(2500)]).then(() => self.StoreView.load(TitleView.progress));

  self.CatArt.loadImages().then((found) => {
    if (!found) return;
    settle();
    $('helper-cat').innerHTML = cat(0, 1, '');
    $('stage').replaceChildren();
    render();
  });
}
