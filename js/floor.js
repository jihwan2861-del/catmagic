// 칸으로 나눈 매장 지도. 가구가 놓이는지, 어디로 걸어가는지, 어디에 앉는지, 무엇이 앞에 보이는지를 계산한다.
// 화면 코드는 없다. 여러 파일이 함께 쓰는 약속이라 이름과 뜻을 바꾸지 않는다(매장-약속.md).
//
// 좌표: 뒤쪽 모서리가 (0, 0)이고 x는 화면 왼쪽 아래로, y는 오른쪽 아래로, z는 위로 간다. 칸 (3, 5)는 x가 3~4, y가 5~6인 네모다.
// 보는 방향(face, 도): 180은 오른쪽 아래, 90은 왼쪽 아래, 0은 왼쪽 위, 270은 오른쪽 위를 본다. 블렌더의 face와 같다.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./things.js') : root.CafeThings);
  if (node) module.exports = api;
  else root.CafeFloor = api;
})(typeof self !== 'undefined' ? self : this, function (Things) {
  // ---- 칸과 그림 속 자리 ----
  const PX = 160; // 한 칸의 길이(픽셀). 블렌더 그림과 같다
  const SX = PX * Math.SQRT1_2;
  const SY = SX / 2;
  const SZ = PX * Math.cos(Math.PI / 6);
  const spot = (x, y, z = 0) => [(y - x) * SX, (x + y) * SY - z * SZ];
  function tile(px, py, z = 0) {
    const across = px / SX;
    const down = (py + z * SZ) / SY;
    return [(down - across) / 2, (down + across) / 2];
  }

  // ---- 가구 ----
  // 매장(store)은 { w, d, door, next, things, box }다. things의 가구 하나는 { n: 고유 번호, id, style, x, y, turn }이고,
  // x, y는 차지하는 칸 가운데 가장 뒤쪽 칸이다. turn 0은 오른쪽 아래(180), 1은 왼쪽 아래(90), 2는 왼쪽 위(0), 3은 오른쪽 위(270)를 본다.
  const TURN = [180, 90, 0, 270];
  const AHEAD = { 0: [0, -1], 90: [1, 0], 180: [0, 1], 270: [-1, 0] };
  const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const kindOf = (thing) => Things.find(thing.id);
  const swap = ([w, d], turn) => (turn % 2 ? [d, w] : [w, d]);
  const faceOf = (thing, look = 0) => (TURN[thing.turn] + look) % 360;

  // 차지하는 네모 [x0, y0, x1, y1]
  function area(thing) {
    const [w, d] = swap(kindOf(thing).size, thing.turn);
    return [thing.x, thing.y, thing.x + w, thing.y + d];
  }

  // 가구 안의 자리 [X, Y] → 매장의 자리 [x, y]
  function place(thing, [X, Y]) {
    const [x0, y0, x1, y1] = area(thing);
    const [fx, fy] = AHEAD[TURN[thing.turn]]; // 가구의 앞. 오른쪽은 [-fy, fx]다
    return [(x0 + x1) / 2 - fy * X - fx * Y, (y0 + y1) / 2 + fx * X - fy * Y];
  }

  function cells(thing) {
    const [x0, y0, x1, y1] = area(thing);
    const out = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out.push([x, y]);
    return out;
  }

  // 앞뒤 순서를 따로 매길 조각들: { pic, area, tall, flat }
  function partsOf(thing) {
    const kind = kindOf(thing);
    if (!kind.parts) return [{ pic: kind.id, area: area(thing), tall: kind.tall, flat: !!kind.flat }];
    return kind.parts.map((part) => {
      const [x, y] = place(thing, part.at);
      const [w, d] = swap(part.size || [1, 1], thing.turn);
      return { pic: part.pic, area: [x - w / 2, y - d / 2, x + w / 2, y + d / 2], tall: part.tall, flat: !!kind.flat };
    });
  }

  // 그 칸에 있는 가구. 깔개 위에 다른 가구가 있으면 위의 가구를 준다.
  function thingAt(store, x, y) {
    const here = store.things.filter((t) => { const [x0, y0, x1, y1] = area(t); return x >= x0 && x < x1 && y >= y0 && y < y1; });
    return here.find((t) => !kindOf(t).flat) || here[0] || null;
  }

  // ---- 걸어 다니기 ----
  // 걸을 수 있는 칸의 지도. free(x, y)가 참이면 비어 있다.
  function mapOf(store, without = 0) {
    const { w, d } = store;
    const full = new Uint8Array(w * d);
    for (const thing of store.things) {
      if (thing.n === without || kindOf(thing).flat) continue;
      for (const [x, y] of cells(thing)) if (x >= 0 && y >= 0 && x < w && y < d) full[y * w + x] = 1;
    }
    return { w, d, full, free: (x, y) => x >= 0 && y >= 0 && x < w && y < d && !full[y * w + x] };
  }

  // 문 바로 안쪽 칸. 문은 오른쪽 벽(x = 0)에 있다.
  const doorOf = (store) => [0, store.door];

  // from에서 걸어서 갈 수 있는 칸
  function reach(map, from) {
    const seen = new Uint8Array(map.w * map.d);
    const line = map.free(...from) ? [from] : [];
    if (line.length) seen[from[1] * map.w + from[0]] = 1;
    for (const [x, y] of line) {
      for (const [dx, dy] of SIDES) {
        const [a, b] = [x + dx, y + dy];
        if (!map.free(a, b) || seen[b * map.w + a]) continue;
        seen[b * map.w + a] = 1;
        line.push([a, b]);
      }
    }
    return { has: (x, y) => map.free(x, y) && !!seen[y * map.w + x], list: line };
  }

  // from 칸에서 goals 가운데 가장 가까운 칸까지의 길. 모퉁이를 덜 도는 길을 고른다. 갈 수 없으면 null이다.
  // cost(x, y)를 주면 그 칸을 지날 때 더 드는 값이다(다른 손님을 비켜 갈 때 쓴다).
  function path(map, from, goals, cost = () => 0) {
    const ends = new Set((Array.isArray(goals[0]) ? goals : [goals]).map(([x, y]) => y * map.w + x));
    const start = from[1] * map.w + from[0];
    if (ends.has(start)) return [from];
    const best = new Float64Array(map.w * map.d * 4).fill(Infinity); // 칸마다, 들어온 방향마다
    const came = new Int32Array(best.length).fill(-1);
    const open = [];
    const step = (cell, side, value, before) => {
      const key = cell * 4 + side;
      if (value >= best[key]) return;
      best[key] = value;
      came[key] = before;
      open.push([value, key]);
    };
    const spread = (cell, side, value, before) => {
      const x = cell % map.w;
      const y = (cell - x) / map.w;
      SIDES.forEach(([dx, dy], next) => {
        if (map.free(x + dx, y + dy)) step((y + dy) * map.w + x + dx, next, value + 1 + (side >= 0 && side !== next ? 0.4 : 0) + cost(x + dx, y + dy), before);
      });
    };
    spread(start, -1, 0, -1);
    while (open.length) {
      let at = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[at][0]) at = i;
      const [value, key] = open[at];
      open[at] = open[open.length - 1];
      open.pop();
      if (value > best[key]) continue;
      const cell = Math.floor(key / 4);
      if (ends.has(cell)) {
        const out = [];
        for (let k = key; k >= 0; k = came[k]) out.push([Math.floor(k / 4) % map.w, Math.floor(Math.floor(k / 4) / map.w)]);
        return [...out, from].reverse();
      }
      spread(cell, key % 4, value, key);
    }
    return null;
  }

  // (x, y)에서 가장 가까운 빈칸. ok(x, y)로 조건을 더 걸 수 있다.
  function near(map, x, y, ok = () => true) {
    let found = null;
    let least = Infinity;
    for (let b = 0; b < map.d; b++) {
      for (let a = 0; a < map.w; a++) {
        const far = (a + 0.5 - x) ** 2 + (b + 0.5 - y) ** 2;
        if (far < least && map.free(a, b) && ok(a, b)) [found, least] = [[a, b], far];
      }
    }
    return found;
  }

  // ---- 쓰는 자리 ----
  // 가구 앞에 붙은 칸 가운데 X와 가까운 칸
  function ahead(thing, X) {
    const [w, d] = kindOf(thing).size;
    const row = Array.from({ length: w }, (_, i) => i - (w - 1) / 2);
    return row.filter((a) => Math.abs(a - X) < 0.65).map((a) => place(thing, [a, -(d + 1) / 2]).map(Math.floor));
  }

  // 자리마다 { key, thing, part, x, y, z, face, act, dish, out, gates }. gates는 그 자리에 오르기 전에 서는 빈칸들이고, 비어 있으면 지금은 갈 수 없는 자리다.
  // 깔개와 바닥 자리는 그 칸에서, 의자는 옆 칸에서, 나머지 가구는 앞 칸에서 오른다.
  function usable(store, list) {
    const map = mapOf(store);
    const open = reach(map, doorOf(store));
    const out = [];
    for (const thing of store.things) {
      const kind = kindOf(thing);
      (kind[list] || []).forEach((s, i) => {
        const [x, y] = place(thing, s.at);
        const [cx, cy] = [Math.floor(x), Math.floor(y)];
        const gates = kind.flat || s.out ? [[cx, cy]] : kind.parts ? SIDES.map(([dx, dy]) => [cx + dx, cy + dy]) : ahead(thing, s.at[0]);
        out.push({
          key: `${thing.n}:${list}:${i}`, thing, part: s.part || 0, x, y, z: s.z || 0, face: faceOf(thing, s.look), act: s.act || 'sit',
          dish: s.dish ? [...place(thing, s.dish), s.dish[2]] : null, out: !!s.out, gates: gates.filter(([a, b]) => open.has(a, b)),
        });
      });
    }
    return out;
  }
  const seats = (store) => usable(store, 'seats');
  const catSpots = (store) => usable(store, 'cats');

  // 계산대에서 점장이 서는 곳과 손님이 주문하는 칸. 계산대가 없으면 null
  function desk(store) {
    const thing = store.things.find((t) => kindOf(t).order);
    if (!thing) return null;
    const { staff, order } = kindOf(thing);
    const at = ({ at: spot_, look }) => { const [x, y] = place(thing, spot_); return { x, y, face: faceOf(thing, look) }; };
    const front = at(order);
    return { thing, staff: at(staff), order: { ...front, cell: [Math.floor(front.x), Math.floor(front.y)] } };
  }

  // ---- 놓아도 되는지 ----
  // 놓을 수 있으면 '', 아니면 까닭: out(매장 밖), wall(벽에 붙여야 함), overlap(겹침), door(문 앞), way(계산대로 가는 길이 막힘)
  function check(store, thing) {
    const kind = kindOf(thing);
    const [x0, y0, x1, y1] = area(thing);
    if (x0 < 0 || y0 < 0 || x1 > store.w || y1 > store.d) return 'out';
    if (kind.wall && (thing.turn % 2 ? x0 : y0) !== 0) return 'wall';
    for (const other of store.things) {
      if (other.n === thing.n || !!kindOf(other).flat !== !!kind.flat) continue; // 깔개와 가구는 겹쳐도 된다
      const [a0, b0, a1, b1] = area(other);
      if (x0 < a1 && a0 < x1 && y0 < b1 && b0 < y1) return 'overlap';
    }
    if (kind.flat) return '';
    if (y0 <= store.door && store.door < y1 && x0 < 2) return 'door';
    const after = { ...store, things: [...store.things.filter((t) => t.n !== thing.n), thing] };
    const counter = desk(after);
    if (counter && !reach(mapOf(after), doorOf(after)).has(...counter.order.cell)) return 'way';
    return '';
  }

  // ---- 앞뒤 순서 ----
  // 물건마다 area [x0, y0, x1, y1]이 있으면, 뒤에 있는 것부터 앞에 있는 것까지 그릴 순서로 늘어놓는다. 긴 가구 옆의 고양이도 맞게 나온다.
  function sortDraw(list) {
    const mid = new Map(list.map((a) => [a, a.area[0] + a.area[1] + a.area[2] + a.area[3]]));
    const items = [...list].sort((a, b) => mid.get(a) - mid.get(b));
    const GAP = 0.02;
    const WIDE = 0.7; // 그림이 발자국보다 옆으로 더 나오는 만큼
    const behind = (a, b) => {
      const [p, q] = [a.area, b.area];
      if (p[1] - p[2] - WIDE > q[3] - q[0] || q[1] - q[2] - WIDE > p[3] - p[0]) return false; // 화면에서 겹치지 않는다
      const back = p[2] <= q[0] + GAP || p[3] <= q[1] + GAP;
      const front = q[2] <= p[0] + GAP || q[3] <= p[1] + GAP;
      return back !== front ? back : !back && mid.get(a) < mid.get(b);
    };
    const done = new Set();
    const out = [];
    const visit = (a) => {
      done.add(a);
      for (const b of items) if (!done.has(b) && behind(b, a)) visit(b);
      out.push(a);
    };
    for (const a of items) if (!done.has(a)) visit(a);
    return out;
  }

  // ---- 처음 매장 ----
  const make = (things) => ({ w: 12, d: 12, door: 8, next: things.length + 1, things: things.map(([id, x, y, turn = 0, style = 0], i) => ({ n: i + 1, id, style, x, y, turn })), box: [] });
  const fresh = () => make([['counter', 3, 0], ['table2', 5, 6], ['plant', 0, 10], ['bowl', 10, 1]]);
  // 가구가 가득한 매장. 시험할 때 쓴다.
  const sample = () => make([
    ['counter', 3, 0, 0, 1], ['table2', 3, 5, 0, 1], ['table2', 3, 8, 0, 0], ['table2', 8, 4, 1, 2], ['table2', 10, 4, 1, 1], ['sofa', 0, 3, 1], ['sofa', 7, 8, 0],
    ['plant', 0, 10], ['plant', 0, 0], ['plant', 11, 11], ['rug', 3, 10], ['rug', 7, 9], ['cushion', 9, 11], ['cushion', 1, 2],
    ['bowl', 9, 2], ['yarn', 1, 10], ['mouse', 11, 2], ['scratcher', 8, 2], ['house', 10, 8], ['tent', 5, 9], ['tower', 8, 0], ['hammock', 10, 0],
  ]);

  return { PX, SX, SY, SZ, TURN, AHEAD, SIDES, spot, tile, kindOf, faceOf, area, place, cells, partsOf, thingAt, mapOf, doorOf, reach, path, near, seats, catSpots, desk, check, sortDraw, fresh, sample };
});
