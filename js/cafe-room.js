// 큰 매장의 방: 바닥과 벽, 창문과 문과 조명. 블렌더 그림과 같은 색과 선으로 그린다. 매장 바깥의 도시는 city.js가 그린다.
// 방은 종이(sheet) 한 장에 그려 두고 쓰다가, 디자인이나 매장 크기가 바뀌면 다시 그린다.
(function (root) {
  const { WALL, INK, shape } = root.CafeStage;
  const { SX, SY, SZ, spot, area, kindOf } = root.CafeFloor;
  const BACK = 0.2; // 벽의 두께(칸)
  const BASE = 0.34; // 바닥판의 두께
  const HIGH = 0.27; // 걸레받이의 높이와 두께
  const DEEP = 0.09;
  const LINE = 7.4; // 바깥 선, 안쪽 선, 모서리 선의 굵기(픽셀)
  const INNER = 5.4;
  const CREASE = 3.6;

  // 벽과 바닥을 평평한 종이처럼 그리게 해 주는 기울기. 벽은 (칸, 위에서 아래로 칸), 바닥은 (x, y)로 그린다.
  const LEFT = [-SX, SY, 0, SZ, 0, -WALL * SZ];
  const RIGHT = [SX, SY, 0, SZ, 0, -WALL * SZ];
  const FLOOR = [-SX, SY, SX, SY, 0, 0];

  // 늘 같은 자리에 나오는 어수선함(0~1)
  const some = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

  // ---- 벽지. 벽 종이의 너비는 w칸, 높이는 WALL칸이다 ----
  function stripes(c, w, back, line) {
    c.fillStyle = back;
    c.fillRect(0, 0, w, WALL);
    c.fillStyle = line;
    for (let u = 0; u < w; u += 0.5) c.fillRect(u + 0.16, 0, 0.18, WALL);
  }
  function dots(c, w) {
    c.fillStyle = '#d9efe2';
    c.fillRect(0, 0, w, WALL);
    c.fillStyle = '#b5dcc6';
    c.beginPath();
    for (let row = 0; row < 6; row++) {
      for (let u = row % 2 ? 0.25 : 0; u <= w; u += 0.5) { c.moveTo(u + 0.085, 0.275 + row * 0.55); c.arc(u, 0.275 + row * 0.55, 0.085, 0, 7); }
    }
    c.fill();
  }
  function night(c, w) {
    c.fillStyle = '#6f6a9e';
    c.fillRect(0, 0, w, WALL);
    c.fillStyle = '#ffe9a0';
    c.beginPath();
    for (let a = 0; a < w / 0.8; a++) {
      for (let b = 0; b < 4; b++) {
        const [x, y, r] = [(a + 0.2 + some(a, b) * 0.6) * 0.8, (b + 0.15 + some(b + 9, a) * 0.6) * 0.8, 0.055 + some(a + 5, b + 3) * 0.075];
        for (let k = 0; k < 8; k++) c[k ? 'lineTo' : 'moveTo'](x + Math.sin((k * Math.PI) / 4) * r * (k % 2 ? 0.3 : 1), y - Math.cos((k * Math.PI) / 4) * r * (k % 2 ? 0.3 : 1));
        c.closePath();
      }
    }
    c.fill();
  }
  // 고치기 전의 벽: 빛바랜 줄무늬와 갈라진 금, 모서리의 거미줄
  function shabby(c, w) {
    stripes(c, w, '#d9c8bb', '#cdbaab');
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#a48f82';
    c.lineWidth = 0.028;
    for (const [u, v] of [[4.05, 1.5], [6.9, 0.8], [9.35, 1.9], [11.6, 1.1]]) {
      c.beginPath();
      c.moveTo(u, v);
      c.lineTo(u - 0.14, v + 0.24);
      c.lineTo(u + 0.05, v + 0.52);
      c.moveTo(u - 0.14, v + 0.24);
      c.lineTo(u - 0.3, v + 0.3);
      c.stroke();
    }
    c.strokeStyle = 'rgb(255 255 255 / .75)';
    c.lineWidth = 0.022;
    c.beginPath();
    for (const [u, v] of [[1.15, 0.12], [0.95, 0.68], [0.36, 1.02]]) { c.moveTo(0, 0); c.lineTo(u, v); }
    for (const k of [0.45, 0.8]) { c.moveTo(1.15 * k, 0.12 * k); c.quadraticCurveTo(0.9 * k, 0.3 * k, 0.95 * k, 0.68 * k); c.quadraticCurveTo(0.6 * k, 0.72 * k, 0.36 * k, 1.02 * k); c.quadraticCurveTo(0.2 * k, 0.85 * k, 0, 0.95 * k); }
    c.stroke();
  }
  const WALLS = [(c, w) => stripes(c, w, '#fbe3cf', '#f8d2ba'), dots, night];

  // ---- 바닥 ----
  function boards(c, w, d, back, line) {
    c.fillStyle = back;
    c.fillRect(0, 0, w, d);
    c.strokeStyle = line;
    c.lineWidth = 0.028;
    c.beginPath();
    for (let row = 0; row * 0.5 < w; row++) {
      if (row) { c.moveTo(row * 0.5, 0); c.lineTo(row * 0.5, d); }
      for (let y = 0.4 + some(row) * 1.6; y < d; y += 1.7 + some(row, y) * 1.1) { c.moveTo(row * 0.5, y); c.lineTo(row * 0.5 + 0.5, y); }
    }
    c.stroke();
  }
  function check(c, w, d, back, tile) {
    c.fillStyle = back;
    c.fillRect(0, 0, w, d);
    c.fillStyle = tile;
    for (let y = 0; y < d; y++) for (let x = y % 2 ? 0 : 1; x < w; x += 2) c.fillRect(x, y, 1, 1);
  }
  function dusty(c, w, d) {
    boards(c, w, d, '#c3a592', '#a98b76');
    c.fillStyle = 'rgb(217 200 187 / .75)';
    for (const [x, y, r] of [[2.1, 5.6, 0.62], [2.5, 6.4, 0.5], [9.4, 4.3, 0.7], [9.9, 5.1, 0.46], [5.4, 9.8, 0.66], [6.3, 10.3, 0.5], [10.6, 9.6, 0.4]]) {
      c.beginPath();
      c.ellipse(x, y, r, r * 0.72, 0.6, 0, 7);
      c.fill();
    }
  }
  const FLOORS = [(c, w, d) => boards(c, w, d, '#eec29f', '#dba87f'), (c, w, d) => check(c, w, d, '#fff3ea', '#fbc9d1'), (c, w, d) => check(c, w, d, '#e8f3fa', '#b9d8ec')];

  // ---- 벽에 다는 것. 벽을 따라 잰 칸이다. 왼쪽 벽의 메뉴판은 처음 계산대 자리의 뒤에 있다 ----
  // 조명은 벽에서 조금 떨어져 있어서, 창문 사이에 보이려면 그만큼(0.55칸) 더 간 곳에 단다.
  // 메뉴판과 문 너머의 창문은 벽이 길어지는 만큼 늘고, 조명은 창문 사이마다 하나씩 단다.
  const CORNER = [[0.62, 0.62, 3.22], [1.62, 0.5, 3.42], [0.5, 1.62, 3.42]]; // 모서리의 조명 셋
  function spread(from, to) {
    const n = Math.floor((to - from) / 2.6);
    return n ? Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n) : [(from + to) / 2];
  }
  const between = (list) => list.slice(1).map((at, i) => (at + list[i]) / 2 + 0.55);
  function hang({ w, d }) {
    const [left, right] = [spread(7.95, w - 1.3), spread(10.8, d - 1.2)];
    return { left: { window: [2.5, ...left], board: 5.2, lamp: [7.1, ...between(left)] }, right: { window: [2.6, 5.5, ...right], lamp: [4.6, 7.4, ...between(right)] } };
  }

  // 방에 쓰는 그림 [이름, x, y, z]. look은 { wall, floor, window, lamp, open }이고 -1은 고치기 전이다.
  function pieces(look, store) {
    const { left, right } = hang(store);
    const kind = (style) => (style < 0 ? 'old' : style);
    const lamp = (i) => `lamp-${kind(look.lamp)}${look.lamp < 0 ? '' : `-${i % 2}`}`;
    const lamps = look.lamp < 0 ? [CORNER[0], [left.lamp[1], 0.55, 3.42], [0.55, right.lamp[1], 3.42]]
      : [...CORNER, ...left.lamp.map((x) => [x, 0.55, 3.42]), ...right.lamp.map((y) => [0.55, y, 3.42])];
    return [
      ...left.window.map((x) => [`window-${kind(look.window)}-l`, x, 0]),
      ...right.window.map((y) => [`window-${kind(look.window)}-r`, 0, y]),
      [`board-${look.open ? 'open' : 'closed'}`, left.board, 0],
      [`door-${look.open ? 'open' : 'closed'}`, 0, store.door + 0.5],
      ...lamps.map((at, i) => [lamp(i), ...at]),
    ];
  }

  // ---- 방 한 장 ----
  const MARGIN = 40;
  const ROOF = 130; // 벽보다 높이 매달린 조명까지 들어가는 여백

  function line(c, width, ...paths) {
    c.strokeStyle = INK;
    c.lineWidth = width;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    for (const path of paths) path.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...spot(...p)));
    c.stroke();
  }
  // 곱해서 어둡게 한다. stops는 [자리, 색]
  function shade(c, w, from, to, stops) {
    const g = c.createLinearGradient(...from, ...to);
    for (const [at, color] of stops) g.addColorStop(at, color);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = g;
    c.fillRect(0, 0, w, WALL);
    c.globalCompositeOperation = 'source-over';
  }

  function drawRoom(c, store, look, pics) {
    const { w, d } = store;
    const plane = (matrix, draw) => { c.save(); c.transform(...matrix); draw(); c.restore(); };
    const wall = WALLS[look.wall] || shabby;
    const old = { wall: look.wall < 0, floor: look.floor < 0 };

    // 바닥판의 옆면과 바닥
    const side = [[w, -BACK], [w, d], [-BACK, d]];
    shape(c, [side[0], side[1], [w, d, -BASE], [w, -BACK, -BASE]], old.floor ? '#c2a48e' : '#e7c0a2');
    shape(c, [side[1], side[2], [-BACK, d, -BASE], [w, d, -BASE]], old.floor ? '#c6a892' : '#e7c3a4');
    plane(FLOOR, () => (FLOORS[look.floor] || dusty)(c, w, d));

    // 벽. 왼쪽 벽은 모서리에 세모난 그늘이 지고, 오른쪽 벽은 모서리와 바닥 쪽이 조금 어둡다.
    plane(LEFT, () => {
      wall(c, w);
      const [nx, ny] = [0.966, -0.258];
      shade(c, w, [-0.1 * nx, -0.1 * ny], [0.1 * nx, 0.1 * ny], [[0, 'rgb(224 214 221)'], [1, '#fff']]);
    });
    plane(RIGHT, () => {
      wall(c, d);
      shade(c, d, [0, 0], [2.6, 0], [[0, 'rgb(238 229 237)'], [0.4, 'rgb(248 242 246)'], [1, '#fff']]);
      shade(c, d, [0, 0], [0, WALL], [[0, 'rgb(253 251 252)'], [1, 'rgb(240 235 241)']]);
    });
    // 벽의 옆면과 윗면
    shape(c, [[w, -BACK], [w, 0], [w, 0, WALL], [w, -BACK, WALL]], '#bfa6b1');
    shape(c, [[-BACK, d], [0, d], [0, d, WALL], [-BACK, d, WALL]], '#c7b2b9');
    shape(c, [[w, 0, WALL], [w, -BACK, WALL], [-BACK, -BACK, WALL], [-BACK, d, WALL], [0, d, WALL], [0, 0, WALL]], old.wall ? '#e9dccf' : '#fff9f2');

    // 걸레받이
    const [x0, y0] = spot(DEEP, 0);
    const [x1, y1] = spot(DEEP, d);
    const soft = c.createLinearGradient(x0, y0, x1, y1);
    soft.addColorStop(0, old.wall ? '#cdb9a9' : '#dec8bb');
    soft.addColorStop(0.35, old.wall ? '#e0cdbb' : '#f4e2cf');
    shape(c, [[DEEP, DEEP], [w, DEEP], [w, DEEP, HIGH], [DEEP, DEEP, HIGH]], old.wall ? '#e6d5c4' : '#fff0da');
    shape(c, [[DEEP, DEEP], [DEEP, d], [DEEP, d, HIGH], [DEEP, DEEP, HIGH]], soft);
    line(c, INNER, [[w, DEEP], [w, DEEP, HIGH], [DEEP, DEEP, HIGH], [DEEP, d, HIGH], [DEEP, d]], [[w, DEEP], [DEEP, DEEP], [DEEP, d]], [[DEEP, DEEP], [DEEP, DEEP, HIGH]]);

    // 외곽선
    line(c, INNER, [side[0], side[1], side[2]]);
    line(c, CREASE, [[w, d], [w, d, -BASE]], [[w, -BACK, WALL], [w, 0, WALL]], [[-BACK, d, WALL], [0, d, WALL]]);
    line(c, LINE, [[w, -BACK, -BASE], [w, -BACK, WALL], [-BACK, -BACK, WALL], [-BACK, d, WALL], [-BACK, d, -BASE], [w, d, -BASE], [w, -BACK, -BASE]]);

    for (const [name, ...at] of pieces(look, store)) pics.paint(c, name, ...spot(...at));
  }

  // stage에 방과 도시를 단다. now()는 지금 보여 줄 모습 { wall, floor, window, lamp, open, place }이고 place는 동네의 번호다.
  function create(stage, now, calm) {
    const { store, pics, canvas } = stage;
    const city = root.CafeCity.create(stage, () => now().place || 0, calm);
    const sheet = document.createElement('canvas');
    const top = -WALL * SZ - ROOF;
    let left = 0;
    let shown = ''; // 지금 종이에 그려진 모습

    // 모습이나 크기가 바뀌었으면 다시 그린다. 그림이 덜 왔으면 온 뒤에 한 번 더 그린다.
    function refresh() {
      const look = now();
      const { w, d } = store;
      const key = JSON.stringify([look, w, d]);
      if (key === shown) return;
      shown = key;
      const paint = () => {
        left = -(w + BACK) * SX - MARGIN;
        sheet.width = Math.ceil((w + d + BACK * 2) * SX + MARGIN * 2); // 크기를 적으면 종이도 깨끗해진다
        sheet.height = Math.ceil((w + d) * SY + BASE * SZ + MARGIN - top);
        const c = sheet.getContext('2d');
        c.translate(-left, -top);
        drawRoom(c, store, look, pics);
      };
      paint();
      pics.load(pieces(look, store).map(([name]) => name)).then(() => { if (shown === key) paint(); });
    }

    // 움직이지 않는 두 겹: 매장과 그 뒤, 매장 앞의 길 건너. 그 사이로 차가 지나간다.
    const parts = [(c) => {
      city.back(c);
      const { w, d } = store;
      shape(c, [[w, -BACK, -BASE], [w, d, -BASE], [-BACK, d, -BASE], [-BACK, d + 0.35, -BASE], [w + 0.75, d + 0.35, -BASE], [w + 0.75, -BACK, -BASE]], 'rgb(92 56 64 / .2)');
      c.drawImage(sheet, left, top);
      city.near(c);
    }, city.far];

    // 카메라가 멈춰 있는 동안에는 두 겹을 화면 크기의 종이에 그려 두고 쓴다. 그래야 카페를 오래 켜 두어도 기기가 뜨거워지지 않는다.
    const kept = parts.map(() => document.createElement('canvas'));
    let ready = false; // 그림이 다 왔는지
    let seen = ''; // 바로 앞 장면에서 본 곳
    let held = ''; // 종이에 그려 둔 곳
    pics.load().then(() => { ready = true; });

    stage.room = (c) => {
      refresh();
      const at = c.getTransform();
      const view = [shown, at.a, at.e, at.f, canvas.width, canvas.height].join();
      const still = ready && view === seen;
      seen = view;
      if (still && held !== view) {
        held = view;
        kept.forEach((paper, i) => {
          paper.width = canvas.width;
          paper.height = canvas.height;
          const p = paper.getContext('2d');
          p.imageSmoothingQuality = c.imageSmoothingQuality;
          p.setTransform(at);
          parts[i](p);
        });
      }
      const draw = (i) => {
        if (!still) return parts[i](c);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.drawImage(kept[i], 0, 0);
        c.setTransform(at);
      };
      draw(0);
      city.cars(c);
      draw(1);
      city.petals(c);
    };
    return { refresh };
  }

  // 디자인을 고를 때 보여 줄 작은 그림. 그림이 아직 안 왔으면 거짓
  function swatch(canvas, slot, style, pics) {
    const c = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    if (slot === 'wall') {
      c.scale(h / 1.8, h / 1.8);
      (WALLS[style] || shabby)(c, (w / h) * 1.8);
    } else if (slot === 'floor') {
      const k = h / 250;
      c.setTransform(k, 0, 0, k, w / 2, h / 2 - 6 * SY * k);
      c.transform(...FLOOR);
      (FLOORS[style] || dusty)(c, 6, 6);
    } else {
      const name = `${slot}-${style < 0 ? 'old' : style}${slot === 'window' ? '-l' : style < 0 ? '' : '-0'}`;
      const [dx, dy, wide, high] = pics.table[name];
      const k = Math.min(w / wide, h / high);
      c.setTransform(k, 0, 0, k, w / 2 - (dx + wide / 2) * k, h / 2 - (dy + high / 2) * k);
      return pics.paint(c, name, 0, 0);
    }
    return true;
  }

  // 매장 하나를 통째로 줄인 그림(지점을 고르는 창). 방과 가구, 그리고 그 동네의 나무 두 그루가 나온다.
  function small(canvas, stage, store, look) {
    const { w, d } = store;
    const { pics } = stage;
    const c = canvas.getContext('2d');
    const k = Math.min(canvas.width / ((w + d + 3) * SX), canvas.height / ((w + d + 1) * SY + (WALL + 0.8) * SZ));
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingQuality = 'high';
    c.setTransform(k, 0, 0, k, canvas.width / 2 - ((d - w) / 2) * SX * k, canvas.height - ((w + d + 1) * SY + BASE * SZ) * k);
    drawRoom(c, store, look, pics);
    const mid = (thing) => area(thing).reduce((a, b) => a + b);
    for (const thing of [...store.things].sort((a, b) => !!kindOf(b).flat - !!kindOf(a).flat || mid(a) - mid(b))) stage.paintThing(c, thing);
    const tree = root.CafeCity.PLACES[look.place || 0].park[0];
    for (const at of [[w + 1.4, 1.2], [1.2, d + 1.4]]) pics.paint(c, tree, ...spot(...at, -BASE));
  }

  root.CafeRoom = { create, pieces, swatch, small };
})(self);
