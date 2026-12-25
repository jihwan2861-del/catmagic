// 매장에서 사는 손님과 고양이의 규칙. 화면 코드는 없다. 시간은 step(dt)으로, 난수는 random으로 밖에서 받는다.
//
// 서로 부딪히거나 멈춰 버리지 않게 하는 약속
// - 바닥의 한 칸에는 한 명만 있다(own). 걸을 때는 지금 칸과 다음 칸을 함께 차지한다.
// - 멈춰 설 칸은 미리 정해 둔다(goal). 그래서 둘이 같은 칸에 서지 않는다. 의자와 고양이 자리도 미리 정해 둔다(taken).
// - 서로의 칸으로 가려고 마주치면 조금씩 비키며 동시에 자리를 바꾼다.
// - 가만히 있는 이가 길을 막으면 돌아가고, 고양이는 비켜 주고, 그래도 안 되면 옆으로 비집고 지나간다. 그래서 영영 기다리는 일이 없다.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./floor.js') : root.CafeFloor);
  if (node) module.exports = api;
  else root.CafeLifeRules = api;
})(typeof self !== 'undefined' ? self : this, function (F) {
  const CROWD = 8; // 한 번에 매장에 있는 손님 수
  const crowdOf = ({ w, d }) => CROWD + Math.floor((w + d - 24) / 4); // 매장을 한 번 넓힐 때마다 한 명씩 더 들어온다
  const LINE = 4; // 줄을 서는 칸 수
  const LOOKS = 12; // 손님의 생김새 수
  const FOODS = ['coffee', 'cake', 'pudding', 'soda', 'pancake'];
  const PASS = 0.28; // 마주쳤을 때 저마다 옆으로 비키는 거리(칸)
  const SQUEEZE = 0.32; // 가만히 있는 이의 옆을 비집고 지나갈 때의 거리
  const PATIENT = 1.6; // 이만큼(초) 길이 막히면 비집고 지나간다

  // 고양이의 성격. 번호를 4로 나눈 나머지로 정한다. 숫자는 그 일을 얼마나 자주 하는지다.
  const TEMPERS = [
    { name: '사람을 좋아하는 고양이', pace: 1, beside: 3.2, greet: 3, nap: 0.8 },
    { name: '장난꾸러기', pace: 1.3, stroll: 1.5, play: 2.8, scratch: 2.2, nap: 0.5, look: 0.7 },
    { name: '잠꾸러기', pace: 0.85, nap: 2.6, stroll: 0.6, play: 0.4, scratch: 0.5, greet: 0.4, beside: 0.7 },
    { name: '느긋한 고양이', pace: 0.95, perch: 2.4, look: 1.7, eat: 1.4, play: 0.8 },
  ];

  const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
  const middle = ([x, y]) => [x + 0.5, y + 0.5];
  const mix = (a, b, k) => a + (b - a) * k;
  const limit = (v, min, max) => Math.max(min, Math.min(max, v));
  const toward = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 90 : 270) : dy > 0 ? 180 : 0);

  // tell(일)은 화면이 알아야 할 일을 알린다: enter, order, serve, pay, joy, sad, greet, land, wake
  function create({ store, cats: names = [], open = () => true, random = Math.random, tell = () => {}, seated = 0 }) {
    const any = (list) => list[Math.floor(random() * list.length)];
    const between = (a, b) => mix(a, b, random());
    const guests = [];
    const cats = [];
    const line = []; // 줄을 선 손님. 맨 앞이 주문하는 손님이다
    const own = new Map();
    const goal = new Map();
    const taken = new Map();
    let world = null;
    let now = 0;
    let count = 0;
    let arrive = between(1.5, 3);

    // ---- 매장 살펴보기 ----
    const key = ([x, y]) => (y + 1) * (store.w + 2) + x + 1; // 문 밖(x = -1)도 한 칸으로 센다
    const outside = () => [-1, store.door];
    const near = ([x, y]) => F.SIDES.map(([dx, dy]) => [x + dx, y + dy]);

    // 막히면 매장이 둘로 나뉘는 좁은 길목. 한 붓으로 훑으며, 그 칸을 거치지 않고는 먼저 온 곳으로 돌아갈 수 없는 데가 있는지 본다.
    function narrows({ has, list }) {
      const order = new Map(); // 칸 → 몇 번째로 왔는지
      const tight = [];
      function visit(cell, from) { // 여기서부터 더 가서 닿을 수 있는, 가장 먼저 온 칸의 번호를 돌려준다
        const at = order.size + 1;
        order.set(key(cell), at);
        let least = at;
        let cut = from ? 0 : -1; // 처음 칸은 갈래가 둘일 때 길목이다
        for (const next of near(cell)) {
          if (!has(...next) || same(next, from)) continue;
          const seen = order.get(key(next));
          const back = seen || visit(next, cell);
          if (!seen && back >= at) cut++;
          least = Math.min(least, back);
        }
        if (cut > 0) tight.push(cell);
        return least;
      }
      if (list.length) visit(list[0], null);
      return tight;
    }

    function survey() {
      const map = F.mapOf(store);
      const door = F.doorOf(store);
      const reach = F.reach(map, door);
      const desk = F.desk(store);
      const seats = F.seats(store).filter((s) => s.gates.length);
      // floor: 바닥에서 쓰는 자리(방석, 러그, 밥그릇 앞). 나머지는 뛰어오른다.
      const spots = F.catSpots(store).filter((s) => s.gates.length).map((s) => ({ ...s, floor: s.out || !!F.kindOf(s.thing).flat, cell: s.gates[0] }));
      const tight = narrows(reach);
      const way = [door, [1, store.door]];
      const only = seats.filter((s) => s.gates.length === 1).map((s) => s.gates[0]);
      // 줄은 계산대 앞에서 문 쪽으로 이어진다. 의자 앞과 좁은 길목은 되도록 비운다.
      const clear = new Set([...tight, ...only].map(key));
      const queue = desk && reach.has(...desk.order.cell) ? F.path(map, desk.order.cell, door, (x, y) => (clear.has(key([x, y])) ? 2 : 0)) || [] : [];
      const row = queue.filter((c, i) => !i || !way.some((w) => same(w, c))).slice(0, LINE);
      // 고양이가 스스로 쉬지 않는 칸: 문 앞, 줄, 의자에 오르는 칸, 좁은 길목, 다른 자리
      const quiet = new Set([...way, ...row, ...only, ...tight, ...spots.filter((s) => s.floor).map((s) => s.cell)].map(key));
      let rest = reach.list.filter((c) => !quiet.has(key(c)));
      if (!rest.length) rest = reach.list.filter((c) => !same(c, door) && !same(c, row[0]));
      world = { map, door, reach, desk, seats, spots, row, rest, crowd: Math.min(crowdOf(store), seats.length + 2) };
    }

    // ---- 자리 차지하기 ----
    const busy = (cell, a) => [own, goal].some((m) => m.has(key(cell)) && m.get(key(cell)) !== a);

    function aim(a, cell) {
      if (a.goal && goal.get(key(a.goal)) === a) goal.delete(key(a.goal));
      a.goal = cell;
      if (cell) goal.set(key(cell), a);
    }
    function offFloor(a) {
      for (const cell of [a.cell, a.to]) if (cell && own.get(key(cell)) === a) own.delete(key(cell));
      aim(a, null);
      Object.assign(a, { cell: null, to: null, way: [], part: 0, ghost: false, off: [0, 0], next: [0, 0], stuck: 0 });
    }
    function onFloor(a, cell) {
      offFloor(a);
      own.set(key(cell), a);
      aim(a, cell);
      const [x, y] = middle(cell);
      Object.assign(a, { cell, x, y, z: 0 });
    }
    function take(a, spot) {
      if (a.spot && taken.get(a.spot.key) === a) taken.delete(a.spot.key);
      a.spot = spot;
      if (spot) taken.set(spot.key, a);
    }
    const nearest = (x, y, a) => F.near(world.map, x, y, (p, q) => world.reach.has(p, q) && !busy([p, q], a));

    // ---- 걷기 ----
    // cells 가운데 가장 가까운 칸으로 가는 길을 정한다. through면 서지 않고 지나갈 칸이다. 갈 수 없으면 거짓
    function head(a, cells, through = false) {
      const ends = through ? cells : cells.filter((c) => !goal.has(key(c)) || goal.get(key(c)) === a);
      if (!ends.length) return false;
      const from = a.to || a.cell;
      const inside = from[0] < 0 ? world.door : from;
      const toll = (x, y) => {
        const who = own.get(key([x, y]));
        const queue = a.kind === 'guest' && a.state === 'line' ? 0 : world.row.some((c) => c[0] === x && c[1] === y) ? 1.5 : 0;
        return queue + (!who || who === a ? 0 : who.to || who.way.length ? 0.6 : 9);
      };
      const way = F.path(world.map, inside, ends, toll);
      if (!way) return false;
      a.way = from === inside ? way.slice(1) : way;
      a.ends = [cells, through];
      aim(a, through ? null : way[way.length - 1]);
      return true;
    }

    function go(a, ghost, bump = 0) {
      a.to = a.way.shift();
      const [dx, dy] = [a.to[0] - a.cell[0], a.to[1] - a.cell[1]];
      if (!ghost) own.set(key(a.to), a);
      Object.assign(a, { part: 0, stuck: 0, ghost, bump, right: [-dy, dx], face: toward(dx, dy), off: a.next, next: ghost ? [-dy * SQUEEZE, dx * SQUEEZE] : [0, 0] });
      return true;
    }

    // 다음 칸으로 들어간다. 막혀 있으면 기다리거나, 돌아가거나, 비집고 지나간다.
    function enter(a, dt) {
      const who = own.get(key(a.way[0]));
      if (!who || who === a) return go(a, false);
      const ring = [a];
      for (let b = who; b && b.way.length && !b.to && !b.hop && !(b.pause > 0); b = own.get(key(b.way[0]))) {
        if (b === a) { // 서로의 칸으로 가려는 사이다. 다 함께 한 칸씩 움직인다
          for (const c of ring) {
            go(c, false, ring.length === 2 ? PASS : 0);
            if (c.kind === 'cat' && ring.length > 2) c.part = -0.35; // 앞사람이 나간 뒤에 뛴다
          }
          return true;
        }
        if (ring.includes(b)) break;
        ring.push(b);
      }
      const still = !who.to && !who.way.length && !who.hop;
      if (!a.stuck && a.tries < 4 && (still || a.tries)) {
        a.tries++;
        head(a, ...a.ends);
      }
      a.stuck += dt;
      if (still && who.kind === 'cat' && a.stuck > 0.25) shoo(who, a);
      return a.stuck > PATIENT && a.way.length > 1 ? go(a, true) : false;
    }

    // 정해 둔 길을 걷는다. 다 왔으면 참
    function walk(a, dt) {
      for (;;) {
        if (!a.to && (!a.way.length || !(dt > 0) || !enter(a, dt))) return !a.to && !a.way.length;
        const need = (1 - a.part) / a.pace;
        a.part = dt < need ? a.part + dt * a.pace : 1;
        const k = a.kind === 'cat' ? limit((a.part - 0.16) / 0.66, 0, 1) : a.part; // 고양이는 웅크렸다가 폴짝 뛴다
        const [x0, y0] = middle(a.cell);
        const [x1, y1] = middle(a.to);
        const side = a.bump * Math.min(1, 1.8 * Math.sin(Math.PI * k)); // 일찍 비켜서 늦게 돌아온다
        a.x = mix(x0 + a.off[0], x1 + a.next[0], k) + a.right[0] * side;
        a.y = mix(y0 + a.off[1], y1 + a.next[1], k) + a.right[1] * side;
        if (dt < need) return false;
        dt -= need;
        if (own.get(key(a.cell)) === a) own.delete(key(a.cell));
        Object.assign(a, { cell: a.to, to: null, part: 0, off: a.next });
        if (a.kind === 'cat' && a.pause > 0) return false;
      }
    }

    // 의자나 가구(spot)로 올라가거나 바닥으로 내려온다
    function leap(a, spot, [x, y, z], time, high, then) {
      a.hop = { spot, up: a.spot === spot, from: [a.x, a.y, a.z], to: [x, y, z], part: 0, time, high, then };
      const [dx, dy] = [x - a.x, y - a.y];
      if (Math.hypot(dx, dy) > 0.2) a.face = toward(dx, dy);
    }
    function leaping(a, dt) {
      const { from, to, time, high, then } = a.hop;
      const k = (a.hop.part = Math.min(1, a.hop.part + dt / time));
      a.x = mix(from[0], to[0], k);
      a.y = mix(from[1], to[1], k);
      a.z = mix(from[2], to[2], k) + high * 4 * k * (1 - k);
      if (k < 1) return;
      a.hop = null;
      then();
    }

    // 가구에서 내려올 칸으로 뛰어내린다. 내려올 곳이 모두 막혀 있으면 고양이를 비키게 하고, 그래도 안 되면 옆으로 내려온다.
    function climbDown(a, dt, then) {
      const { gates } = a.spot;
      let cell = gates.filter((g) => !busy(g, a)).sort((p, q) => Math.hypot(p[0] + 0.5 - a.x, p[1] + 0.5 - a.y) - Math.hypot(q[0] + 0.5 - a.x, q[1] + 0.5 - a.y))[0];
      if (!cell) {
        a.stuck += dt;
        for (const g of gates) { const who = own.get(key(g)); if (who && who.kind === 'cat') shoo(who, a); }
        if (a.stuck < PATIENT) return;
        cell = a.kind === 'guest' ? gates[0] : nearest(a.x, a.y, a);
        if (!cell) return;
      }
      const ghost = busy(cell, a);
      const { spot, z: height } = a;
      take(a, null);
      a.stuck = 0;
      a.cell = cell;
      a.ghost = ghost;
      a.next = ghost ? [SQUEEZE, 0] : [0, 0];
      if (!ghost) { own.set(key(cell), a); aim(a, cell); }
      const [x, y] = middle(cell);
      leap(a, spot, [x + a.next[0], y, 0], a.kind === 'cat' ? 0.4 + height * 0.1 : 0.4, a.kind === 'cat' ? 0.25 : 0.08, then);
    }

    // ---- 손님 ----
    function newGuest() {
      const seen = guests.map((g) => g.look);
      const free = Array.from({ length: LOOKS }, (_, i) => i).filter((i) => !seen.includes(i));
      const [x, y] = middle(outside());
      return {
        kind: 'guest', n: ++count, look: any(free), food: any(FOODS), x, y, z: 0, face: 90, pace: between(1.35, 1.65),
        state: 'line', mood: '', glad: 0, joy: 0, friends: [], wait: 0, time: 0, bag: false, paid: 0,
        cell: null, to: null, way: [], part: 0, ghost: false, off: [0, 0], next: [0, 0], right: [0, 0], bump: 0, stuck: 0, tries: 0, goal: null, spot: null, hop: null,
      };
    }

    function come(dt) {
      if (!open() || !world.row.length) return;
      arrive -= dt;
      if (arrive > 0) return;
      arrive = 1;
      if (guests.length >= world.crowd || line.length >= world.row.length || own.has(key(outside()))) return;
      const g = newGuest();
      g.cell = outside();
      own.set(key(g.cell), g);
      guests.push(g);
      line.push(g);
      const busy = limit((world.seats.length - 2) / 8, 0, crowdOf(store) / CROWD); // 자리가 많을수록 자주 온다. 넓은 매장에서는 더 자주 온다
      arrive = (mix(25, 12, Math.min(busy, 1)) / Math.max(busy, 1)) * between(0.4, 1.6); // 들쭉날쭉 와서 가끔 줄이 생긴다
      tell({ type: 'enter', guest: g });
      welcome();
    }

    const leaveLine = (g) => { if (line.includes(g)) line.splice(line.indexOf(g), 1); };
    function leave(g, mood = '') {
      leaveLine(g);
      Object.assign(g, { state: 'leave', mood, tries: 0 });
      if (mood === 'sad') { g.pace = 1.1; tell({ type: 'sad', guest: g }); }
      if (head(g, [world.door], true)) g.way.push(outside());
    }
    function pay(g, amount) {
      g.paid = amount;
      tell({ type: 'pay', guest: g, amount });
    }
    // 앉을 자리를 골라 걸어간다. 자리가 없으면 거짓
    function sitDown(g) {
      const free = world.seats.filter((s) => !taken.has(s.key));
      while (free.length) {
        const [seat] = free.splice(Math.floor(random() * free.length), 1);
        g.state = 'seat';
        g.tries = 0;
        if (!head(g, seat.gates)) {
          for (const c of seat.gates) { const who = goal.get(key(c)); if (who && who.kind === 'cat') shoo(who, g); }
          if (!head(g, seat.gates)) continue;
        }
        take(g, seat);
        return true;
      }
      return false;
    }
    function takeOut(g) {
      g.bag = true;
      pay(g, 1);
      leave(g);
    }

    // 고양이와 놀아 기분이 좋아진다. 고양이가 스스로 오면 한 번, 손으로 데려다주면(by가 hand) 한 번 더 값을 보탠다.
    function please(g, cat, by) {
      g.glad = 2.4;
      if (g.mood === 'sad') g.mood = '';
      if (g.friends.includes(by)) return;
      g.friends.push(by);
      g.joy++;
      tell({ type: 'joy', guest: g, cat, by });
    }

    function stepGuest(g, dt) {
      g.glad = Math.max(0, g.glad - dt);
      if (g.hop) return leaping(g, dt);
      if (g.state === 'line') {
        const i = line.indexOf(g);
        const cell = world.row[i];
        if (!cell) return leave(g);
        if (!same(g.goal, cell) && !head(g, [cell])) return walk(g, dt); // 앞사람이 아직 비키지 않았다
        const there = walk(g, dt);
        g.wait += dt;
        if (g.wait > 34) return leave(g, 'sad');
        if (!there) return;
        const ahead = i ? world.row[i - 1] : null;
        g.face = ahead ? toward(ahead[0] - cell[0], ahead[1] - cell[1]) : world.desk.order.face;
        if (i) return;
        Object.assign(g, { state: 'order', time: between(3.5, 5) });
        tell({ type: 'order', guest: g });
      } else if (g.state === 'order') {
        if ((g.time -= dt) > 0) return;
        leaveLine(g);
        if (sitDown(g)) tell({ type: 'serve', guest: g });
        else takeOut(g);
      } else if (g.state === 'seat') {
        if (!walk(g, dt)) return;
        const { x, y, z, face } = g.spot;
        offFloor(g);
        leap(g, g.spot, [x, y, z], 0.42, 0.1, () => Object.assign(g, { state: 'eat', face, time: g.time > 0 ? g.time : between(26, 46) }));
      } else if (g.state === 'eat') {
        if ((g.time -= dt) > 0) return;
        pay(g, 1 + g.joy);
        Object.assign(g, { state: 'up', time: 1.1, glad: 1.1 });
      } else if (g.state === 'up') {
        if ((g.time -= dt) <= 0) climbDown(g, dt, () => leave(g));
      } else if (g.state === 'leave') {
        if (!g.way.length && !g.to && g.cell[0] >= 0 && !(head(g, [world.door], true) && g.way.push(outside()))) return;
        if (!walk(g, dt)) return;
        offFloor(g);
        g.gone = true;
      }
    }

    // ---- 고양이 ----
    function newCat({ id }) {
      const temper = TEMPERS[id % TEMPERS.length];
      return {
        kind: 'cat', id, temper, x: 0, y: 0, z: 0, face: any([180, 90]), pace: 1.9 * temper.pace,
        state: 'rest', act: 'sit', time: between(1, 5), glance: between(1, 3), woke: now - between(0, 60), last: '', plan: null, pause: 0,
        cell: null, to: null, way: [], part: 0, ghost: false, off: [0, 0], next: [0, 0], right: [0, 0], bump: 0, stuck: 0, tries: 0, goal: null, spot: null, hop: null, up: false,
      };
    }
    const usable = (s, c) => !taken.has(s.key) && (s.floor ? !busy(s.cell, c) : s.gates.some((g) => !busy(g, c)));

    // 그 자리에 바로 앉힌다(처음과, 손으로 내려놓을 때)
    function put(c, spot) {
      offFloor(c);
      take(c, spot);
      if (spot.floor) onFloor(c, spot.cell);
      Object.assign(c, { x: spot.x, y: spot.y, z: spot.z, face: spot.face, up: !spot.floor, hop: null });
      settle(c, spot.act);
    }
    const TIMES = { nap: [18, 42], sit: [9, 20], play: [6, 11], scratch: [4, 7], eat: [5, 8] };
    function settle(c, act, time = between(...TIMES[act])) {
      Object.assign(c, { state: 'rest', act, time: act === 'nap' ? time * (c.temper.nap > 2 ? 1.5 : 1) : time, glance: between(1.5, 4), home: c.face });
    }

    // 할 일 하나를 시작한다. 할 수 없으면 거짓
    const DEEDS = {
      stroll: (c) => {
        const cells = Array.from({ length: 6 }, () => any(world.rest)).filter((cell) => cell && !busy(cell, c));
        return cells.length > 0 && { cells: [any(cells)], act: 'sit', time: between(2, 7) };
      },
      look: (c) => !c.up && { stay: true, act: 'sit', time: between(3, 8) },
      nap: (c, spots) => {
        const s = any(spots('nap'));
        if (s) return { spot: s };
        const cell = world.spots.some((p) => p.act === 'nap') ? null : any(world.rest); // 쉴 가구가 없으면 바닥에서 잔다
        return !!cell && !busy(cell, c) && { cells: [cell], act: 'nap', time: between(10, 20) };
      },
      perch: (c, spots) => spots('sit').length > 0 && { spot: any(spots('sit')) },
      play: (c, spots) => spots('play').length > 0 && { spot: any(spots('play')) },
      scratch: (c, spots) => spots('scratch').length > 0 && { spot: any(spots('scratch')) },
      eat: (c, spots) => spots('eat').length > 0 && { spot: any(spots('eat')) },
      beside: (c, spots) => {
        const g = any(guests.filter((o) => o.state === 'eat' && o.time > 7 && !cats.some((d) => d.plan && d.plan.guest === o)));
        if (!g) return false;
        const sofa = ['nap', 'sit'].flatMap(spots).find((s) => s.thing === g.spot.thing);
        if (sofa) return { spot: sofa, act: 'sit', guest: g, time: between(12, 24) };
        const cells = world.rest.filter((cell) => !busy(cell, c) && Math.hypot(cell[0] + 0.5 - g.x, cell[1] + 0.5 - g.y) < 1.5);
        return cells.length > 0 && { cells, act: 'sit', guest: g, time: between(12, 24) };
      },
    };
    const OFTEN = { stroll: 2.6, look: 1.2, nap: 2, perch: 1.2, play: 1.5, scratch: 1, eat: 0.8, beside: 1.7 };

    function decide(c) {
      const spots = (act) => world.spots.filter((s) => s.act === act && usable(s, c));
      const tired = limit((now - c.woke) / 50, 0.1, 1.5);
      const odds = Object.keys(DEEDS).map((k) => [k, OFTEN[k] * (c.temper[k] ?? 1) * (k === 'nap' ? tired : 1) * (k === c.last ? 0.35 : 1) * (k === 'eat' && c.hungry ? 3 : 1)]);
      while (odds.length) {
        let dice = random() * odds.reduce((sum, [, w]) => sum + w, 0);
        const i = Math.max(0, odds.findIndex(([, w]) => (dice -= w) <= 0));
        const [[deed]] = odds.splice(i, 1);
        const plan = DEEDS[deed](c, spots);
        if (plan) return begin(c, { ...plan, deed });
      }
      settle(c, 'sit', between(1, 3));
    }

    // 정한 일을 하러 간다. 높은 곳에 있으면 먼저 내려온다.
    function begin(c, plan) {
      if (c.act === 'nap') c.woke = now;
      c.last = plan.deed || '';
      if (plan.stay) return settle(c, plan.act, plan.time);
      Object.assign(c, { plan, tries: 0, state: c.up ? 'down' : 'go', act: 'sit' });
      if (c.up) return;
      take(c, null);
      c.z = 0;
      set(c);
    }
    function set(c) {
      const { spot, cells } = c.plan;
      if (spot && usable(spot, c)) taken.set(spot.key, c);
      c.state = 'go';
      const ends = cells || (!spot || taken.get(spot.key) !== c ? [] : spot.floor ? [spot.cell] : spot.gates);
      if (head(c, ends)) return;
      giveUp(c);
    }
    function giveUp(c) {
      const { spot } = c.plan || {};
      if (spot && taken.get(spot.key) === c && c.spot !== spot) taken.delete(spot.key);
      c.plan = null;
      c.way = [];
      if (c.cell && !c.to && !same(c.goal, c.cell) && !goal.has(key(c.cell))) aim(c, c.cell);
      if (c.cell && !c.to && c.goal && same(c.goal, c.cell)) return settle(c, 'sit', between(1, 3));
      wander(c); // 지나던 칸이라 여기에는 설 수 없다
    }
    // 가까운 빈칸으로 비켜 앉는다
    function wander(c) {
      const from = c.to || c.cell;
      const cell = nearest(from[0] + 0.5, from[1] + 0.5, c);
      Object.assign(c, { plan: { cells: [cell || from], act: 'sit', time: between(1.5, 4) }, state: 'go', act: 'sit' });
      if (cell) head(c, [cell]);
    }

    function reached(c) {
      const { plan } = c;
      if (plan.spot && !plan.spot.floor) {
        const { spot } = plan;
        offFloor(c);
        c.spot = spot;
        const rise = Math.max(0, spot.z);
        return leap(c, spot, [spot.x, spot.y, spot.z], 0.42 + rise * 0.12, 0.3 + rise * 0.12, () => {
          Object.assign(c, { up: true, face: spot.face });
          there(c, plan, spot);
        });
      }
      if (plan.spot) {
        c.spot = plan.spot;
        c.z = plan.spot.z;
        c.face = plan.spot.face;
      }
      return there(c, plan, plan.spot);
    }
    function there(c, plan, spot) {
      settle(c, plan.act || spot.act, plan.time);
      const g = plan.guest;
      if (!g || g.gone) return;
      if (g.state === 'eat') please(g, c, 'cat');
      if (!spot) c.face = c.home = toward(g.x - c.x, g.y - c.y);
    }

    // 길을 비켜 준다. 옆에 빈칸이 없으면 지나가려는 이와 자리를 바꾼다.
    function shoo(c, by) {
      if (c.state !== 'rest' || c.act !== 'sit' || c.up || c.to || c.pause > 0) return;
      const free = near(c.cell).filter((n) => world.reach.has(...n) && !busy(n, c));
      const aside = free.filter((n) => !by.way.some((w) => same(w, n)));
      const cell = any(aside.length ? aside : free) || (by.cell && world.reach.has(...by.cell) && [undefined, by, c].includes(goal.get(key(by.cell))) && !same(by.goal, by.cell) ? by.cell : null);
      if (!cell) return;
      take(c, null);
      Object.assign(c, { plan: { cells: [cell], act: 'sit', time: between(2, 5) }, state: 'go', way: [cell], ends: [[cell], false], tries: 4, z: 0 });
      aim(c, cell);
    }

    // 손님이 오면 가까이서 놀던 고양이가 문으로 마중을 나간다
    function welcome() {
      const [x, y] = middle(world.door);
      const cells = world.rest.filter((c) => Math.hypot(c[0] + 0.5 - x, c[1] + 0.5 - y) < 3.2);
      const idle = cats.filter((c) => c.state === 'rest' && c.act === 'sit' && !c.up && !(c.pause > 0) && random() < 0.28 * (c.temper.greet ?? 1));
      const c = idle.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      const free = c && cells.filter((cell) => !busy(cell, c));
      if (free && free.length) begin(c, { deed: 'greet', cells: free, act: 'sit', time: between(4, 7), greet: true });
    }

    function stepCat(c, dt) {
      if (c.state === 'held') return;
      if (c.state === 'away') { // 앉을 칸이 없어서 숨어 있다. 자리가 나면 나온다
        const cell = any(world.rest.filter((n) => !busy(n, c)));
        if (cell) { onFloor(c, cell); settle(c, 'sit', between(2, 5)); }
        return;
      }
      if (c.hop) return leaping(c, dt);
      if (c.pause > 0 && !c.to) { c.pause -= dt; return; }
      if (c.state === 'rest') {
        c.time -= dt;
        c.glance -= dt;
        if (c.act === 'sit' && c.glance <= 0) { // 두리번거린다
          c.face = c.face !== c.home && random() < 0.6 ? c.home : any([180, 90]);
          c.glance = between(1.5, 4);
        }
        if (c.plan && c.plan.greet && !c.plan.met) {
          const g = guests.find((o) => o.state !== 'leave' && o.x > 0 && Math.hypot(o.x - c.x, o.y - c.y) < 2.4);
          c.face = toward(-c.x, store.door + 0.5 - c.y);
          if (g) { c.plan.met = true; g.glad = 1.6; tell({ type: 'greet', cat: c, guest: g }); }
        }
        if (c.plan && c.plan.guest && c.plan.guest.state !== 'eat') c.time = Math.min(c.time, 1.5);
        if (c.time <= 0) decide(c);
      } else if (c.state === 'down') {
        climbDown(c, dt, () => { c.up = false; set(c); });
      } else if (walk(c, dt)) reached(c);
    }

    // ---- 손으로 들고 놓기 ----
    const find = (id) => cats.find((c) => c.id === id) || null;

    function grab(id) {
      const c = find(id);
      if (!c || c.state === 'held' || c.state === 'away') return null;
      if (c.act === 'nap') { c.woke = now; tell({ type: 'wake', cat: c }); }
      if (c.plan && c.plan.spot && taken.get(c.plan.spot.key) === c) taken.delete(c.plan.spot.key);
      take(c, null);
      offFloor(c);
      Object.assign(c, { state: 'held', act: 'sit', plan: null, hop: null, up: false, pause: 0 });
      return c;
    }

    // (x, y)에 고양이를 놓으면 기뻐할 손님
    const fan = (x, y) => guests.filter((g) => g.x > 0.2 && Math.hypot(g.x - x, g.y - y) < 1.65).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null;

    // (x, y)에 놓으면 내려올 곳: { spot } 또는 { cell }. spotKey를 주면 그 자리가 비어 있을 때 거기로 간다.
    function landing(id, x, y, spotKey = null) {
      const c = find(id);
      const spot = spotKey && world.spots.find((s) => s.key === spotKey);
      if (spot && !taken.has(spot.key) && (!spot.floor || !busy(spot.cell, c))) return { spot };
      const cell = nearest(x, y, c);
      // 방석이나 러그는 그 위의 어느 칸에 놓아도 쉬는 자리로 간다
      const rug = cell && world.spots.find((s) => s.floor && !s.out && F.cells(s.thing).some((n) => same(n, cell)));
      const mats = rug ? world.spots.filter((s) => s.thing === rug.thing && !taken.has(s.key) && !busy(s.cell, c)) : [];
      const [mat] = mats.sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y));
      return mat ? { spot: mat } : cell ? { cell } : null;
    }

    function drop(id, x, y, spotKey = null) {
      const c = find(id);
      if (!c || c.state !== 'held') return null;
      const place = landing(id, x, y, spotKey);
      if (!place) { Object.assign(c, { state: 'away' }); return null; }
      if (place.spot) put(c, place.spot);
      else {
        onFloor(c, place.cell);
        c.face = any([180, 90]);
        settle(c, 'sit', world.rest.some((r) => same(r, place.cell)) ? between(4, 8) : between(1.5, 3));
      }
      tell({ type: 'land', cat: c, spot: place.spot || null });
      const g = fan(c.x, c.y);
      if (!g) return place;
      please(g, c, 'hand');
      if (!place.spot && !(g.way.length || g.to)) c.face = c.home = toward(g.x - c.x, g.y - c.y);
      if (g.state === 'eat') { c.plan = { guest: g }; c.time = Math.max(c.time, between(10, 18)); }
      return place;
    }

    // ---- 매장이나 고양이가 바뀌었을 때 ----
    function refresh(list = null) {
      if (list) {
        for (const c of cats.filter((o) => !list.some((n) => n.id === o.id))) {
          grab(c.id);
          cats.splice(cats.indexOf(c), 1);
        }
      }
      survey();
      const everyone = [...guests, ...cats];
      own.clear();
      goal.clear();
      taken.clear();
      const ok = (cell) => !cell || cell[0] < 0 || world.reach.has(...cell);
      const lost = [];
      for (const a of everyone) {
        a.goal = null;
        a.tries = 0;
        if (a.state === 'held' || a.state === 'away') continue;
        const list_ = a.kind === 'guest' ? world.seats : world.spots;
        const again = (s) => (s && list_.find((n) => n.key === s.key)) || null;
        if (a.plan && a.plan.spot) a.plan.spot = again(a.plan.spot);
        const on = a.kind === 'guest' ? ['eat', 'up'].includes(a.state) || (a.state === 'seat' && a.hop) : a.up || (a.hop && a.spot);
        const spot = again(a.spot);
        if (on && spot) { // 앉은 자리가 그대로 있거나 가구와 함께 옮겨 갔다
          if (a.hop) { const { then } = a.hop; a.hop = null; then(); }
          a.spot = spot;
          taken.set(spot.key, a);
          Object.assign(a, { x: spot.x, y: spot.y, z: spot.z, face: spot.face });
          continue;
        }
        a.spot = null;
        if (on) lost.push(a);
        a.hop = null;
        a.z = 0;
        if (!on && a.cell && ok(a.cell) && ok(a.to) && ![a.cell, a.to].some((c) => c && own.has(key(c)))) {
          if (!a.ghost) for (const c of [a.cell, a.to]) if (c) own.set(key(c), a);
        } else Object.assign(a, { cell: null, to: null, part: 0, ghost: false, off: [0, 0], next: [0, 0] });
      }
      for (const a of everyone) { // 막힌 이들은 가까운 빈칸으로 비킨다
        if (a.cell || a.spot || a.state === 'held' || a.state === 'away') continue;
        const cell = nearest(a.x, a.y, a);
        a.up = false;
        if (cell) {
          onFloor(a, cell);
          aim(a, null);
        } else if (a.kind === 'guest') Object.assign(a, { cell: world.door, ghost: true, x: 0.5, y: store.door + 0.5 }); // 설 곳이 없으면 바로 나간다
        else Object.assign(a, { state: 'away', plan: null });
      }
      for (const a of everyone) if (a.cell && !a.to) a.way = [];
      for (const g of [...guests]) resume(g, lost.includes(g));
      for (const c of cats) if (!['held', 'away'].includes(c.state)) carryOn(c, lost.includes(c));
      if (list) {
        for (const n of list) {
          const c = find(n.id) || (() => { const fresh = newCat(n); cats.push(fresh); return fresh; })();
          c.hungry = n.full === false;
          if (c.cell || c.spot || c.state === 'held' || c.state === 'away') continue;
          const spots = world.spots.filter((s) => usable(s, c));
          const cell = any(world.rest.filter((r) => !busy(r, c)));
          if (spots.length && (random() < 0.45 || !cell)) put(c, any(spots));
          else if (cell) onFloor(c, cell);
          else c.state = 'away';
        }
      }
    }

    // 손님이 하던 일을 이어 간다
    function resume(g, lost) {
      if (g.state === 'line' || g.state === 'order') {
        if (!world.row.length) return leave(g);
        if (g.state === 'order' && !same(g.cell, world.row[0])) g.state = 'line';
        else if (g.state === 'order') aim(g, g.cell);
      } else if (g.state === 'seat' || (lost && g.state === 'eat')) {
        if (g.spot && !g.cell) return; // 이미 앉았다
        const seat = g.spot || null;
        if (seat && head(g, seat.gates)) { taken.set(seat.key, g); return; }
        g.spot = null;
        if (sitDown(g)) return;
        if (lost || g.time > 0) { pay(g, 1 + g.joy); leave(g); } else takeOut(g);
      } else if (lost || g.state === 'leave') leave(g, g.mood);
    }
    // 고양이가 하던 일을 이어 간다
    function carryOn(c, lost) {
      if (c.spot && c.up) return;
      if (c.state === 'rest' && !lost && c.cell) {
        const mat = world.spots.find((s) => s.floor && same(s.cell, c.cell) && s.act === c.act && !taken.has(s.key));
        c.z = mat ? mat.z : 0;
        if (mat) take(c, mat);
        else if (c.act !== 'sit' && c.act !== 'nap') settle(c, 'sit', between(1, 3)); // 놀던 것이 없어졌다
        aim(c, c.cell);
        return;
      }
      c.plan = null;
      if (c.cell) giveUp(c);
    }

    function step(dt) {
      now += dt;
      come(dt);
      for (const g of guests) stepGuest(g, dt);
      for (let i = guests.length - 1; i >= 0; i--) if (guests[i].gone) guests.splice(i, 1);
      for (const c of cats) stepCat(c, dt);
    }

    survey();
    refresh(names);
    for (let i = 0; i < seated && open() && world.row.length; i++) { // 문을 열어 둔 카페에는 먼저 온 손님이 앉아 있다
      const seat = any(world.seats.filter((s) => !taken.has(s.key)));
      if (!seat) break;
      const g = newGuest();
      take(g, seat);
      Object.assign(g, { x: seat.x, y: seat.y, z: seat.z, face: seat.face, state: 'eat', time: between(22, 36) });
      guests.push(g);
    }

    return {
      guests, cats, line, own, goal, taken, find, grab, fan, landing, drop, refresh, step,
      get world() { return world; },
      // 고양이를 잠깐 그 자리에 세운다(쓰다듬거나 재주를 부릴 때). wake면 자던 고양이가 깬다
      hold(id, time, wake = false) {
        const c = find(id);
        if (!c) return;
        c.pause = Math.max(c.pause, time);
        if (!wake || c.state !== 'rest' || c.act !== 'nap') return;
        c.woke = now;
        settle(c, 'sit', between(3, 6));
      },
    };
  }

  return { CROWD, LINE, LOOKS, FOODS, TEMPERS, create };
});
