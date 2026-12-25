// 큰 매장의 화면: 매장을 보여 주고, 가구를 사서 놓고 옮기고, 벽과 바닥을 꾸민다. 규칙은 store.js와 cafe.js에 있다.
(function (root) {
  const F = root.CafeFloor;
  const Store = root.CafeStore;
  const Cafe = root.CafeRules;
  const { Ui, CatShop: Shop, CatPlayer: Player, CafeRoom: Room, CafeBranch: Branch } = root;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SOUNDS = {
    pick: [[420, 560, 0, 0.07]],
    put: [[260, 620, 0, 0.16], [620, 480, 0.13, 0.09]],
    buy: [[784, 790, 0, 0.1], [1047, 1060, 0.09, 0.2]],
    fix: [[523, 530, 0, 0.12], [659, 665, 0.09, 0.12], [880, 900, 0.18, 0.24]],
    wrong: [[210, 150, 0, 0.14]],
  };
  const START_LOOK = [5.9, 3.9]; // 카페를 처음 열었을 때 화면 가운데에 오는 칸
  const OWNER_TOP = 34; // 계산대에 선 점장의 머리 꼭대기가 그림에서 있는 높이
  // 고칠 곳에 뜨는 분홍색 +의 자리. 계산대와 테이블은 그 가구 위에 뜬다.
  const FIX_AT = { wall: [4.05, 0, 2.8], floor: [8.6, 4.6, 0], window: [2.5, 0, 1.6], lamp: [0.62, 0.62, 2.25] };
  const LOOK_AT = { wall: [2.6, 2.6], floor: [6.2, 5.6], window: [2.6, 2.6], lamp: [2.2, 2.2] }; // 고르는 동안 볼 곳

  let saved;
  let save;
  let voice;
  let tell; // 바깥 화면에 알릴 일: coins() 코인이 바뀌었다, cat(id) 고양이를 눌렀다, empty() 빈 곳을 눌렀다, fixed() 한 곳을 고쳤다, mode() 꾸미기를 시작하거나 마쳤다, seen() 새로 열린 것을 봤다, grow() 매장을 넓히고 싶다
  let stage = null;
  let life = null;

  let decorating = false;
  let tab = 'goods'; // 꾸미기 목록: goods 가구, box 보관함, room 벽과 바닥
  // 손에 든 가구. thing은 지금 보이는 모습, from은 새것(new), 보관함(box), 매장(floor), index는 보관함 번호, was는 들기 전 모습,
  // mid는 가운데를 두려는 자리, item은 매장에 세워 둔 반투명한 물건, cells는 차지하는 칸과 놓을 수 있는지
  let hand = null;
  let slot = ''; // 고르는 중인 벽지, 바닥, 창문, 조명
  let trying = 0; // 그 자리에 미리 보여 주는 디자인
  let quick = false; // 분홍색 +로 들어왔다. 고치고 나면 목록을 거치지 않고 나간다
  let painting = 0; // 작은 그림을 그린 횟수

  const slotOf = (id) => Cafe.SLOTS.find((s) => s.id === id);
  const pull = (v, min, max) => Math.max(min, Math.min(max, v));
  const roomLook = () => ({ ...Object.fromEntries(Cafe.SLOTS.filter((s) => !s.thing).map((s) => [s.id, s.id === slot ? trying : Cafe.styleOf(saved, s.id)])), open: Cafe.isOpen(saved), place: (saved.branch || 1) - 1 });

  // ---- 매장 ----
  // 화면 바탕은 한 번만 만들고 계속 쓴다. 그림은 미리 받아 둔다.
  function build() {
    if (stage) return;
    stage = root.CafeStage.create($('store-box'), saved.store, { calm: calm.matches });
    stage.dress = (thing, pic) => (pic === 'bowl' && saved.food ? 'bowl-full' : '');
    Room.create(stage, roomLook, calm.matches);
    lookHome();
    stage.under.add(drawTiles);
    stage.over.add(drawHand);
    stage.frames.add(placeFixes);
    stage.onDown(grabHand, 20);
    stage.onTap(tapFloor, 20);
    stage.onTap(() => tell.empty(), -1);
  }

  // 매장에 처음 들어왔을 때 보는 곳
  function lookHome() {
    const zoom = pull(Math.min(innerWidth / 1000, innerHeight / 1500), 0.36, 0.7);
    const [x, y] = F.spot(...START_LOOK);
    const top = OWNER_TOP + (innerHeight / 2 - (innerWidth < 600 ? 140 : 104)) / zoom; // 낮은 화면에서는 점장과 그 말풍선이 잘리지 않게 더 위를 본다
    Object.assign(stage.camera, { x, y: Math.min(y, top), zoom });
  }

  // 매장과 고양이, 손님 그림을 미리 받는다. onPart(얼마나 받았는지 0~1)
  let loading = null;
  function load(onPart = () => {}) {
    if (loading) return loading;
    build();
    const people = root.CafeStage.book('images/actors/', root.ActorPics); // 손님 그림은 life-view.js가 쓴다. 브라우저에 먼저 받아 두기만 한다.
    const jobs = [stage.pics, people].flatMap((pics) => Object.keys(pics.table).map((name) => () => pics.load([name])));
    let done = 0;
    loading = Promise.all(jobs.map((job) => job().then(() => onPart(++done / jobs.length))));
    return loading;
  }

  // key가 있으면 그 가구가 골라진 꾸미기를 연다
  function open(key) {
    build();
    life = root.CafeLife.create({
      stage, voice, calm: calm.matches,
      cats: () => saved.room.map((id) => ({ ...Shop.CATS[id], ...saved.cats[id] })),
      open: () => Cafe.isOpen(saved),
      onCoins: (amount) => { saved.coins += amount; save(); tell.coins(); },
      onCat: (id) => tell.cat(id),
      onOwner: () => { const line = Cafe.CHATS[Math.floor(Math.random() * Cafe.CHATS.length)]; life.say(line.text, line.face); },
    });
    drawFixes();
    stage.start();
    if (key) place(key);
  }

  function close() {
    if (decorating) finish();
    life.stop();
    life = null;
    stage.stop();
  }

  // 다른 지점으로 간다. change가 저장 내용을 그 지점의 것으로 바꾼다.
  function move(change) {
    close();
    change();
    stage.refresh();
    lookHome();
    open();
  }

  // 매장이 넓어졌거나 매장에 나온 고양이가 바뀌었다
  function refresh() {
    life.refresh();
    if (decorating && !hand && !slot) drawList();
  }

  // 고양이가 있는 곳으로 간다. 아래에 뜨는 카드에 가리지 않게 조금 위에 보이게 한다.
  function visit(id) {
    const at = life.where(id);
    if (at) stage.look(at[0] + 0.55 / stage.camera.zoom, at[1] + 0.55 / stage.camera.zoom);
  }

  // ---- 고칠 곳 ----
  const oldThing = (id) => saved.store.things.find((t) => t.id === id && t.style < 0);

  // 그 자리의 디자인을 고르는 판을 바로 연다
  function fix(id) {
    const { thing } = slotOf(id);
    if (!decorating) { start(); quick = true; }
    if (!thing) return openSlot(id);
    take(oldThing(thing), 'floor');
    hand.thing.style = 0; // 첫 디자인부터 보여 준다
    drawSheet();
  }

  function drawFixes() {
    const left = Cafe.SLOTS.filter((s) => !Cafe.isDone(saved, s));
    $('fixes').innerHTML = left.map((s) => `<button type="button" data-slot="${s.id}" class="ui-icon-btn" aria-label="${s.name} 고치기">${Ui.icon('plus')}</button>`).join('');
  }

  // 꾸미는 동안에는 가구를 가리지 않게 숨긴다
  function placeFixes() {
    const box = $('fixes');
    box.hidden = decorating;
    if (box.hidden || !box.firstChild) return;
    const { left, top } = stage.canvas.getBoundingClientRect();
    const scale = pull(stage.camera.zoom / 0.34, 0.6, 1);
    for (const button of box.children) {
      const { id, thing } = slotOf(button.dataset.slot);
      const old = thing && oldThing(thing);
      if (thing && !old) continue;
      const [x, y] = stage.toPage(...(old ? [...Store.middleOf(old), 0.9] : FIX_AT[id]));
      // 자리는 translate로 준다. transform으로 주면 커졌다 작아지는 움직임(scale)이 자리까지 흔든다
      button.style.translate = `${x - left}px ${y - top}px`;
      button.style.transform = `scale(${scale})`;
    }
  }

  // 처음 고치는 안내가 밝게 비출 계산대의 자리(화면의 네모). 고르는 판이 열려 있으면 손에 든 계산대다. 없으면 null
  function counterBox() {
    const thing = decorating ? hand && hand.thing.id === 'counter' && hand.thing : oldThing('counter');
    if (!thing) return null;
    const [x0, y0, x1, y1] = F.area(thing);
    const spots = [0, 2.1].flatMap((z) => [[x0, y0], [x0, y1], [x1, y0], [x1, y1]].map(([x, y]) => stage.toPage(x, y, z)));
    const [xs, ys] = [0, 1].map((i) => spots.map((spot) => spot[i]));
    const { left, top, right, bottom } = stage.canvas.getBoundingClientRect();
    const head = decorating ? $('home-top').getBoundingClientRect().bottom + 8 : top; // 꾸미는 동안에는 위쪽 줄이 매장을 가린다
    return { left: Math.max(left, Math.min(...xs) - 8), top: Math.max(head, Math.min(...ys)), right: Math.min(right, Math.max(...xs) + 8), bottom: Math.min(bottom, Math.max(...ys) + 8) };
  }

  // ---- 꾸미기 시작과 끝 ----
  function start() {
    decorating = true;
    life.pause(true);
    $('decor').hidden = false;
    $('home').classList.add('decorating');
    tell.mode();
    drawList();
  }

  function finish() {
    letGo();
    slot = '';
    quick = decorating = false;
    $('decor').hidden = true;
    $('home').classList.remove('decorating');
    tell.mode();
    life.refresh();
    life.pause(false);
  }

  // 뒤로 가기. 한 단계씩 물러난다. 물러날 곳이 없으면 거짓
  function back() {
    if (!decorating) return false;
    if (hand || slot) leaveSheet();
    else finish();
    return true;
  }

  // 고르던 것을 그만두고 목록으로 간다
  function leaveSheet() {
    letGo();
    slot = '';
    if (quick) return finish();
    drawList();
  }

  // ---- 목록 ----
  // state는 카드의 모습: is-locked 잠김, is-new 새로 열림, is-off 코인이 모자람. 모양은 css/ui.css에 있다.
  const coin = Ui.icon('coin');
  const card = (id, name, note, state = '') => `<button type="button" class="ui-card ${state}" data-card="${id}"><canvas width="208" height="136" aria-hidden="true"></canvas><strong>${name}</strong><small>${note}</small></button>`;
  // 새로 열렸는데 아직 보지 않은 것이 있는지. 디자인이 여럿이면 하나라도 있으면 참이다
  const isNew = (id) => saved.player.fresh.some((key) => key.split(':')[0] === id);
  function see(key) {
    if (!saved.player.fresh.includes(key)) return;
    Player.see(saved, [key]);
    save();
    tell.seen();
  }

  // 가구 카드. 열려 있는 것이 앞에, 잠긴 것은 열리는 차례로 뒤에 온다.
  function goodsCards() {
    const lockOf = ({ id }) => Player.lockOf(saved, Store.keyOf(id));
    return [...Store.GOODS].sort((a, b) => lockOf(a) - lockOf(b)).map((goods) => {
      const { id, only } = goods;
      const lock = lockOf(goods);
      const price = Store.priceOf(id);
      const state = lock ? 'is-locked' : [isNew(Store.slotOf(id) || id) && 'is-new', !only && saved.coins < price && 'is-off'].filter(Boolean).join(' ');
      return card(id, F.kindOf({ id }).name, lock ? `Lv.${lock}에 열려요` : only ? '디자인' : `${coin}${price}`, state);
    });
  }

  function drawList() {
    $('decor-list').hidden = false;
    $('decor-sheet').hidden = true;
    for (const button of document.querySelectorAll('#decor [data-tab]')) button.setAttribute('aria-pressed', button.dataset.tab === tab);
    const { box } = saved.store;
    const room = Cafe.SLOTS.filter((s) => !s.thing);
    $('box-count').textContent = box.length;
    $('room-dot').hidden = room.every((s) => Cafe.isDone(saved, s) && !isNew(s.id)); // 아직 고치지 않은 곳이나 새 디자인이 있으면 점으로 알린다
    const cards = $('cards');
    const from = cards.dataset.list === tab ? cards.scrollLeft : 0;
    cards.dataset.list = tab;
    if (tab === 'goods') {
      cards.innerHTML = goodsCards().join('');
    } else if (tab === 'box') {
      cards.innerHTML = box.map(({ id }, i) => card(i, F.kindOf({ id }).name, '꺼내기')).join('') || '<p class="ui-note">보관함이 비어 있어요. 놓여 있는 가구를 눌러서 넣을 수 있어요.</p>';
    } else {
      const next = Branch.nextSize(saved);
      cards.innerHTML = room.map((s) => card(s.id, s.name, s.styles[Cafe.styleOf(saved, s.id)] || '고쳐 주세요', isNew(s.id) ? 'is-new' : '')).join('')
        + (next ? card('grow', '매장 넓히기', `${coin}${next.price}`, saved.coins < next.price ? 'is-off' : '') : '');
    }
    cards.scrollLeft = from;
    const fresh = cards.querySelector('.is-new'); // 새로 열린 가구가 옆에 숨어 있으면 보이는 데까지 넘긴다
    if (fresh && !from) cards.scrollLeft = fresh.offsetLeft - cards.offsetLeft - cards.clientWidth / 2;
    drawThumbs();
  }

  const theOnly = (id) => saved.store.things.find((t) => t.id === id); // 매장에 놓인 그 가구. 계산대는 하나뿐이다

  function pickCard(id) {
    if (id === 'grow') return tell.grow();
    if (tab === 'room') return openSlot(id);
    const { store } = saved;
    if (tab === 'box') {
      const kept = store.box[id];
      return take(nearView(Store.fresh(store, kept.id, kept.style)), 'box', Number(id));
    }
    if (Store.goodsOf(id).only) return take(theOnly(id), 'floor');
    const locked = Store.locked(saved, Store.keyOf(id));
    if (locked) return refuseCard(id, locked);
    see(id);
    take(nearView(Store.fresh(store, id)), 'new');
  }

  // 아직 잠긴 것을 눌렀다. 언제 열리는지 알려 준다
  function refuseCard(id, why) {
    voice.play(SOUNDS.wrong);
    Ui.toast(why);
    if (!calm.matches) $('cards').querySelector(`[data-card="${id}"]`).animate({ translate: ['0', '-5px', '5px', '-3px', '0'] }, 260);
  }

  // 해금 표의 이름(key)으로 그 가구나 디자인이 골라진 판을 바로 연다
  function place(key) {
    const [id, style] = key.split(':');
    const spot = slotOf(id);
    if (!decorating) start();
    slot = '';
    quick = false;
    if (spot && !spot.thing) {
      tab = 'room';
      openSlot(id);
    } else {
      tab = 'goods';
      const thing = spot && theOnly(spot.thing);
      if (thing) take(thing, 'floor');
      else take(nearView(Store.fresh(saved.store, spot ? spot.thing : id, Number(style || 0))), 'new');
    }
    if (style) tryLook(Number(style));
    else see(key);
  }

  // ---- 작은 그림 ----
  function thingThumb(canvas, id, style) {
    const { pics } = stage;
    const thing = { n: 0, id, style, x: 0, y: 0, turn: 0 };
    const list = Store.picsOf(thing, pics.has).filter(({ name }) => pics.has(name)).map(({ name, area }) => {
      const [px, py] = F.spot((area[0] + area[2]) / 2, (area[1] + area[3]) / 2);
      const [dx, dy, w, h] = pics.table[name];
      return [px + dx, py + dy, px + dx + w, py + dy + h];
    });
    const [x0, y0, x1, y1] = [Math.min, Math.min, Math.max, Math.max].map((pick, i) => pick(...list.map((b) => b[i])));
    const { width: w, height: h } = canvas;
    const k = Math.min(w / (x1 - x0), h / (y1 - y0), h * 0.0062); // 작은 가구는 작아 보이게 한다
    const c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(k, 0, 0, k, w / 2 - ((x0 + x1) / 2) * k, h / 2 - ((y0 + y1) / 2) * k);
    stage.paintThing(c, thing);
  }

  function drawThumbs() {
    const paint = () => {
      for (const canvas of $(hand || slot ? 'looks' : 'cards').querySelectorAll('canvas')) {
        const { card: id, look = hand && hand.thing.style } = canvas.parentElement.dataset;
        if (slot) Room.swatch(canvas, slot, Number(look), stage.pics);
        else if (hand) thingThumb(canvas, hand.thing.id, Number(look));
        else if (id === 'grow') Room.small(canvas, stage, { ...saved.store, w: Branch.nextSize(saved).size, d: Branch.nextSize(saved).size }, roomLook());
        else if (tab === 'room') Room.swatch(canvas, id, Cafe.styleOf(saved, id), stage.pics);
        else if (tab === 'box') thingThumb(canvas, saved.store.box[id].id, saved.store.box[id].style);
        else thingThumb(canvas, id, Store.goodsOf(id).only ? theOnly(id).style : 0);
      }
    };
    paint();
    // 그림이 아직 덜 왔으면 온 뒤에 한 번 더 그린다. 그사이 다른 목록으로 바뀌었으면 그만둔다.
    const mine = ++painting;
    stage.pics.load().then(() => { if (decorating && painting === mine) paint(); });
  }

  // 해금 표의 이름으로 작은 그림을 그린다. 레벨 업 창이 쓴다. 그림이 덜 왔으면 빈 채로 둔다
  function picture(canvas, key) {
    build();
    const [id, style = 0] = key.split(':');
    const { thing } = slotOf(id) || {};
    if (slotOf(id) && !thing) Room.swatch(canvas, id, Number(style), stage.pics);
    else thingThumb(canvas, thing || id, Number(style));
  }

  // ---- 가구 들기 ----
  // 지금 보는 화면 가운데에서 가장 가까운 놓을 수 있는 자리에 둔다. 자리가 없으면 가운데에 그대로 둔다.
  function nearView(thing) {
    const { camera } = stage;
    const { store } = saved;
    const [x, y] = F.tile(camera.x, camera.y);
    if (F.kindOf(thing).wall) thing.turn = x < y ? 1 : 0; // 가까운 벽부터 본다
    const [, , w, d] = F.area({ ...thing, x: 0, y: 0 });
    Object.assign(thing, { x: pull(Math.round(x - w / 2), 0, store.w - w), y: pull(Math.round(y - d / 2), 0, store.d - d) });
    return Object.assign(thing, Store.findSpot(store, thing));
  }

  // 가구가 화면 가장자리나 밖에 있으면 그쪽으로 옮겨 보여 준다
  function seeThing(thing) {
    const [x, y] = Store.middleOf(thing);
    const [px, py] = stage.toPage(x, y);
    const { left, top, width, height } = stage.canvas.getBoundingClientRect();
    if (Math.abs(px - left - width / 2) > width * 0.32 || Math.abs(py - top - height / 2) > height * 0.3) stage.look(x, y);
  }

  function hide(thing, hidden) {
    F.partsOf(thing).forEach((_, i) => { stage.part(thing.n, i).hidden = hidden; });
  }

  function take(thing, from, index = -1) {
    letGo();
    if (from === 'floor') hide(thing, true);
    const item = stage.add({ area: [0, 0, 0, 0], ghost: true });
    hand = { thing: { ...thing }, from, index, was: thing, mid: Store.middleOf(thing), item };
    item.draw = (c) => paintHand(c, 0.85);
    placeHand();
    seeThing(hand.thing);
    voice.play(SOUNDS.pick);
    drawSheet();
    stage.canvas.focus({ preventScroll: true }); // 화살표 키로 바로 옮길 수 있게
  }

  function letGo() {
    if (!hand) return;
    if (hand.from === 'floor') hide(hand.was, false);
    stage.remove(hand.item);
    hand = null;
  }

  function placeHand() {
    const { thing, item } = hand;
    item.area = F.area(thing);
    item.tall = Math.max(...F.partsOf(thing).map((p) => p.tall));
    hand.cells = Store.cellsOf(saved.store, thing);
  }

  // 돌려도 모습이 같은 가구는 돌리기 단추를 보이지 않는다
  const turns = (thing) => { const { size: [w, d] } = F.kindOf(thing); return w !== d || stage.pics.has(`${thing.id}-t0`); };

  // 가구의 가운데를 mid에 가장 가깝게 옮긴다. 매장 밖으로는 나가지 않고, 벽에 붙이는 것은 가까운 벽에 붙는다.
  function moveHand(mid, turn = hand.thing.turn) {
    const { store } = saved;
    const { thing } = hand;
    const next = { ...thing, turn };
    const [, , w, d] = F.area({ ...next, x: 0, y: 0 });
    next.x = pull(Math.round(mid[0] - w / 2), 0, store.w - w);
    next.y = pull(Math.round(mid[1] - d / 2), 0, store.d - d);
    if (F.kindOf(thing).wall) next[turn ? 'x' : 'y'] = 0;
    // 돌려도 모습이 같으면 고양이가 갈 수 있는 쪽을 앞으로 삼는다
    if (!turns(thing)) next.turn = [0, 1].find((t) => !Store.tipOf(store, { ...next, turn: t })) ?? 0;
    hand.mid = mid;
    if (['x', 'y', 'turn'].every((key) => thing[key] === next[key])) return;
    Object.assign(thing, next);
    placeHand();
    drawNote();
  }
  // 끌거나 눌러서 옮길 때. 벽에 붙이는 것은 가까운 벽을 따라간다.
  const dragHand = (mid) => moveHand(mid, F.kindOf(hand.thing).wall ? (mid[0] < mid[1] ? 1 : 0) : undefined);

  function turnHand() {
    const { thing, mid } = hand;
    moveHand(F.kindOf(thing).wall ? [mid[1], mid[0]] : mid, 1 - thing.turn); // 벽에 붙이는 것은 옆 벽으로 간다
    voice.play(SOUNDS.pick);
  }

  // 손가락으로 잡기 쉽게 가구보다 조금 넉넉하게 본다
  const onHand = ({ px, py }) => {
    const { area: [x0, y0, x1, y1], tall } = hand.item;
    return stage.inside({ area: [x0 - 0.35, y0 - 0.35, x1 + 0.35, y1 + 0.35], tall: tall + 0.35 }, px, py);
  };

  function grabHand(point) {
    if (!hand || !onHand(point)) return null;
    const [mx, my] = Store.middleOf(hand.thing);
    const [dx, dy] = [point.x - mx, point.y - my];
    return { move: ({ x, y }) => { if (hand) dragHand([x - dx, y - dy]); }, up() {}, cancel() {} };
  }

  // 꾸미는 동안 매장을 톡 눌렀을 때: 놓여 있는 가구는 집고, 빈 곳이면 든 가구를 그리로 옮긴다
  function tapFloor(point) {
    if (!decorating) return false;
    if (slot) return true;
    if (hand && onHand(point)) return true;
    const item = point.hit((i) => i.thing && (!hand || i.thing.n !== hand.thing.n));
    if (hand && (hand.from !== 'floor' || !item)) dragHand([point.x, point.y]);
    else if (item) {
      // 다른 가구를 누르면 들고 있던 것은 그 자리에 놓고 바꿔 든다. 놓을 수 없으면 원래 자리로 돌아간다.
      if (hand && !Store.move(saved, hand.thing.n, hand.thing)) keep();
      take(item.thing, 'floor');
    }
    return true;
  }

  function keep() {
    save();
    stage.refresh();
    tell.coins();
  }

  // ---- 고르는 판: 든 가구, 또는 벽지와 바닥과 창문과 조명 ----
  function openSlot(id) {
    letGo();
    slot = id;
    trying = Math.max(0, Cafe.styleOf(saved, id)); // 아직 고치지 않은 곳이면 첫 디자인부터 보여 준다
    stage.look(...LOOK_AT[id]);
    voice.play(SOUNDS.pick);
    drawSheet();
  }

  // 지금 고르는 것의 값과 상태 { cost, why, note, yes }
  function deal() {
    if (slot) {
      const now = Cafe.styleOf(saved, slot);
      const cost = trying === now || Cafe.owns(saved, slot, trying) ? 0 : Cafe.priceOf(trying);
      return { cost, why: Store.locked(saved, `${slot}:${trying}`) || Store.lack(saved, cost), note: '눌러서 미리 보고 골라 주세요.', yes: trying === now ? '쓰는 중' : now < 0 ? '고치기' : '바꾸기', same: trying === now };
    }
    const { thing, from, was } = hand;
    const cost = from === 'new' ? Store.priceOf(thing.id, thing.style) : from === 'floor' ? Store.restylePrice(saved, was, thing.style) : 0;
    const why = Store.locked(saved, Store.keyOf(thing.id, thing.style)) || Store.whyNot(saved, thing) || Store.lack(saved, cost);
    const note = Store.tipOf(saved.store, thing) || (was.style < 0 ? '낡았어요. 새 디자인을 골라 주세요.' : '끌어서 원하는 자리로 옮겨 주세요.');
    return { cost, why, note, yes: from !== 'floor' || thing.style === was.style ? '놓기' : was.style < 0 ? '고치기' : '바꾸기' };
  }

  function drawSheet() {
    $('decor-list').hidden = true;
    $('decor-sheet').hidden = false;
    const kind = hand && F.kindOf(hand.thing);
    const styles = slot ? slotOf(slot).styles : (hand.from !== 'box' && kind.styles) || [];
    const id = slot || Store.slotOf(hand.thing.id);
    const now = slot ? Cafe.styleOf(saved, slot) : hand.from === 'floor' ? hand.was.style : -1;
    const chosen = slot ? trying : hand.thing.style;
    $('sheet-title').textContent = slot ? slotOf(slot).name : kind.name;
    $('looks').innerHTML = styles.map((name, i) => {
      const own = Cafe.owns(saved, id, i) && !(hand && hand.from === 'new');
      const lock = Player.lockOf(saved, `${id}:${i}`);
      const state = lock ? 'is-locked' : saved.player.fresh.includes(`${id}:${i}`) ? 'is-new' : '';
      return `<button type="button" class="ui-card ${state}" data-look="${i}" aria-pressed="${i === chosen}"><canvas width="200" height="140" aria-hidden="true"></canvas><strong>${name}</strong><small>${lock ? `Lv.${lock}에 열려요` : i === now ? '쓰는 중' : own ? '가지고 있음' : `${coin}${Cafe.priceOf(i)}`}</small></button>`;
    }).join('') || `<p class="about"><canvas width="240" height="168" aria-hidden="true"></canvas>${Store.goodsOf(hand.thing.id).note}</p>`;
    const stow = !slot && hand.from === 'floor';
    $('sheet-no').innerHTML = stow ? `${Ui.icon('box')}보관함` : '그만두기';
    $('sheet-no').hidden = stow && (Store.goodsOf(hand.thing.id).only || hand.was.style < 0);
    $('sheet-turn').hidden = !!slot || !turns(hand.thing);
    drawNote();
    drawThumbs();
  }

  function drawNote() {
    const { cost, why, note, yes, same } = deal();
    $('sheet-note').textContent = why || note;
    $('sheet-note').classList.toggle('bad', !!why);
    const button = $('sheet-yes');
    button.innerHTML = `${yes}${cost ? ` ${coin}${cost}` : ''}`;
    button.disabled = !!same;
    button.classList.toggle('is-off', !!why);
  }

  function tryLook(style) {
    if (slot) trying = style;
    else hand.thing.style = style;
    voice.play(SOUNDS.pick);
    see(`${slot || Store.slotOf(hand.thing.id)}:${style}`);
    drawSheet();
    $('looks').querySelector(`[data-look="${style}"]`).focus({ preventScroll: true });
  }

  // 놓기, 고치기, 바꾸기
  function confirm() {
    if (deal().why) { // 까닭은 이미 보이고 있으니 눈에 띄게만 한다
      voice.play(SOUNDS.wrong);
      if (!calm.matches) $('sheet-note').animate({ translate: ['0', '-6px', '6px', '-3px', '0'] }, 260);
      return;
    }
    const before = Cafe.doneCount(saved);
    let sound = SOUNDS.put;
    if (slot) {
      Cafe.choose(saved, slot, trying);
      sound = SOUNDS.fix;
    } else {
      const { thing, from, index, was } = hand;
      if (from === 'new') {
        Store.buy(saved, thing);
        sound = SOUNDS.buy;
      } else if (from === 'box') Store.unbox(saved, index, thing);
      else {
        if (thing.style !== was.style) {
          Store.restyle(saved, thing.n, thing.style);
          sound = SOUNDS.fix;
        }
        Store.move(saved, thing.n, thing);
      }
    }
    const fixed = Cafe.doneCount(saved) > before;
    voice.play(sound);
    keep();
    drawFixes();
    leaveSheet();
    if (fixed) tell.fixed();
  }

  function refuse() {
    if (slot || hand.from !== 'floor') return leaveSheet();
    const { n } = hand.thing;
    letGo();
    Store.stow(saved, n);
    voice.play(SOUNDS.put);
    keep();
    leaveSheet();
  }

  // ---- 칸과 든 가구 그리기 ----
  function drawTiles(c) {
    if (!decorating || slot) return;
    const { w, d, door } = saved.store;
    for (let x = 0; x < w; x++) for (let y = x % 2; y < d; y += 2) stage.tiles(c, [x, y, x + 1, y + 1], 'rgb(255 255 255 / .2)');
    c.strokeStyle = 'rgb(92 56 64 / .34)';
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 1; x < w; x++) { c.moveTo(...F.spot(x, 0)); c.lineTo(...F.spot(x, d)); }
    for (let y = 1; y < d; y++) { c.moveTo(...F.spot(0, y)); c.lineTo(...F.spot(w, y)); }
    c.stroke();
    stage.tiles(c, [0.05, door + 0.05, 1.95, door + 0.95], 'rgb(239 111 141 / .22)');
    if (!hand) return;
    for (const [x, y, ok] of hand.cells) stage.tiles(c, [x + 0.05, y + 0.05, x + 0.95, y + 0.95], ok ? 'rgb(126 200 120 / .75)' : 'rgb(239 111 141 / .75)', ok ? '#4f9a52' : '#d94f70', 5);
  }

  // 든 가구는 조금 떠 있다. 놓을 수 없는 자리면 분홍 칸이 비치게 더 옅어진다.
  function paintHand(c, alpha) {
    c.save();
    c.translate(0, -14);
    stage.paintThing(c, hand.thing, { alpha: hand.cells.every(([, , ok]) => ok) ? alpha : alpha * 0.6 });
    c.restore();
  }
  const drawHand = (c) => { if (hand) paintHand(c, 0.35); }; // 다른 가구에 가려도 어디 있는지 보이게 한 번 더 옅게 그린다

  // ---- 연결 ----
  function init(options) {
    ({ saved, save, voice, tell } = options);
    const press = (id, name, fn) => $(id).addEventListener('click', (event) => {
      const button = event.target.closest(`[data-${name}]`);
      if (button) fn(button.dataset[name]);
    });
    press('decor', 'tab', (name) => { tab = name; drawList(); });
    press('cards', 'card', pickCard);
    press('looks', 'look', (style) => tryLook(Number(style)));
    press('fixes', 'slot', fix);
    press('zoom', 'zoom', (times) => stage.zoomBy(Number(times)));
    $('open-decor').addEventListener('click', start);
    $('decor-done').addEventListener('click', finish);
    $('sheet-close').addEventListener('click', leaveSheet);
    $('sheet-no').addEventListener('click', refuse);
    $('sheet-turn').addEventListener('click', turnHand);
    $('sheet-yes').addEventListener('click', confirm);
    // 화살표 키로 든 가구를 옮긴다
    $('store-box').addEventListener('keydown', (event) => {
      const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[event.key];
      if (!hand || !step) return;
      event.preventDefault();
      event.stopPropagation();
      const [x, y] = Store.middleOf(hand.thing);
      moveHand([x + step[0], y + step[1]]);
    }, true);
  }

  root.StoreView = {
    init, load, open, close, back, visit, place, picture, move, refresh,
    stage: () => { build(); return stage; },
    say: (text, face) => life.say(text, face),
    fixNext: () => fix(Cafe.SLOTS.find((s) => !Cafe.isDone(saved, s)).id), // 아직 고치지 않은 첫 자리를 연다
    act: (id, name) => life.act(id, name),
    // 문을 연 날: 꾸미기를 마치고 첫 손님이 들어오는 문 앞을 보여 준다
    showDoor() {
      if (decorating) finish();
      stage.look(1.3, 7.8);
    },
    isDecorating: () => decorating,
    counterBox,
    // 계산대가 잘 보이게 옮겨 간다. 꾸미는 동안에는 위쪽 줄에 가리지 않게 조금 아래에 보인다
    seeCounter() {
      if (!decorating) return seeThing(oldThing('counter'));
      const [x, y] = Store.middleOf(hand.thing);
      const down = 0.45 / stage.camera.zoom;
      stage.look(x - down, y - down);
    },
  };
})(self);
