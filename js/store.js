// 큰 매장에 가구를 사서 놓고 꾸미는 규칙. 화면 코드 없이 저장 내용(saved.store)만 바꾼다.
// 놓을 수 있는 자리는 floor.js의 check가 정한다. 하는 일마다 잘되면 ''을, 안 되면 화면에 보여 줄 까닭을 돌려준다.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(...(node ? ['floor', 'things', 'shop', 'player', 'cafe'].map((name) => require(`./${name}.js`)) : [root.CafeFloor, root.CafeThings, root.CatShop, root.CatPlayer, root.CafeRules]));
  if (node) module.exports = api;
  else root.CafeStore = api;
})(typeof self !== 'undefined' ? self : this, function (F, Things, Shop, Player, Cafe) {
  // 파는 가구. price가 없는 것은 디자인마다 값이 다르다(cafe.js의 priceOf). only면 매장에 하나뿐이다.
  const GOODS = [
    { id: 'table2', note: '손님 두 명이 마주 앉아요.' },
    { id: 'sofa', price: 150, note: '손님 두 명이 앉아요. 비면 고양이가 낮잠을 자요.' },
    { id: 'plant', price: 40, note: '빈 곳에 놓으면 매장이 싱그러워져요.' },
    { id: 'rug', price: 100, note: '바닥이 포근해져요. 위에 가구를 놓아도 돼요.' },
    { id: 'cushion', price: 40, note: '고양이 한 마리가 낮잠을 자요.' },
    { id: 'bowl', price: 30, note: '고양이가 밥을 먹는 곳이에요.' },
    { id: 'yarn', price: 60, note: '데굴데굴 굴리며 놀아요.' },
    { id: 'mouse', price: 60, note: '고양이가 툭툭 치며 놀아요.' },
    { id: 'scratcher', price: 120, note: '발톱을 긁어요.' },
    { id: 'house', price: 200, note: '들어가서 얼굴만 내밀고 자요.' },
    { id: 'hammock', price: 240, note: '벽에 붙여요. 햇볕을 쬐며 낮잠을 자요.' },
    { id: 'tent', price: 300, note: '별 이불 속에서 낮잠을 자요.' },
    { id: 'tower', price: 400, note: '두 마리가 올라가서 쉬어요.' },
    { id: 'counter', only: true, note: '점장이 서는 곳이에요. 손님이 여기서 주문해요.' },
  ];
  const goodsOf = (id) => GOODS.find((g) => g.id === id);
  const slotOf = (id) => (Cafe.SLOTS.find((s) => s.thing === id) || {}).id; // 디자인이 여럿인 가구가 cafe.js에서 쓰는 이름
  const keyOf = (id, style = 0) => (slotOf(id) ? `${slotOf(id)}:${style}` : id); // 해금 표(player.js)에서 쓰는 이름

  // floor.js의 check가 주는 까닭을 화면에 보여 줄 글로 바꾼다
  const WHY = {
    out: '매장 밖이에요.',
    wall: '벽에 붙여 놓아 주세요.',
    overlap: '다른 가구와 겹쳐요.',
    door: '문 앞은 비워 둬야 해요.',
    way: '손님이 계산대로 가는 길이 막혀요.',
    only: '계산대는 꼭 있어야 해서 넣을 수 없어요.',
    old: '낡은 가구예요. 먼저 새 디자인으로 바꿔 주세요.',
  };
  const lack = (saved, price) => (saved.coins < price ? `코인이 ${price - saved.coins}개 모자라요.` : '');
  // 레벨이 모자라 아직 살 수 없는 것이면 그 까닭. key는 해금 표에서 쓰는 이름
  const locked = (saved, key) => (Player.lockOf(saved, key) ? `Lv.${Player.lockOf(saved, key)}에 열려요. 스테이지를 깨면 레벨이 올라요.` : '');
  const whyNot = (saved, thing) => WHY[F.check(saved.store, thing)] || '';

  // ---- 처음 매장 ----
  // [가구, x, y, 돌리기]. 계산대와 테이블은 고치기 전의 낡은 모습이다.
  const START = [['counter', 3, 0, 0], ['table2', 4, 5, 0], ['table2', 7, 7, 1], ['bowl', 9, 2, 0], ['cushion', 7, 2, 0], ['plant', 1, 0, 0], ['plant', 0, 10, 0], ['plant', 11, 5, 0]];
  // 예전 2층에 있던 가구가 옮겨 올 자리. 처음 매장과도, 저희끼리도 겹치지 않는다.
  const SPOTS = { hammock: [10, 0, 0], tower: [8, 0, 0], scratcher: [11, 2, 0], house: [0, 4, 1], tent: [2, 10, 1], rug: [5, 9, 0], yarn: [8, 10, 0], mouse: [9, 5, 0] };

  const put = (store, id, style, [x, y, turn]) => store.things.push({ n: store.next++, id, style, x, y, turn });
  // 아직 놓지 않은 가구. 번호는 놓으면 받을 번호다(floor.js가 0번을 없는 가구로 보기 때문에 비워 두면 안 된다).
  const fresh = (store, id, style = 0, [x, y, turn] = [0, 0, 0]) => ({ n: store.next, id, style, x, y, turn });

  // 매장이 없던 때의 기록은 처음 매장에서 시작하되, 고친 디자인과 산 가구를 모두 옮긴다. 자리가 없는 것은 보관함에 넣는다.
  function setUp(saved) {
    if (saved.store) return;
    const store = { ...F.fresh(), next: 1, things: [], box: [] };
    const { now } = saved.cafe;
    const looks = { counter: now.counter ?? -1, table2: now.table ?? -1 };
    for (const [id, ...at] of START) put(store, id, looks[id] ?? 0, at);
    for (const id of saved.owned) {
      const spot = findSpot(store, fresh(store, id, 0, SPOTS[id]));
      if (spot) put(store, id, 0, [spot.x, spot.y, spot.turn]);
      else store.box.push({ id, style: 0 });
    }
    saved.store = store;
    // 예전 쉼터에는 여덟 마리까지만 나올 수 있었다. 가득 찼던 기록이면 쉬던 고양이도 모두 부른다.
    if (saved.room.length === 8) saved.room = Object.keys(saved.cats).map(Number);
  }

  // ---- 자리 찾기 ----
  const withThing = (store, thing) => ({ ...store, things: [...store.things.filter((t) => t.n !== thing.n), thing] });
  // 앞이 막혀서 손님이나 고양이가 갈 수 없는 자리들
  const stuck = (store) => [...F.seats(store), ...F.catSpots(store)].filter((p) => !p.gates.length);

  // 지금 자리(thing)에서 가장 가까운 놓을 수 있는 자리 { x, y, turn }. 지금 방향을 먼저 보고, 없으면 돌려 본다. 하나도 없으면 null
  // 될 수 있으면 손님과 고양이가 쓰기 좋은 자리를 고른다.
  function findSpot(store, thing) {
    const [cx, cy] = middleOf(thing);
    const before = stuck(store).filter((p) => p.thing.n !== thing.n).length;
    for (const turn of [thing.turn, 1 - thing.turn]) {
      const spots = [];
      for (let y = 0; y < store.d; y++) {
        for (let x = 0; x < store.w; x++) {
          const [mx, my] = middleOf({ ...thing, x, y, turn });
          spots.push({ ...thing, x, y, turn, far: Math.hypot(mx - cx, my - cy) });
        }
      }
      const free = spots.sort((p, q) => p.far - q.far).filter((p) => !F.check(store, p));
      const found = free.find((p) => p.far < 5 && stuck(withThing(store, p)).length <= before) || free[0];
      if (found) return { x: found.x, y: found.y, turn };
    }
    return null;
  }
  // 놓을 수는 있지만 앞이 막혀 쓰지 못하는 자리면 알려 줄 글
  const tipOf = (store, thing) => (stuck(withThing(store, thing)).some((p) => p.thing.n === thing.n) ? '앞이 막혀서 지금은 쓸 수 없어요.' : '');

  function middleOf(thing) {
    const [x0, y0, x1, y1] = F.area(thing);
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  }
  // 가구가 차지하는 칸 [x, y, 놓을 수 있는지]. 겹친 칸과 문 앞은 그 칸만, 다른 까닭이면 모든 칸이 거짓이다.
  function cellsOf(store, thing) {
    const why = F.check(store, thing);
    const flat = !!F.kindOf(thing).flat;
    const taken = store.things.filter((t) => t.n !== thing.n && !!F.kindOf(t).flat === flat).flatMap(F.cells);
    const bad = { '': () => false, overlap: (x, y) => taken.some(([a, b]) => a === x && b === y), door: (x, y) => x < 2 && y === store.door }[why] || (() => true);
    return F.cells(thing).map(([x, y]) => [x, y, !bad(x, y)]);
  }
  // 가구를 그리는 그림들 { name, area }. 이름은 화면 바탕(stage.js)이 고르는 것과 같다. has(이름)은 그 그림이 있는지 알려 준다.
  const picsOf = (thing, has) => F.partsOf(thing).map(({ pic, area }) => {
    const base = F.kindOf(thing).styles ? `${pic}-${thing.style < 0 ? 'old' : thing.style}` : pic;
    return { name: has(`${base}-t${thing.turn}`) ? `${base}-t${thing.turn}` : base, area };
  });

  // ---- 사고, 옮기고, 바꾸고, 치우기 ----
  const priceOf = (id, style = 0) => goodsOf(id).price ?? Cafe.priceOf(style);
  // 디자인을 바꾸는 값. 이미 가진 디자인이면 0이다.
  const restylePrice = (saved, thing, style) => (style === thing.style || Cafe.owns(saved, slotOf(thing.id), style) ? 0 : Cafe.priceOf(style));
  const find = (saved, n) => saved.store.things.find((t) => t.n === n);

  // 새 가구를 사서 놓는다. thing은 { id, style, x, y, turn }
  function buy(saved, thing) {
    const { id, style = 0, x, y, turn } = thing;
    if (goodsOf(id).only) return WHY.only;
    const price = priceOf(id, style);
    const why = locked(saved, keyOf(id, style)) || whyNot(saved, fresh(saved.store, id, style, [x, y, turn])) || lack(saved, price);
    if (why) return why;
    Shop.pay(saved, price);
    if (slotOf(id)) Cafe.own(saved, slotOf(id), style);
    put(saved.store, id, style, [x, y, turn]);
    return '';
  }

  // 놓여 있는 가구를 옮기고 돌린다
  function move(saved, n, { x, y, turn }) {
    const thing = find(saved, n);
    const why = whyNot(saved, { ...thing, x, y, turn });
    if (!why) Object.assign(thing, { x, y, turn });
    return why;
  }

  // 디자인을 바꾼다. 낡은 것을 고치면 같은 종류의 낡은 가구가 모두 함께 바뀐다.
  function restyle(saved, n, style) {
    const thing = find(saved, n);
    const price = restylePrice(saved, thing, style);
    const why = locked(saved, keyOf(thing.id, style)) || lack(saved, price);
    if (why) return why;
    Shop.pay(saved, price);
    Cafe.own(saved, slotOf(thing.id), style);
    const same = thing.style < 0 ? saved.store.things.filter((t) => t.id === thing.id && t.style < 0) : [thing];
    for (const t of same) t.style = style;
    return '';
  }

  // 보관함에 넣는다
  function stow(saved, n) {
    const { store } = saved;
    const thing = find(saved, n);
    if (goodsOf(thing.id).only) return WHY.only;
    if (thing.style < 0) return WHY.old;
    store.things = store.things.filter((t) => t !== thing);
    store.box.push({ id: thing.id, style: thing.style });
    return '';
  }

  // 보관함의 i번째 가구를 꺼내 놓는다
  function unbox(saved, i, { x, y, turn }) {
    const { store } = saved;
    const { id, style } = store.box[i];
    const why = whyNot(saved, fresh(store, id, style, [x, y, turn]));
    if (why) return why;
    store.box.splice(i, 1);
    put(store, id, style, [x, y, turn]);
    return '';
  }

  // 해금 표에서 쓰는 이름을 화면에 보여 줄 이름으로 바꾼다
  function nameOf(key) {
    const [id, style] = key.split(':');
    const slot = Cafe.SLOTS.find((s) => s.id === id);
    return slot ? `${slot.name} · ${slot.styles[style]}` : Things.find(id).name;
  }
  // 매장과 보관함에 그 가구가 몇 개 있는지
  const countOf = (saved, id) => [...saved.store.things, ...saved.store.box].filter((t) => t.id === id).length;

  return { GOODS, WHY, START, SPOTS, goodsOf, fresh, whyNot, tipOf, setUp, findSpot, middleOf, cellsOf, picsOf, slotOf, keyOf, nameOf, lack, locked, priceOf, restylePrice, buy, move, restyle, stow, unbox, countOf };
});
