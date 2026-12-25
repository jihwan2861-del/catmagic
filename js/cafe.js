// 카페 꾸미기와 이야기의 규칙. 화면 코드 없이 저장 내용만 바꾼다.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(...(node ? [require('./shop.js'), require('./player.js')] : [root.CatShop, root.CatPlayer]));
  if (node) module.exports = api;
  else root.CafeRules = api;
})(typeof self !== 'undefined' ? self : this, function (Shop, Player) {
  // 고치는 여섯 자리와 디자인 세 가지. 산 디자인은 언제든 다시 바꿀 수 있다.
  // thing이 있는 자리는 매장에 놓는 가구다. 놓고 바꾸는 일은 store.js가 한다.
  const PRICES = [50, 70, 90];
  const SLOTS = [
    { id: 'wall', name: '벽지', styles: ['복숭아 줄무늬', '민트 물방울', '별이 뜬 밤'] },
    { id: 'floor', name: '바닥', styles: ['나무 마루', '딸기 체크', '하늘 타일'] },
    { id: 'window', name: '창문', styles: ['줄무늬 차양', '둥근 창', '커튼 창'] },
    { id: 'lamp', name: '조명', styles: ['노란 갓등', '종이 등', '꽃 전등'] },
    { id: 'counter', thing: 'counter', name: '계산대', styles: ['나무', '딸기 크림', '초코'] },
    { id: 'table', thing: 'table2', name: '테이블', styles: ['나무', '딸기 우유', '밤하늘'] },
  ];

  // need는 고친 자리의 수, cleared는 깬 스테이지의 수. cafe가 참이면 카페에서만 나온다.
  // who가 없으면 점장 설기가 말한다.
  const STORY = [
    {
      id: 'hello', need: 0, cleared: 0, title: '1장 · 먼지 쌓인 카페', lines: [
        { face: 'smile', text: '어서 와! 네가 새로 온 알바생이지?' },
        { face: 'proud', text: '나는 점장 설기야. 할머니가 물려주신 카페를 다시 열 거야!' },
        { face: 'flustered', text: '그런데… 고양이들이 여기저기 섞여 앉아서 엉망이야.' },
        { who: '치즈', face: 'flustered', text: '야옹. (점장은 정리를 정말 못해.)' },
        { face: 'surprised', text: '치즈! 그런 말은 안 해도 돼!' },
        { face: 'happy', text: '같은 고양이끼리 모아 줘. 코인을 모아서 카페를 같이 꾸미자!' },
      ],
    },
    {
      id: 'dusty', need: 0, cleared: 1, cafe: true, coins: 30, title: '1장 · 먼지 쌓인 카페', lines: [
        { face: 'proud', text: '짜잔! 여기가 우리 카페야.' },
        { face: 'flustered', text: '먼지가 조금… 많지?' },
        { face: 'smile', text: '그래서 재료비를 준비했어. 자, 30코인! 이걸로 한 곳을 고쳐 보자.' },
        { who: '치즈', face: 'smile', text: '야옹. (계산대부터 고치자. 거기가 제일 따뜻해.)' },
      ],
    },
    {
      id: 'first', need: 1, cleared: 1, cafe: true, title: '1장 · 먼지 쌓인 카페', lines: [
        { face: 'surprised', text: '우와, 벌써 달라졌어! 너 손재주가 좋구나?' },
        { who: '치즈', face: 'surprised', text: '야옹. (손이 따뜻하기도 해.)' },
        { face: 'proud', text: '좋아, 정식 알바생으로 임명할게!' },
      ],
    },
    {
      id: 'half', need: 3, cleared: 1, cafe: true, title: '1장 · 먼지 쌓인 카페', lines: [
        { face: 'surprised', text: '방금 창문 밖에 누가 지나갔어!' },
        { who: '치즈', face: 'surprised', text: '야옹. (까만 고양이였어. 케이크를 한참 보던데.)' },
        { face: 'smile', text: '아직 문도 안 열었는데… 다음에 오면 꼭 인사하자.' },
      ],
    },
    {
      id: 'open', need: 6, cleared: 1, cafe: true, coins: 100, title: '1장 · 문 여는 날', lines: [
        { face: 'happy', text: '다 됐다! 우리 카페 완성이야!' },
        { face: 'sleepy', text: '할머니가 계실 때랑 똑같은 냄새가 나.' },
        { face: 'proud', text: '자, 간판 돌린다. 냥글냥글 카페, 오늘부터 영업 시작!' },
        { who: '치즈', face: 'happy', text: '야옹. (첫 손님은 내가 맞이할게.)' },
        { face: 'smile', text: '도와줘서 고마워. 자, 첫 월급 100코인!' },
        { face: 'surprised', text: '어, 벌써 문 앞에 손님이 왔어! 테이블을 더 놓으면 더 많이 앉을 수 있겠다.' },
      ],
    },
  ];

  // 점장을 누르면 하는 말
  const CHATS = [
    { face: 'smile', text: '오늘도 와 줬구나!' },
    { face: 'happy', text: '고양이를 꾹 눌러 봐. 두 손으로 들어서 옮길 수 있어!' },
    { face: 'smile', text: '고양이는 안아 줄수록 길어진대.' },
    { face: 'sleepy', text: '하암… 고양이들이 자니까 나도 졸려.' },
    { face: 'proud', text: '이 앞치마, 내가 직접 만들었어!' },
    { face: 'flustered', text: '컵을 또 깼어… 치즈한테는 비밀이야.' },
    { face: 'smile', text: '꾸미기에서 가구를 더 놓으면 고양이들이 좋아해.' },
  ];

  function setUp(saved) {
    saved.cafe = saved.cafe || { own: {}, now: {}, seen: [] };
  }

  const priceOf = (style) => PRICES[style];
  const styleOf = (saved, slot) => saved.cafe.now[slot] ?? -1; // 벽지, 바닥, 창문, 조명의 디자인. 아직 고치지 않았으면 -1
  const owns = (saved, slot, style) => (saved.cafe.own[slot] || []).includes(style);
  function own(saved, slot, style) {
    if (!owns(saved, slot, style)) saved.cafe.own[slot] = [...(saved.cafe.own[slot] || []), style];
  }

  // 고쳤는지. 가구는 낡은 것이 매장에 하나도 남지 않아야 고친 것이다.
  const isDone = (saved, { id, thing }) => (thing ? !saved.store.things.some((t) => t.id === thing && t.style < 0) : styleOf(saved, id) >= 0);
  const doneCount = (saved) => SLOTS.filter((s) => isDone(saved, s)).length;
  const isOpen = (saved) => saved.cafe.seen.includes('open'); // 문을 열었는지

  // 벽지, 바닥, 창문, 조명을 바꾼다. 가진 디자인이면 그냥 바꾸고, 없으면 코인을 내고 산다. 아직 잠겨 있거나 코인이 모자라면 거짓
  function choose(saved, slot, style) {
    if (!SLOTS.some((s) => s.id === slot && !s.thing && s.styles[style]) || Player.lockOf(saved, `${slot}:${style}`)) return false;
    if (!owns(saved, slot, style) && !Shop.pay(saved, priceOf(style))) return false;
    own(saved, slot, style);
    saved.cafe.now[slot] = style;
    return true;
  }

  // 지금 들려줄 이야기. 없으면 null
  function nextStory(saved, inCafe) {
    const scene = STORY.find((s) => !saved.cafe.seen.includes(s.id));
    if (!scene || (scene.cafe && !inCafe) || doneCount(saved) < scene.need || Shop.clearedCount(saved) < scene.cleared) return null;
    return scene;
  }

  // 이야기를 다 봤거나 넘겼을 때. 받은 코인을 돌려준다.
  function finishStory(saved, scene) {
    if (saved.cafe.seen.includes(scene.id)) return 0;
    saved.cafe.seen.push(scene.id);
    saved.coins += scene.coins || 0;
    return scene.coins || 0;
  }

  // ---- 처음 고칠 때의 안내 ----
  // 지금 가르쳐 줄 것: fix 계산대를 고치기, earn 모자란 코인을 모으러 가기, next 다음 스테이지로 가기. 없으면 ''
  // saved.cafe.guide는 어디까지 했는지다: 없음, earn(코인을 모으라고 알렸다), on(고치기를 가르치는 중), done(끝났다)
  function guide(saved) {
    const { cafe } = saved;
    if (cafe.guide === 'done' || (saved.branch || 1) !== 1 || !cafe.seen.includes('dusty')) return '';
    const done = doneCount(saved);
    if (!done) return saved.coins >= PRICES[0] ? 'fix' : cafe.guide ? '' : 'earn';
    return done === 1 && cafe.guide === 'on' && cafe.seen.includes('first') ? 'next' : '';
  }

  return { guide, SLOTS, STORY, CHATS, setUp, priceOf, styleOf, owns, own, isDone, doneCount, isOpen, choose, nextStory, finishStory };
});
