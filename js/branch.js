// 매장 넓히기와 지점(1호점, 2호점)의 규칙. 화면 코드 없이 저장 내용만 바꾼다.
// 지금 보고 있는 지점의 매장, 디자인, 고양이는 늘 saved.store, saved.cafe.now, saved.room에 있다.
// 다른 지점의 것은 saved.others에 { store, now, room }으로 두었다가 그 지점으로 갈 때 서로 바꾼다. 코인과 가진 디자인은 함께 쓴다.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(...(node ? ['floor', 'shop', 'cafe', 'store'].map((name) => require(`./${name}.js`)) : [root.CafeFloor, root.CatShop, root.CafeRules, root.CafeStore]));
  if (node) module.exports = api;
  else root.CafeBranch = api;
})(typeof self !== 'undefined' ? self : this, function (F, Shop, Cafe, Store) {
  // ---- 숫자는 여기서 고친다 ----
  // 앞에서부터 1호점, 2호점. place는 있는 곳이고 그 모습은 city.js의 PLACES가 같은 차례로 가지고 있다.
  const BRANCHES = [
    { name: '1호점', place: '시내 사거리', price: 0 },
    { name: '2호점', place: '벚꽃길', price: 1000 },
  ];
  // 매장을 넓히는 차례 [한 변의 칸 수, 값]. 첫째는 처음 크기다.
  const SIZES = [[12, 0], [14, 200], [16, 400], [18, 600], [20, 800]];
  // 새 지점은 처음부터 깨끗하다. 여섯 자리의 디자인은 모두 STYLE번이고, 그 디자인은 다른 지점에서도 쓸 수 있다.
  const STYLE = 1;
  const START = [['counter', 3, 0, 0], ['table2', 5, 5, 0], ['table2', 9, 7, 1], ['sofa', 0, 3, 1], ['rug', 5, 9, 0], ['cushion', 8, 2, 0], ['bowl', 10, 2, 0], ['plant', 1, 0, 0], ['plant', 11, 0, 0], ['plant', 0, 11, 0]]; // [가구, x, y, 돌리기]
  const FIRST_CATS = 3; // 새 지점에 먼저 가 있는 고양이 수

  function setUp(saved) {
    saved.branch = saved.branch || 1;
    saved.others = saved.others || {};
  }

  // ---- 넓히기 ----
  // 다음 크기 { size, price }. 다 넓혔으면 null
  function nextSize({ store }) {
    const found = SIZES.find(([size]) => size > store.w);
    return found ? { size: found[0], price: found[1] } : null;
  }
  // 넓힐 수 없으면 그 까닭
  function whyNotGrow(saved) {
    const next = nextSize(saved);
    return next ? Store.locked(saved, `grow-${next.size}`) || Store.lack(saved, next.price) : '이제 더 넓힐 수 없어요.';
  }
  // 앞쪽으로 넓어진다. 놓아둔 가구는 그대로 있다.
  function grow(saved) {
    const why = whyNotGrow(saved);
    if (why) return why;
    const { size, price } = nextSize(saved);
    Shop.pay(saved, price);
    saved.store.w = saved.store.d = size;
    return '';
  }

  // ---- 지점 ----
  const isOpen = (saved, id) => id === saved.branch || !!saved.others[id];
  // 그 고양이가 나와 있는 지점의 번호. 쉬는 중이면 0
  const whereIs = (saved, cat) => (saved.room.includes(cat) ? saved.branch : Number(Object.keys(saved.others).find((id) => saved.others[id].room.includes(cat)) || 0));
  // 화면에 보여 줄 지점들 { id, name, place, price, here, open, size, cats }
  const list = (saved) => BRANCHES.map((branch, i) => {
    const id = i + 1;
    const here = id === saved.branch;
    const data = here ? saved : saved.others[id];
    return { id, ...branch, here, open: !!data, size: data ? data.store.w : SIZES[0][0], cats: data ? data.room.length : 0 };
  });

  // 새 지점을 열 수 없으면 그 까닭
  function whyNotOpen(saved, id) {
    if (!Cafe.isOpen(saved)) return '먼저 1호점을 모두 고쳐 문을 열어 주세요.';
    return Store.locked(saved, `branch-${id}`) || Store.lack(saved, BRANCHES[id - 1].price);
  }

  // 새 지점을 열면 새로 받는 디자인의 수. 이미 산 것은 뺀다.
  const gifts = (saved) => Cafe.SLOTS.filter((s) => !Cafe.owns(saved, s.id, STYLE)).length;

  // 새 지점의 처음 모습 { store, now }
  function fresh() {
    const things = START.map(([id, x, y, turn], i) => ({ n: i + 1, id, style: Store.slotOf(id) ? STYLE : 0, x, y, turn }));
    return {
      store: { ...F.fresh(), next: things.length + 1, things, box: [] },
      now: Object.fromEntries(Cafe.SLOTS.filter((s) => !s.thing).map((s) => [s.id, STYLE])),
    };
  }

  // 새 지점을 연다. 쉬고 있던 고양이부터 몇 마리가 먼저 가서 기다린다.
  function openBranch(saved, id) {
    if (isOpen(saved, id)) return '';
    const why = whyNotOpen(saved, id);
    if (why) return why;
    Shop.pay(saved, BRANCHES[id - 1].price);
    for (const slot of Cafe.SLOTS) Cafe.own(saved, slot.id, STYLE);
    const cats = Object.keys(saved.cats).map(Number);
    const resting = cats.filter((cat) => !whereIs(saved, cat));
    const room = [...resting, ...[...saved.room].reverse()].slice(0, Math.min(FIRST_CATS, Math.floor(cats.length / 2)));
    saved.room = saved.room.filter((cat) => !room.includes(cat));
    saved.others[id] = { ...fresh(), room };
    return '';
  }

  // 그 지점으로 간다. 화면이 잡고 있는 saved.store는 그대로 두고 속만 바꾼다. 아직 열지 않았거나 이미 그곳이면 거짓
  function go(saved, id) {
    const next = saved.others[id];
    if (!next) return false;
    saved.others[saved.branch] = { store: { ...saved.store }, now: saved.cafe.now, room: saved.room };
    delete saved.others[id];
    Object.assign(saved.store, next.store);
    saved.cafe.now = next.now;
    saved.room = next.room;
    saved.branch = id;
    return true;
  }

  return { BRANCHES, SIZES, setUp, fresh, nextSize, whyNotGrow, grow, isOpen, whereIs, list, whyNotOpen, gifts, openBranch, go };
});
