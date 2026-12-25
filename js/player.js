// 플레이어의 경험치와 레벨, 레벨마다 열리는 가구의 규칙. 화면 코드 없이 저장 내용만 바꾼다.
// 경험치는 따로 쌓아 두지 않고 깬 스테이지, 발바닥 도장, 고친 자리를 보고 그때그때 셈한다.
// 그래서 같은 판을 되풀이하거나 카페를 켜 두어도 오르지 않고, 레벨이 없던 때의 기록도 그대로 이어진다.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatPlayer = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // ---- 숫자는 여기서 고친다 ----
  const XP = { stage: 10, paw: 1, fix: 10 }; // 스테이지를 처음 깰 때, 발바닥 도장 하나마다, 카페 한 자리를 처음 고칠 때
  // 다음 레벨까지 모을 경험치. 첫 숫자가 Lv.1에서 Lv.2까지이고, 끝까지 간 뒤에는 마지막 숫자를 되풀이한다.
  const NEED = [30, 36, 44, 50, 56, 62, 66, 70, 74, 76, 78, 80, 82, 84, 86, 88, 90];
  // 레벨마다 열리는 것. 'wall:1'처럼 번호가 붙은 것은 디자인이다(0이 첫째). 여기에 없는 것은 처음부터 열려 있다.
  const UNLOCKS = {
    2: ['yarn'],
    3: ['rug'],
    4: ['mouse', 'wall:1', 'floor:1'],
    5: ['sofa'],
    6: ['scratcher', 'window:1', 'lamp:1'],
    7: ['house'],
    8: ['counter:1', 'table:1'],
    9: ['hammock'],
    10: ['wall:2'],
    11: ['floor:2'],
    12: ['tent'],
    13: ['window:2'],
    14: ['lamp:2'],
    15: ['tower'],
    16: ['counter:2'],
    17: ['table:2'],
  };
  const TOP = Math.max(...Object.keys(UNLOCKS)); // 모든 것이 열리는 레벨
  const GIFT = 30; // 레벨이 오르면 짝수 레벨에는 코인, 홀수 레벨에는 사료 하나

  // ---- 발바닥 도장 ----
  // 깨면 하나, 방석 단추를 쓰지 않았으면 하나 더, 첫 시도에 깼거나 되돌리기를 한 번까지만 썼으면 하나 더
  const pawsOf = ({ firstTry = false, undo = 0, cushion = 0 }) => 1 + (cushion ? 0 : 1) + (firstTry || undo <= 1 ? 1 : 0);
  const pawsAt = (saved, stage) => (saved.log[stage] && saved.log[stage].paws) || 0;
  // 이번 판을 지금 깨면 받을 도장. 퍼즐 화면의 윗줄에 보인다.
  function pawsNow(saved, stage, { undo, cushion }) {
    const { cleared = false, tries = 0 } = saved.log[stage] || {};
    return pawsOf({ firstTry: !cleared && tries <= 1, undo, cushion });
  }

  // 스테이지를 깼을 때 기록을 남긴다. run은 이번 판의 { undo, cushion, moves, seconds }.
  // 처음 깼는지(first), 이번에 받은 도장(paws), 늘어난 경험치(xp)를 돌려준다. 남는 도장은 가장 많이 받았을 때의 것이다.
  function finish(saved, stage, { undo, cushion, moves, seconds }) {
    const record = saved.log[stage];
    const before = xpOf(saved);
    const first = !record.cleared;
    const paws = pawsNow(saved, stage, { undo, cushion });
    if (first) Object.assign(record, { cleared: true, firstTry: record.tries === 1, moves, seconds });
    record.paws = Math.max(record.paws || 0, paws);
    return { first, paws, xp: xpOf(saved) - before };
  }

  // ---- 경험치와 레벨 ----
  // 고친 자리의 수. cafe.js의 doneCount와 같은 셈이다.
  const fixedCount = ({ cafe, store }) => ['wall', 'floor', 'window', 'lamp'].filter((id) => cafe.now[id] >= 0).length
    + ['counter', 'table2'].filter((id) => !store.things.some((t) => t.id === id && t.style < 0)).length;

  function xpOf(saved) {
    const cleared = Object.values(saved.log).filter((r) => r.cleared);
    return cleared.length * XP.stage + cleared.reduce((sum, r) => sum + (r.paws || 0), 0) * XP.paw + fixedCount(saved) * XP.fix + saved.player.bonus;
  }

  const needAt = (level) => NEED[Math.min(level, NEED.length) - 1];
  // 그 경험치면 몇 레벨이고(level), 다음 레벨까지 필요한 것(need) 가운데 얼마를 모았는지(have)
  function stepOf(xp) {
    let level = 1;
    let have = xp;
    while (have >= needAt(level)) have -= needAt(level++);
    return { level, have, need: needAt(level) };
  }
  const levelOf = (saved) => stepOf(xpOf(saved)).level;
  // 그 레벨이 되는 경험치
  const xpFor = (level) => Array.from({ length: level - 1 }, (_, i) => needAt(i + 1)).reduce((a, b) => a + b, 0);

  // ---- 열리는 것 ----
  const levelFor = (key) => Number(Object.keys(UNLOCKS).find((level) => UNLOCKS[level].includes(key)) || 1);
  // 이미 산 것인지. 산 것은 레벨과 상관없이 쓰고 더 살 수도 있다.
  function has({ cafe, store, others = {} }, key) {
    const [id, style] = key.split(':');
    const stores = [store, ...Object.values(others).map((branch) => branch.store)]; // 다른 지점(branch.js)에 있는 가구도 산 것이다
    return style ? (cafe.own[id] || []).includes(Number(style)) : stores.some(({ things, box }) => [...things, ...box].some((t) => t.id === id));
  }
  // 아직 잠겨 있으면 열리는 레벨, 열려 있으면 0
  const lockOf = (saved, key) => (levelFor(key) <= levelOf(saved) || has(saved, key) ? 0 : levelFor(key));
  // 앞으로 열릴 것들 [{ level, keys }]. 첫 번째가 다음에 열릴 것이다. 이미 가진 것은 뺀다.
  const coming = (saved) => Object.keys(UNLOCKS).map((level) => ({ level: Number(level), keys: UNLOCKS[level].filter((key) => !has(saved, key)) }))
    .filter(({ level, keys }) => level > levelOf(saved) && keys.length);

  // 지금 경험치에 맞게 레벨을 적어 두고, 새로 열린 것에 '새로' 표시를 단다
  function raise(saved) {
    const { player } = saved;
    const from = player.level;
    player.level = Math.max(from, levelOf(saved));
    const keys = Object.keys(UNLOCKS).filter((level) => level > from && level <= player.level).flatMap((level) => UNLOCKS[level]).filter((key) => !has(saved, key));
    player.fresh.push(...keys);
    return { from, to: player.level, keys };
  }

  // 레벨이 올랐으면 선물을 주고 축하할 내용을 돌려준다. 오르지 않았으면 null. 여러 레벨이 한꺼번에 올라도 한 번에 알린다.
  function levelUp(saved) {
    if (levelOf(saved) <= saved.player.level) return null;
    const up = raise(saved);
    const gift = { coins: 0, food: 0 };
    for (let level = up.from + 1; level <= up.to; level++) {
      if (level % 2) gift.food++;
      else gift.coins += GIFT;
    }
    saved.coins += gift.coins;
    saved.food += gift.food;
    return { ...up, gift };
  }

  // 새로 열린 것을 봤다
  function see(saved, keys) {
    saved.player.fresh = saved.player.fresh.filter((key) => !keys.includes(key));
  }

  // 시험용 선물: 모든 것이 열리는 레벨로 바로 올린다. 축하 창은 띄우지 않는다.
  function openAll(saved) {
    saved.player.bonus += Math.max(0, xpFor(TOP) - xpOf(saved));
    raise(saved);
  }

  // ---- 예전 기록 ----
  // level은 축하까지 마친 레벨, fresh는 열렸는데 아직 안 본 것, bonus는 시험용 선물로 받은 경험치.
  // notice가 참이면 레벨이 없던 때의 기록이라, 몇 레벨에서 시작하는지 한 번 알려 줘야 한다.
  function setUp(saved) {
    for (const record of Object.values(saved.log)) if (record.cleared && !record.paws) record.paws = pawsOf(record);
    if (saved.player) return;
    saved.player = { level: 1, fresh: [], bonus: 0, notice: false };
    const level = levelOf(saved);
    Object.assign(saved.player, { level, notice: level > 1 });
  }

  return { XP, NEED, UNLOCKS, TOP, GIFT, pawsOf, pawsAt, pawsNow, finish, fixedCount, xpOf, stepOf, levelOf, xpFor, levelFor, lockOf, coming, levelUp, see, openAll, setUp };
});
