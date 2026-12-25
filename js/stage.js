// 매장 화면의 바탕. 캔버스 하나에 방과 가구, 사람, 고양이를 뒤에서부터 차례로 그리고, 끌어서 둘러보기와 두 손가락 확대를 맡는다.
// 게임 규칙은 모른다. 여러 파일이 함께 쓰는 약속이라 이름과 뜻을 바꾸지 않는다(매장-약속.md).
(function (root) {
  const F = root.CafeFloor;
  const { SX, SY, SZ, spot } = F;
  const WALL = 3.3; // 벽의 높이(칸)
  const INK = '#2e211d';
  const TAP = 8; // 이만큼(화면 픽셀) 움직이기 전에는 누른 것으로 본다
  const limit = (v, min, max) => Math.max(min, Math.min(max, v));

  // ---- 그림 묶음 ----
  // table은 이름 → [dx, dy, w, h, sx, sy, 파일]. dx, dy는 바닥에 닿는 점에서 그림 왼쪽 위까지의 거리(픽셀)이고, 뒤의 셋은 한 장에 여러 그림을 모았을 때만 쓴다.
  function book(folder, table) {
    const files = new Map();
    const has = (name) => Object.hasOwn(table, name);
    const file = (name) => {
      const key = table[name][6] || name;
      if (!files.has(key)) {
        const image = new Image();
        const entry = { image, ready: false };
        entry.done = new Promise((resolve) => {
          image.onload = () => resolve((entry.ready = true));
          image.onerror = () => resolve(false);
        });
        image.src = `${folder}${key}.webp`;
        files.set(key, entry);
      }
      return files.get(key);
    };
    return {
      table,
      has,
      load: (names = Object.keys(table)) => Promise.all(names.filter(has).map((name) => file(name).done)),
      // (px, py)는 바닥에 닿는 점. wide와 high로 납작하게, turn(라디안)으로 기울게 그린다. 그림이 없거나 아직 못 불러왔으면 거짓
      paint(ctx, name, px, py, { flip = false, wide = 1, high = 1, turn = 0, alpha = 1 } = {}) {
        if (!has(name)) return false;
        const { image, ready } = file(name);
        if (!ready) return false;
        const [dx, dy, w, h, sx = 0, sy = 0] = table[name];
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.translate(px, py);
        if (turn) ctx.rotate(turn);
        ctx.scale(flip ? -wide : wide, high);
        ctx.drawImage(image, sx, sy, w, h, dx, dy, w, h);
        ctx.restore();
        return true;
      },
    };
  }

  // ---- 그리기 도구. 모두 매장의 자리(칸)를 받는다 ----
  function shape(ctx, points, fill, line, width = 3) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...spot(...p));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  // 바닥의 네모
  const tiles = (ctx, [x0, y0, x1, y1], fill, line, width) => shape(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], fill, line, width);
  // 네모 상자. 그림이 아직 없는 가구를 대신한다.
  function block(ctx, [x0, y0, x1, y1], tall, fill, line = INK) {
    shape(ctx, [[x1, y0], [x1, y1], [x1, y1, tall], [x1, y0, tall]], fill, line);
    shape(ctx, [[x0, y1], [x1, y1], [x1, y1, tall], [x0, y1, tall]], fill, line);
    shape(ctx, [[x0, y1], [x1, y1], [x1, y1, tall], [x0, y1, tall]], 'rgb(92 56 64 / .18)');
    shape(ctx, [[x0, y0, tall], [x1, y0, tall], [x1, y1, tall], [x0, y1, tall]], fill, line);
  }

  // ---- 매장 화면 ----
  function create(box, store, { sky = '#cfe8f5', calm = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '카페 매장. 화살표 키로 둘러보고 더하기와 빼기 키로 확대해요.');
    box.append(canvas);
    const ctx = canvas.getContext('2d');
    const pics = book('images/store/', root.StorePics || {});
    const camera = { x: 0, y: 0, zoom: 0 }; // 화면 가운데에 오는 그림 자리와, 그림 1픽셀이 화면에서 몇 픽셀인지
    const items = new Set();
    const parts = new Map(); // `${가구 번호}:${조각 번호}` → 화면의 물건
    const frames = new Set();
    const under = new Set();
    const over = new Set();
    const downs = [];
    const taps = [];
    let width = 0;
    let height = 0;
    let ratio = 1;
    let drawn = []; // 마지막으로 그린 순서

    // ---- 카메라 ----
    let goal = null;
    let glide = null;
    const bounds = () => [-store.w * SX, -WALL * SZ, store.d * SX, (store.w + store.d) * SY];

    function settle() {
      const [left, top, right, bottom] = bounds();
      const least = Math.min(width / (right - left), height / (bottom - top), 0.5) * 0.94;
      camera.zoom = limit(camera.zoom, least, 1.2);
      const pad = 40 / camera.zoom;
      const axis = (v, from, to, half) => (to - from <= half * 2 ? (from + to) / 2 : limit(v, from + half, to - half));
      camera.x = axis(camera.x, left - pad, right + pad, width / 2 / camera.zoom);
      camera.y = axis(camera.y, top - pad, bottom + pad, height / 2 / camera.zoom);
    }

    // 화면의 (clientX, clientY)에 있던 곳이 그대로 있게 확대한다
    function zoomBy(times, clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const dx = (clientX ?? rect.left + width / 2) - rect.left - width / 2;
      const dy = (clientY ?? rect.top + height / 2) - rect.top - height / 2;
      const before = camera.zoom;
      goal = null;
      camera.zoom *= times;
      settle();
      camera.x += dx / before - dx / camera.zoom;
      camera.y += dy / before - dy / camera.zoom;
      settle();
    }

    // 그 칸이 화면 가운데에 오게 부드럽게 옮긴다
    function look(x, y, zoom = camera.zoom) {
      const [px, py] = spot(x, y);
      goal = { x: px, y: py, zoom };
      glide = null;
      if (!calm) return;
      Object.assign(camera, goal);
      goal = null;
      settle();
    }

    function moveCamera(dt) {
      if (goal) {
        const k = 1 - Math.exp(-dt * 7);
        const { x, y, zoom } = camera;
        for (const key of ['x', 'y', 'zoom']) camera[key] += (goal[key] - camera[key]) * k;
        settle();
        // 다 왔거나, 매장 끝에 막혀 더 갈 수 없으면 멈춘다
        if (dt && Math.hypot(camera.x - x, camera.y - y) < 0.1 && Math.abs(camera.zoom - zoom) < 0.0001) goal = null;
      } else if (glide) {
        camera.x -= glide[0] * dt;
        camera.y -= glide[1] * dt;
        glide = glide.map((v) => v * Math.exp(-dt * 5));
        if (Math.hypot(...glide) < 8) glide = null;
        settle();
      }
      // 물건을 든 손가락이 가장자리에 닿으면 그쪽으로 따라간다
      if (grab && grab.moved) {
        const rect = canvas.getBoundingClientRect();
        const pull = (at, from, size) => limit((at - from - size + 46) / 46, 0, 1) - limit((from + 46 - at) / 46, 0, 1);
        const [ax, ay] = [pull(grab.x, rect.left, rect.width), pull(grab.y, rect.top, rect.height)];
        if (ax || ay) {
          camera.x += (ax * 620 * dt) / camera.zoom;
          camera.y += (ay * 620 * dt) / camera.zoom;
          settle();
          grab.hold.move(pointAt(grab.x, grab.y));
        }
      }
    }

    // ---- 자리 바꾸기 ----
    function toWorld(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return [(clientX - rect.left - width / 2) / camera.zoom + camera.x, (clientY - rect.top - height / 2) / camera.zoom + camera.y];
    }
    // 매장의 자리 → 창에서의 [clientX, clientY]. 캔버스 위에 단추나 말풍선을 얹을 때 쓴다.
    function toPage(x, y, z = 0) {
      const rect = canvas.getBoundingClientRect();
      const [px, py] = spot(x, y, z);
      return [(px - camera.x) * camera.zoom + rect.left + width / 2, (py - camera.y) * camera.zoom + rect.top + height / 2];
    }
    function pointAt(clientX, clientY) {
      const [px, py] = toWorld(clientX, clientY);
      const [x, y] = F.tile(px, py);
      return { clientX, clientY, px, py, x, y, hit: (ok) => hit(px, py, ok) };
    }

    // 눈에서 뻗은 선이 네모 상자를 지나는지
    function inside({ area: [x0, y0, x1, y1], tall = 0 }, px, py) {
      const [x, y] = F.tile(px, py);
      return Math.max(x0 - x, y0 - y, 0) <= Math.min(x1 - x, y1 - y, (tall * SZ) / SY / 2);
    }
    // 그림 자리 (px, py)에 보이는 맨 앞의 물건. ok로 고를 것만 남긴다.
    function hit(px, py, ok = () => true) {
      for (let i = drawn.length - 1; i >= 0; i--) {
        const item = drawn[i];
        if (ok(item) && (item.hits ? item.hits(px, py) : inside(item, px, py))) return item;
      }
      return null;
    }

    // ---- 가구 ----
    // 조각의 그림 이름. 디자인이 여럿이면 -0(낡은 것은 -old), 돌린 그림이 따로 있으면 -t1이 붙는다.
    function nameOf(thing, pic) {
      const base = stage.dress(thing, pic) || (F.kindOf(thing).styles ? `${pic}-${thing.style < 0 ? 'old' : thing.style}` : pic);
      return pics.has(`${base}-t${thing.turn}`) ? `${base}-t${thing.turn}` : base;
    }
    const middle = ([x0, y0, x1, y1]) => spot((x0 + x1) / 2, (y0 + y1) / 2);

    function paintPart(c, thing, part, options) {
      const name = nameOf(thing, part.pic);
      if (pics.has(name)) return pics.paint(c, name, ...middle(part.area), options);
      const color = `hsl(${(F.kindOf(thing).name.charCodeAt(0) * 47) % 360} 62% 82%)`;
      block(c, part.area.map((v, i) => v + (i < 2 ? 0.08 : -0.08)), part.tall, color);
      const [px, py] = middle(part.area);
      c.font = '24px Jua, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = INK;
      return c.fillText(F.kindOf(thing).name, px, py - part.tall * SZ + 8);
    }
    // 매장에 없는 가구를 그린다(놓을 자리를 고르는 중일 때)
    const paintThing = (c, thing, options) => F.sortDraw(F.partsOf(thing)).forEach((part) => paintPart(c, thing, part, options));

    // 가구가 바뀐 뒤에 부른다. 같은 가구의 물건은 그대로 두고 자리만 고친다.
    function refresh() {
      const left = new Set(parts.keys());
      for (const thing of store.things) {
        F.partsOf(thing).forEach((part, i) => {
          const key = `${thing.n}:${i}`;
          left.delete(key);
          if (!parts.has(key)) parts.set(key, {});
          const extra = (tail) => pics.has(nameOf(thing, part.pic) + tail) && ((c) => pics.paint(c, nameOf(thing, part.pic) + tail, ...middle(part.area)));
          items.add(Object.assign(parts.get(key), { thing, part: i, area: part.area, tall: part.tall, flat: part.flat, draw: (c) => paintPart(c, thing, part), front: extra('-front'), shadow: extra('-shadow') }));
        });
      }
      for (const key of left) {
        items.delete(parts.get(key));
        parts.delete(key);
      }
    }

    // ---- 그리기 ----
    // 방 그림을 넣지 않았을 때의 밑그림
    function plainRoom(c) {
      shape(c, [[0, 0], [store.w, 0], [store.w, 0, WALL], [0, 0, WALL]], '#fdeadb', INK, 5);
      shape(c, [[0, 0], [0, store.d], [0, store.d, WALL], [0, 0, WALL]], '#f9dcc8', INK, 5);
      shape(c, [[0, store.door], [0, store.door + 1], [0, store.door + 1, 2.4], [0, store.door, 2.4]], '#a9d3b9', INK, 5);
      for (let y = 0; y < store.d; y++) for (let x = 0; x < store.w; x++) tiles(c, [x, y, x + 1, y + 1], (x + y) % 2 ? '#f6d9c4' : '#fbe6d4');
      tiles(c, [0, 0, store.w, store.d], null, INK, 5);
    }

    // 뒤에서 앞으로: 깔개, 가구와 사람과 고양이. on이 있으면 그 물건 바로 위에, 그 물건의 앞자락(front)보다는 뒤에 그린다.
    function arrange() {
      const flat = [];
      const base = [];
      const riders = new Map();
      for (const item of items) {
        if (item.hidden) continue;
        const under_ = item.on && !item.on.flat && !item.on.hidden && items.has(item.on) ? item.on : null;
        if (under_) riders.set(under_, [...(riders.get(under_) || []), item]);
        else (item.flat ? flat : base).push(item);
      }
      const mid = ({ area }) => area[0] + area[1] + area[2] + area[3];
      return { flat: flat.sort((a, b) => mid(a) - mid(b)), base: F.sortDraw(base), riders };
    }

    function draw() {
      const k = camera.zoom * ratio;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(k, 0, 0, k, canvas.width / 2 - camera.x * k, canvas.height / 2 - camera.y * k);
      ctx.imageSmoothingQuality = 'medium';
      stage.room(ctx);
      const { flat, base, riders } = arrange();
      drawn = [];
      const put = (item) => {
        drawn.push(item);
        item.draw(ctx);
        for (const rider of riders.get(item) || []) put(rider);
        if (item.front) item.front(ctx);
      };
      flat.forEach(put);
      for (const fn of under) fn(ctx);
      for (const item of items) if (item.shadow && !item.hidden) item.shadow(ctx);
      base.forEach(put);
      for (const item of drawn) if (item.over) item.over(ctx);
      for (const fn of over) fn(ctx);
    }

    // ---- 시간 ----
    let running = 0;
    let last = 0;
    function frame(now) {
      running = requestAnimationFrame(frame);
      const dt = limit((now - last) / 1000, 0, 0.05);
      last = now;
      moveCamera(dt);
      for (const fn of frames) fn(dt, now);
      if (width && height) draw();
    }
    function start() {
      if (running) return;
      last = performance.now();
      running = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(running);
      running = 0;
      goal = glide = null;
      letGo(true);
      fingers.clear();
    }

    // ---- 손가락 ----
    const fingers = new Map(); // 누르고 있는 손가락 → 마지막 자리
    let grab = null; // 물건을 잡은 손가락 { id, hold, x, y, fromX, fromY, moved }
    let swipe = null; // 화면을 끄는 손가락 { far, since, x, y, speed }

    function letGo(cancelled) {
      if (!grab) return;
      const { hold, x, y } = grab;
      grab = null;
      if (cancelled) { if (hold.cancel) hold.cancel(); } else hold.up(pointAt(x, y));
    }

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      const { pointerId: id, clientX: x, clientY: y } = event;
      canvas.setPointerCapture(id);
      fingers.set(id, [x, y]);
      goal = glide = null;
      if (grab && grab.moved) return;
      letGo(true); // 물건을 아직 끌지 않았으면 놓아주고 두 손가락으로 확대한다
      swipe = fingers.size === 1 ? { far: 0, since: event.timeStamp, x, y, speed: [0, 0] } : null;
      if (!swipe) return;
      const point = pointAt(x, y);
      for (const { fn } of downs) {
        const hold = fn(point);
        if (!hold) continue;
        grab = { id, hold, x, y, fromX: x, fromY: y, moved: false };
        swipe = null;
        return;
      }
    });

    canvas.addEventListener('pointermove', (event) => {
      const { pointerId: id, clientX: x, clientY: y } = event;
      const before = fingers.get(id);
      if (!before) return;
      fingers.set(id, [x, y]);
      if (grab) {
        if (grab.id !== id) return;
        Object.assign(grab, { x, y, moved: grab.moved || Math.hypot(x - grab.fromX, y - grab.fromY) > TAP });
        grab.hold.move(pointAt(x, y));
        return;
      }
      const [dx, dy] = [x - before[0], y - before[1]];
      if (fingers.size === 2) {
        const other = [...fingers].find(([key]) => key !== id)[1];
        const from = Math.hypot(before[0] - other[0], before[1] - other[1]);
        zoomBy(Math.hypot(x - other[0], y - other[1]) / Math.max(from, 1), (x + other[0]) / 2, (y + other[1]) / 2);
        camera.x -= dx / 2 / camera.zoom;
        camera.y -= dy / 2 / camera.zoom;
        settle();
      } else if (swipe) {
        swipe.far = Math.max(swipe.far, Math.hypot(x - swipe.x, y - swipe.y));
        if (swipe.far <= TAP) return;
        const dt = Math.max(1, event.timeStamp - (swipe.at || swipe.since)) / 1000;
        swipe.at = event.timeStamp;
        swipe.speed = [dx, dy].map((v, i) => swipe.speed[i] * 0.6 + (v / dt / camera.zoom) * 0.4);
        camera.x -= dx / camera.zoom;
        camera.y -= dy / camera.zoom;
        settle();
      }
    });

    const lift = (event) => {
      const { pointerId: id } = event;
      if (!fingers.delete(id)) return;
      if (grab) {
        if (grab.id === id) letGo(event.type === 'pointercancel');
        return;
      }
      if (swipe && event.type === 'pointerup') {
        if (swipe.far <= TAP) {
          const point = pointAt(event.clientX, event.clientY);
          taps.some(({ fn }) => fn(point));
        } else if (!calm && event.timeStamp - swipe.at < 60) glide = swipe.speed;
      }
      swipe = null;
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      zoomBy(Math.exp(-event.deltaY * 0.0014), event.clientX, event.clientY);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('keydown', (event) => {
      const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (move) {
        event.preventDefault();
        goal = null;
        camera.x += (move[0] * 90) / camera.zoom;
        camera.y += (move[1] * 90) / camera.zoom;
        settle();
      } else if (event.key === '+' || event.key === '=') zoomBy(1.2);
      else if (event.key === '-') zoomBy(1 / 1.2);
    });

    // rank가 큰 것부터 묻는다
    const listen = (list) => (fn, rank = 0) => {
      const entry = { fn, rank };
      list.push(entry);
      list.sort((a, b) => b.rank - a.rank);
      return () => list.splice(list.indexOf(entry), 1);
    };

    new ResizeObserver(() => {
      const first = !width;
      ({ width, height } = canvas.getBoundingClientRect());
      if (!width || !height) return;
      ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      if (first && !camera.zoom) {
        camera.zoom = limit(width / 1000, 0.34, 0.8);
        [camera.x, camera.y] = spot(store.w / 2, store.d / 2);
      }
      settle();
      draw();
    }).observe(canvas);

    const stage = {
      canvas, store, camera, pics, items, frames, under, over,
      room: plainRoom,
      dress: () => '', // 가구의 그림을 바꿔 낄 때 넣는다: (thing, pic) → 그림 이름
      add: (item) => { items.add(item); return item; },
      remove: (item) => items.delete(item),
      part: (n, i = 0) => parts.get(`${n}:${i}`) || null,
      onDown: listen(downs),
      onTap: listen(taps),
      refresh, draw, start, stop, look, zoomBy, toWorld, toPage, pointAt, hit, inside, paintThing, tiles, block,
    };
    refresh();
    return stage;
  }

  root.CafeStage = { WALL, INK, book, create, shape, tiles, block };
})(self);
