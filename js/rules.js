// 게임 규칙과 풀이 프로그램. 화면 코드 없이 규칙만 담아서 브라우저와 Node에서 함께 쓴다.
// 조각은 숫자 하나다: 색 번호(0~15), 잠든 조각이면 16, 상자에 숨은 조각이면 32를 더한다. 기둥은 아래에서 위 순서다.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatRules = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const JAR = 4;
  const SLEEP = 16;
  const BOX = 32;
  // 능력이 있는 고양이. 색 번호가 곧 능력이 열리는 순서다.
  const CHEESE = 0; // 잠든 고양이를 모두 깨운다
  const BLACK = 1; // 상자를 모두 연다
  const GRAY = 2; // 방석이 1개 생긴다
  const CALICO = 3; // 되돌리기를 1번 더 준다. 되돌리기 횟수는 게임 화면이 센다.

  const colorOf = (v) => v % SLEEP;
  const isAsleep = (v) => (v & SLEEP) > 0;
  const isBoxed = (v) => (v & BOX) > 0;

  // 이 스테이지에서 능력을 쓰는 고양이 수
  const powersAt = (level) => (level >= 81 ? 4 : level >= 61 ? 3 : level >= 31 ? 2 : 1);
  const topOf = (jar) => jar.c[jar.c.length - 1];

  const isFull = (c) => c.length === JAR && c.every((v) => colorOf(v) === colorOf(c[0]));

  function createState(level) {
    return level.map((c) => ({ cap: JAR, c: c.slice(), done: isFull(c) }));
  }

  function cloneState(state) {
    return state.map((j) => ({ cap: j.cap, c: j.c.slice(), done: j.done }));
  }

  function addCushion(state) {
    return cloneState(state).concat({ cap: 1, c: [], done: false });
  }

  // 표시(잠, 상자)를 모두 지운다. 바뀐 자리를 spots에 적는다.
  function clearMark(state, mark, spots) {
    const next = cloneState(state);
    next.forEach((jar, j) => jar.c.forEach((v, p) => {
      if (!(v & mark)) return;
      jar.c[p] = v - mark;
      if (spots) spots.push([j, p]);
    }));
    return next;
  }
  const wakeAll = (state, spots) => clearMark(state, SLEEP, spots);
  const openAll = (state, spots) => clearMark(state, BOX, spots);

  // 상자 하나만 연다
  function openAt(state, j, p) {
    const next = cloneState(state);
    if (next[j] && isBoxed(next[j].c[p])) next[j].c[p] -= BOX;
    return next;
  }

  // 맨 위에서 한꺼번에 움직일 수 있는 같은 색 조각 수
  function topRun(jar) {
    if (jar.done || !jar.c.length || isAsleep(topOf(jar))) return 0;
    const color = topOf(jar);
    let n = 0;
    while (n < jar.c.length && jar.c[jar.c.length - 1 - n] === color) n++;
    return n;
  }

  function pourCount(state, from, to) {
    if (from === to) return 0;
    const a = state[from];
    const b = state[to];
    const run = topRun(a);
    if (!run || b.done || b.c.length >= b.cap) return 0;
    if (b.c.length && colorOf(topOf(b)) !== colorOf(topOf(a))) return 0;
    return Math.min(run, b.cap - b.c.length);
  }

  // 붓기 한 번. 원래 상태는 그대로 두고 새 상태와 일어난 일을 돌려준다.
  // options.powers 능력을 쓰는 고양이 수(기본 1), options.without 능력을 끌 고양이
  function pour(state, from, to, options) {
    const count = pourCount(state, from, to);
    if (!count) return null;
    let next = cloneState(state);
    for (let i = 0; i < count; i++) next[to].c.push(next[from].c.pop());
    const target = next[to];
    let completed = null;
    const woke = [];
    const opened = [];
    const left = next[from].c;
    if (left.length && isBoxed(topOf(next[from]))) {
      left[left.length - 1] -= BOX;
      opened.push([from, left.length - 1]);
    }
    if (isFull(target.c)) {
      target.done = true;
      target.c = target.c.map(colorOf);
      completed = target.c[0];
    }
    const { powers = 1, without = -1 } = options || {};
    const power = completed !== null && completed < powers && completed !== without ? completed : null;
    if (power === CHEESE) next = wakeAll(next, woke);
    if (power === BLACK) next = openAll(next, opened);
    if (power === GRAY) next = addCushion(next);
    return { state: next, count, completed, power, woke, opened };
  }

  const isWon = (state) => state.every((j) => j.done || !j.c.length);

  // 의미 있는 붓기만 고른다. 한 색만 든 기둥을 같은 크기의 빈 기둥으로 옮기는 일은 뺀다.
  function usefulMoves(state) {
    const moves = [];
    state.forEach((a, from) => {
      const run = topRun(a);
      if (!run) return;
      const triedEmpty = {};
      state.forEach((b, to) => {
        if (!pourCount(state, from, to)) return;
        if (!b.c.length) {
          if (triedEmpty[b.cap]) return;
          triedEmpty[b.cap] = true;
          if (run === a.c.length && a.cap === b.cap) return;
        }
        moves.push([from, to]);
      });
    });
    return moves;
  }

  const keyOf = (state) =>
    state
      .filter((j) => !j.done)
      .map((j) => j.cap + String.fromCharCode(...j.c.map((v) => v + 65)))
      .sort()
      .join('|');

  // 남은 이동 수의 최솟값: 색이 바뀌는 경계와, 같은 색이 나뉘어 깔린 기둥의 수
  function remaining(state) {
    let h = 0;
    const bottoms = {};
    for (const jar of state) {
      if (jar.done || !jar.c.length) continue;
      const bottom = colorOf(jar.c[0]);
      if (bottoms[bottom]) h++;
      bottoms[bottom] = true;
      for (let i = 1; i < jar.c.length; i++) if (colorOf(jar.c[i]) !== colorOf(jar.c[i - 1])) h++;
    }
    return h;
  }

  // solvable: true 풀 수 있음, false 풀 수 없음, null 정해진 탐색량 안에서 알 수 없음
  function solve(start, options) {
    const limit = (options && options.limit) || 200000;
    if (isWon(start)) return { solvable: true, path: [], visited: 1 };
    const seen = new Set([keyOf(start)]);
    const buckets = [];
    const add = (node) => {
      const f = node.g + remaining(node.state);
      (buckets[f] || (buckets[f] = [])).push(node);
      return f;
    };
    let f = add({ state: start, g: 0, move: null, prev: null });
    while (f < buckets.length) {
      const bucket = buckets[f];
      if (!bucket || !bucket.length) {
        f++;
        continue;
      }
      const node = bucket.pop();
      for (const move of usefulMoves(node.state)) {
        const state = pour(node.state, move[0], move[1], options).state;
        const next = { state, g: node.g + 1, move, prev: node };
        if (isWon(state)) {
          const path = [];
          for (let n = next; n.move; n = n.prev) path.unshift(n.move);
          return { solvable: true, path, visited: seen.size };
        }
        const key = keyOf(state);
        if (seen.has(key)) continue;
        if (seen.size >= limit) return { solvable: null, path: null, visited: seen.size };
        seen.add(key);
        f = Math.min(f, add(next));
      }
    }
    return { solvable: false, path: null, visited: seen.size };
  }

  return {
    JAR, SLEEP, BOX, CHEESE, BLACK, GRAY, CALICO, colorOf, isAsleep, isBoxed, powersAt,
    createState, cloneState, addCushion, wakeAll, openAll, openAt,
    topRun, pourCount, pour, isWon, usefulMoves, solve,
  };
});
