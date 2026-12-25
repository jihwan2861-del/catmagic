// 매장 바깥의 도시. 벽 뒤에는 이웃 건물이, 매장 앞 두 변에는 보도와 차도가, 길 건너에는 공원이 있다.
// 건물과 물건은 블렌더 그림이고(blender/city.py), 땅은 같은 색과 선으로 여기서 그린다. 자리는 모두 매장의 크기를 따라 정한다.
(function (root) {
  const { INK, shape } = root.CafeStage;
  const { SX, SY, SZ, spot } = root.CafeFloor;
  const GROUND = -0.34; // 보도의 높이(칸). 매장 바닥판의 아랫면과 같다
  const STREET = -0.46; // 차도의 높이
  const WALK = 2.3; // 매장 앞 보도, 차도, 건너편 보도의 너비
  const ROAD = 4.4;
  const FAR = 1.7;
  const OUT = WALK + ROAD; // 매장에서 건너편까지
  const BEHIND = 1.35; // 벽에서 이웃 건물까지
  const BACK = -16; // 뒤쪽 땅의 끝
  const AWAY = 60; // 앞쪽 땅은 여기까지
  const HAZE = 'rgb(207 232 245 / .24)'; // 이웃 건물을 하늘빛으로 살짝 덮어 카페가 먼저 보이게 한다

  // 이웃 건물의 바닥 크기 [x, y]. 번호는 그림 이름(city-house-번호)이고 blender/city.py와 같은 순서다
  const HOUSES = [[3.4, 3.4], [3.4, 3.3], [3.5, 3.4], [3.5, 3.5], [3.3, 3.3], [2.9, 2.9]];
  // 지점마다 다른 동네. corner는 뒤 모서리에 서는 건물, rows는 거기서부터 세우는 차례(왼쪽 벽, 오른쪽 벽), petals는 날리는 꽃잎의 수
  const [GREEN, PINK] = ['city-tree-0', 'city-tree-1'];
  const PLACES = [
    { corner: 2, rows: [[1, 4, 0, 3, 5, 2], [4, 0, 1, 5, 3, 2]], pot: 'city-pot', park: [GREEN, GREEN, PINK, '', 'yard-garden', GREEN, 'yard-tuft', ''], petals: 0 },
    { corner: 5, rows: [[0, 4, 3, 1, 2, 5], [3, 4, 1, 0, 5, 2]], pot: 'city-pot-pink', park: [PINK, PINK, GREEN, '', 'yard-garden', PINK, 'yard-tuft', PINK], petals: 40 },
  ];

  // 길가의 물건 [그림, 매장에서 앞으로, 벽을 따라]: 왼쪽 보도, 오른쪽 보도
  // 매장 바로 앞에는 키가 작은 것만 둔다. 큰 것은 매장 바닥을 가리지 않는 양 끝과 길 건너에 둔다.
  const NEAR = [
    [['city-lamp', 1.85, 0.2], ['pot', 1.8, 3.1], ['yard-sign', 1.85, 5.6], ['city-bench-t1', 1.15, 8.0], ['pot', 1.8, 10.3], ['city-hydrant', 1.85, 12.4], ['city-flower-t1', 0.62, 13.6], ['pot', 1.8, 15.6], ['city-bench-t1', 1.15, 18.0]],
    [['city-lamp', 1.85, 0.2], ['city-flower-t0', 0.62, 2.2], ['pot', 1.8, 3.7], ['yard-mail', 1.7, 9.2], ['pot', 1.8, 11.2], ['city-flower-t0', 0.62, 12.6], ['city-bench-t0', 1.15, 14.6], ['pot', 1.8, 16.8], ['city-hydrant', 1.85, 18.8]],
  ];
  const VAN = 7.2; // 오른쪽 길가에 세워 둔 배달차

  // 늘 같은 자리에 나오는 어수선함(0~1)
  const some = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 217.3) * 24634.6345; return v - Math.floor(v); };
  const behind = (p, q) => p[1] + p[2] - q[1] - q[2]; // 뒤에 있는 것부터

  // 벽 하나의 뒤에 세울 건물 [그림, x, y]. 들어가는 만큼 세우고 틈을 똑같이 나눈다.
  function row(order, long, side) {
    const line = [];
    let left = long + BEHIND + 0.25; // 매장 앞 끝까지
    for (const i of order) {
      if (HOUSES[i][side] > left + 0.01) break;
      line.push(i);
      left -= HOUSES[i][side];
    }
    let at = -BEHIND;
    return line.map((i) => {
      const size = HOUSES[i];
      at += left / line.length + size[side];
      const [along, across] = [at - size[side] / 2, -BEHIND - size[1 - side] / 2];
      return [`city-house-${i}`, ...(side ? [across, along] : [along, across])];
    });
  }

  // 매장 크기와 동네에 맞춰 세워 둘 것들 [그림, x, y]: 이웃 건물, 매장 앞, 길 건너, 서 있는 차
  function plan({ w, d }, place = 0) {
    const { corner, rows, pot, park } = PLACES[place];
    const [left, right] = [w + OUT, d + OUT]; // 건너편 구역이 시작되는 곳
    const near = NEAR.flatMap((list, side) => list.filter(([, , t]) => t < (side ? w : d) + 0.6)
      .map(([name, out, t]) => [name === 'pot' ? pot : name, ...(side ? [t, d + out] : [w + out, t])]));
    const far = [['city-signal', left + 0.7, d + WALK - 0.9], ['city-signal', w + WALK - 0.9, right + 0.7]];
    for (let k = 0; k < 5; k++) far.push(['city-lamp', left + 0.75, d - 5 - k * 7], ['city-lamp', w - 5 - k * 7, right + 0.75]);
    // 공원 세 곳의 나무와 꽃밭. 길에 닿은 보도는 비워 둔다.
    const lawn = FAR + 1.2;
    for (let a = 0; a < 7; a++) {
      for (let b = 0; b < 12; b++) {
        const [name, more] = [park[Math.floor(some(a, b) * park.length)], park[Math.floor(some(b + 20, a) * park.length)]];
        const [x, y] = [lawn + a * 3.3 + some(a + 40, b) * 1.7, lawn + b * 3.3 + some(b + 80, a) * 1.7];
        if (name && d + WALK - y > BACK) far.push([name, left + x, d + WALK - y]);
        if (more && w + WALK - y > BACK) far.push([more, w + WALK - y, right + x]);
        if (name && b < 7) far.push([name, left + x, right + y]);
      }
    }
    return {
      houses: [[`city-house-${corner}`, ...HOUSES[corner].map((size) => -BEHIND - size / 2)], ...row(rows[0], w, 0), ...row(rows[1], d, 1)],
      near: near.sort(behind),
      far: far.sort(behind),
      van: ['city-van', VAN, d + WALK + ROAD * 0.24],
    };
  }

  // ---- 땅 ----
  // 모서리 하나를 둥글게 깎은 네모 구역의 둘레. round는 깎을 모서리(0 뒤, 1 왼쪽, 2 앞, 3 오른쪽)
  function lot([x0, y0, x1, y1], round, r) {
    return [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]].flatMap(([x, y, a, b], i) => {
      if (i !== round) return [[x, y]];
      const arc = Array.from({ length: 9 }, (_, k) => (k * Math.PI) / 16).map((t) => [x + a * r * (1 - Math.cos(t)), y + b * r * (1 - Math.sin(t))]);
      return i % 2 ? arc.reverse() : arc;
    });
  }
  const level = (points, z) => points.map(([x, y]) => [x, y, z]);

  // 네모 여러 개를 한 번에 칠한다
  function rects(c, z, color, list) {
    c.beginPath();
    for (const [x0, y0, x1, y1] of list) {
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](...spot(x, y, z)));
      c.closePath();
    }
    c.fillStyle = color;
    c.fill();
  }

  // 연석을 두른 보도 구역. tile은 보도 위에 더 그리는 것
  function pave(c, area, round, tile) {
    const [x0, y0, x1, y1] = area;
    const edge = lot(area, round, 1.5);
    const t = 0.17;
    shape(c, level(edge, STREET), '#cdbab2', INK, 5);
    shape(c, level(edge, GROUND), '#fffaf1', INK, 5);
    shape(c, level(lot([x0 + t, y0 + t, x1 - t, y1 - t], round, 1.5 - t), GROUND), '#f6e6d8', '#d9c4b5', 2.6);
    if (!tile) return;
    c.save();
    c.clip();
    tile();
    c.restore();
  }

  function ground(c, { w, d }) {
    const [left, right] = [w + OUT, d + OUT];
    shape(c, level([[BACK, d], [w, d], [w, BACK], [w + AWAY, BACK], [w + AWAY, d + AWAY], [BACK, d + AWAY]], STREET), '#bab4c8');
    // 가운데 점선과 횡단보도
    const [mx, my] = [w + WALK + ROAD / 2, d + WALK + ROAD / 2];
    const dash = [];
    for (let k = 0; k < 14; k++) {
      for (const at of [-1.6 - k * 1.8, OUT + 1.5 + k * 1.8]) dash.push([mx - 0.07, d + at, mx + 0.07, d + at + 1], [w + at, my - 0.07, w + at + 1, my + 0.07]);
    }
    rects(c, STREET, '#ffe2a0', dash);
    const zebra = [];
    for (let k = 0; k < 8; k++) {
      const at = WALK + 0.24 + k * 0.52;
      zebra.push([w + at, d - 0.05, w + at + 0.3, d + 1.45], [w - 0.05, d + at, w + 1.45, d + at + 0.3]);
    }
    rects(c, STREET, '#fffaf3', zebra);

    // 건너편 공원 셋. 길에 닿은 쪽에만 보도가 있다.
    for (const [area, round, [a, b, p, q]] of [
      [[left, BACK, w + AWAY, d + WALK], 3, [FAR, 0, 0, FAR]],
      [[BACK, right, w + WALK, d + AWAY], 1, [0, FAR, FAR, 0]],
      [[left, right, w + AWAY, d + AWAY], 0, [FAR, FAR, 0, 0]],
    ]) {
      pave(c, area, round);
      shape(c, level(lot([area[0] + a, area[1] + b, area[2] - p, area[3] - q], round, 1.2), GROUND), '#b9d99a', INK, 4);
    }
    // 카페가 있는 구역. 보도블록과 노란 점자블록이 깔려 있다.
    pave(c, [BACK, BACK, w + WALK, d + WALK], 2, () => {
      c.strokeStyle = '#e5d0c0';
      c.lineWidth = 2.6;
      c.beginPath();
      const line = (...points) => points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...spot(...p, GROUND)));
      for (const at of [0.8, 1.6]) line([w + at, BACK], [w + at, d + at], [BACK, d + at]);
      for (let at = WALK; at > -24; at -= 0.8) {
        line([w, d + at], [w + WALK, d + at]);
        line([w + at, d], [w + at, d + WALK]);
      }
      c.stroke();
      rects(c, GROUND, '#ffe3a1', [[w + 1.62, BACK, w + 1.86, d + 1.86], [BACK, d + 1.62, w + 1.62, d + 1.86]]);
    });
  }

  // ---- 먼 건물. 작게 그려 두고 늘려 써서 멀리 있는 것처럼 흐릿하다 ----
  const TONES = [['#c4dcee', '#b4cfe6', '#d6e8f4', '#e4f1f9'], ['#b7cfe8', '#a5c0df', '#cbdff0', '#dcebf6']]; // 뒷줄, 앞줄: 왼쪽 면, 오른쪽 면, 지붕, 창
  function skyline({ w, d }) {
    const [k, step] = [0.34, 4.2];
    const [x0, y0] = [-(w + 13) * SX, -26 * SY - 10 * SZ];
    const sheet = document.createElement('canvas');
    sheet.width = Math.ceil((w + d + 26) * SX * k);
    sheet.height = Math.ceil((Math.max(w, d) * SY + 200 - y0) * k);
    const c = sheet.getContext('2d');
    c.scale(k, k);
    c.translate(-x0, -y0);
    const boxes = [];
    for (let i = -3; i * step < w + 8; i++) for (let j = -3; j * step < d + 8; j++) if (Math.min(i, j) < -1) boxes.push([i, j]);
    for (const [i, j] of boxes.sort((p, q) => p[0] + p[1] - q[0] - q[1])) {
      const near = Math.min(i, j) + 3; // 0은 뒷줄, 1은 앞줄
      const [size, tall] = [2.7 + some(i, j) * 0.9, (near ? 5 : 6.4) + some(j, i) * 3.4];
      const [a, b] = [i * step, j * step];
      const [p, q] = [a + size, b + size];
      const [front, side, roof, glass] = TONES[near];
      shape(c, [[a, q], [p, q], [p, q, tall], [a, q, tall]], front);
      shape(c, [[p, b], [p, q], [p, q, tall], [p, b, tall]], side);
      shape(c, [[a, b, tall], [p, b, tall], [p, q, tall], [a, q, tall]], roof);
      c.beginPath();
      for (let z = tall - 1; z > 1.5; z -= 1) {
        for (let u = 0.35; u + 0.5 < size; u += 0.8) {
          for (const quad of [[[a + u, q, z], [a + u + 0.42, q, z], [a + u + 0.42, q, z + 0.55], [a + u, q, z + 0.55]], [[p, b + u, z], [p, b + u + 0.42, z], [p, b + u + 0.42, z + 0.55], [p, b + u, z + 0.55]]]) {
            quad.forEach((at, n) => c[n ? 'lineTo' : 'moveTo'](...spot(...at)));
            c.closePath();
          }
        }
      }
      c.fillStyle = glass;
      c.fill();
    }
    return { sheet, x: x0, y: y0, k };
  }
  const CLOUDS = [[-1500, -1250, 1.1], [-500, -2150, 0.9], [700, -2300, 1.1], [1750, -1450, 1], [-2300, -1900, 1.2], [2500, -2250, 1.2], [-1100, -2900, 1], [1300, -3050, 0.9]]; // [x, y, 크기]

  // stage의 매장 둘레에 도시를 그린다. back 다음에 매장을 그리고, near부터 petals까지 차례로 부른다. 움직이는 것은 cars와 petals뿐이다.
  // where()는 지금 보고 있는 동네의 번호(0부터). calm이면 차와 꽃잎도 움직이지 않는다.
  function create(stage, where = () => 0, calm = false) {
    const { store, pics, canvas } = stage;
    let now = {}; // 지금 매장의 크기와 동네에 맞춘 도시
    function city() {
      const { w, d } = store;
      const place = PLACES[where()] ? where() : 0;
      if (now.w !== w || now.d !== d) now = { w, d, skyline: skyline(store) };
      if (now.place !== place) Object.assign(now, plan(store, place), { place });
      return now;
    }

    // 화면에 들어오는 것만 그린다. list는 [그림, x, y]
    function put(c, list, z = GROUND) {
      const { a: k, e, f } = c.getTransform();
      const [left, top, right, bottom] = [-e / k, -f / k, (canvas.width - e) / k, (canvas.height - f) / k];
      for (const [name, x, y] of list) {
        if (!pics.has(name)) continue;
        const [px, py] = spot(x, y, z);
        const [dx, dy, w, h] = pics.table[name];
        if (px + dx < right && px + dx + w > left && py + dy < bottom && py + dy + h > top) pics.paint(c, name, px, py);
      }
    }

    const seconds = () => performance.now() / 1000;
    // 노란 택시가 이따금 지나간다
    const taxi = () => ['city-taxi', store.w + WALK + ROAD * 0.75, calm ? 3 : BACK - 2 + ((seconds() + 6.4) % 32) * 2.6];

    // 길가의 나무에서 꽃잎이 떨어져 잠시 누워 있다가 사라진다
    function petals(c) {
      const count = calm ? 0 : PLACES[city().place].petals;
      c.fillStyle = '#ffc4d4';
      c.beginPath();
      for (let i = 0; i < count; i++) {
        const go = (seconds() / (8 + some(i) * 5) + some(i, 9)) % 1;
        const [out, along] = [WALK + 0.4 + some(i, 2) * (ROAD + 4), some(i, 5) * (i % 2 ? store.d : store.w)];
        const [px, py] = spot(...(i % 2 ? [store.w + out, along] : [along, store.d + out]), GROUND + Math.max(0, 1 - go * 1.4) * 2.2);
        const [x, size] = [px + Math.sin(Math.min(go, 0.71) * 11 + i) * 34, Math.min(1, (1 - go) * 8, go * 12)];
        const turn = Math.min(go, 0.71) * 9 + i;
        c.moveTo(x + Math.cos(turn) * 11 * size, py + Math.sin(turn) * 11 * size);
        c.ellipse(x, py, 11 * size, 6.5 * size, turn, 0, 7);
      }
      c.fill();
    }

    return {
      back(c) {
        const { w, d, houses, skyline: { sheet, x, y, k } } = city();
        for (const [cx, cy, size] of CLOUDS) pics.paint(c, 'yard-cloud', cx, cy, { wide: size, high: size });
        ground(c, store);
        c.drawImage(sheet, x, y, sheet.width / k, sheet.height / k);
        put(c, houses);
        // 이웃 건물 위에 하늘빛을 한 겹 덮는다
        const edge = [[w + 0.4, -5], [w + 0.4, -BEHIND], [-BEHIND, -BEHIND], [-BEHIND, d + 0.4], [-5, d + 0.4]].map(([a, b]) => spot(a, b, GROUND));
        c.beginPath();
        for (const p of [[edge[0][0], -9000], ...edge, [edge[4][0], -9000]]) c.lineTo(...p);
        c.fillStyle = HAZE;
        c.fill();
      },
      near: (c) => put(c, city().near),
      cars: (c) => put(c, [city().van, taxi()].sort(behind), STREET),
      far: (c) => put(c, city().far),
      petals,
    };
  }

  root.CafeCity = { PLACES, HOUSES, GROUND, plan, create };
})(self);
