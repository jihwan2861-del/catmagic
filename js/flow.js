// 화면을 오가는 흐름은 모두 여기서 정한다. 그리는 코드가 없어서 시험할 수 있다.
//   타이틀 → 이야기 → 카페(로비) → 준비 창 → 퍼즐 → 결과 → 레벨 업 → 다음 스테이지 또는 카페
//                        └ 스테이지 지도
// 화면(screens)은 { open, close }를 가진 것이고 한 번에 하나만 열려 있다. 그래서 가려진 매장은 멈춘다.
// 창(windows)은 닫힐 때까지 기다렸다가 고른 것을 돌려주는 함수다. 그냥 닫으면 ''을 돌려준다.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(...(node ? [require('./shop.js'), require('./player.js'), require('./cafe.js')] : [root.CatShop, root.CatPlayer, root.CafeRules]));
  if (node) module.exports = api;
  else root.CatFlow = api;
})(typeof self !== 'undefined' ? self : this, function (Shop, Player, Cafe) {
  const STAGES = 100;
  // 스테이지 지도의 다섯 장. 스무 스테이지씩이다.
  const CHAPTERS = ['먼지 쌓인 카페', '첫 손님', '비 오는 날', '소문난 카페', '별빛 잔치'];
  // 새 규칙이 처음 나오는 스테이지. 깨기 전까지는 준비 창에서 그림으로 알려 준다.
  const NEWS = { 11: 'asleep', 31: 'box', 61: 'gray', 81: 'calico' };

  const isCleared = (saved, stage) => !!(saved.log[stage] && saved.log[stage].cleared);
  const newsAt = (saved, stage) => (isCleared(saved, stage) ? '' : NEWS[stage] || '');
  // 하던 판의 스테이지. 열기만 하고 한 번도 옮기지 않은 판은 치지 않는다. 없으면 0
  const playing = ({ game }) => (game && game.moves ? game.level : 0);

  // 카페의 큰 단추로 할 스테이지 { stage, resume }. 모두 깼으면 null
  function goal(saved) {
    if (playing(saved)) return { stage: playing(saved), resume: true };
    if (!isCleared(saved, saved.reached)) return { stage: saved.reached, resume: false };
    for (let stage = 1; stage <= STAGES; stage++) if (!isCleared(saved, stage)) return { stage, resume: false };
    return null;
  }

  // cover(swap)은 화면을 가리고 swap을 부른 다음 걷는다.
  function create({ saved, save, cover, screens, windows }) {
    let now = ''; // 열려 있는 화면
    let busy = false;

    const show = (name, what) => cover(() => {
      if (now) screens[now].close();
      now = name;
      screens[name].open(what);
    });

    // ---- 카페 ----
    async function tellStory(scene) {
      await windows.story(scene);
      Cafe.finishStory(saved, scene);
      save();
    }

    // 레벨이 올랐으면 축하한다. '바로 놓아 보기'를 골랐으면 그 가구의 이름을 돌려준다.
    async function celebrate() {
      const up = Player.levelUp(saved);
      if (!up) return '';
      save();
      return windows.levelUp(up);
    }

    // 카페에서 알려 줄 것을 하나씩 보여 준다: 예전 기록의 레벨, 이야기, 레벨 업
    async function tellNews() {
      if (saved.player.notice) {
        saved.player.notice = false;
        save();
        await windows.notice();
      }
      for (let scene; (scene = Cafe.nextStory(saved, true));) {
        await tellStory(scene);
        screens.home.told(scene);
      }
      const key = await celebrate();
      if (key) screens.home.place(key);
      else screens.home.refresh();
    }

    // key가 있으면 그 가구가 골라진 꾸미기를 연다. 알려 줄 것은 꾸미기를 마친 다음에 알린다.
    async function goHome(key = '') {
      await show('home', key);
      if (!key) await tellNews();
    }

    // ---- 스테이지 ----
    const begin = (stage, resume = false) => show('play', { stage, resume });

    // 준비 창을 거쳐 시작한다. 시작하지 않고 닫았으면 거짓
    async function ready(stage) {
      const doing = playing(saved);
      const pick = await windows.ready({ stage, news: newsAt(saved, stage), resume: doing === stage, lose: doing === stage ? 0 : doing });
      if (pick) await begin(stage, pick === 'resume');
      return !!pick;
    }

    // 퍼즐을 다 풀었다. run은 이번 판의 { stage, undo, cushion, moves, seconds }
    async function won(run) {
      const { stage } = run;
      const before = { coins: saved.coins, xp: Player.xpOf(saved) };
      const done = Player.finish(saved, stage, run);
      const cats = done.first ? Shop.reward(saved) : [];
      saved.reached = Math.max(saved.reached, Math.min(stage + 1, STAGES));
      saved.game = null;
      save();
      // 처음 깬 다음에는 카페부터 보여 준다. 마지막 스테이지 다음도 카페다.
      const next = stage < STAGES && saved.cafe.seen.includes('dusty') ? stage + 1 : 0;
      const pick = await windows.result({ ...run, ...done, cats, before, next });
      const key = await celebrate();
      if (key || pick !== 'next') return goHome(key);
      if (!newsAt(saved, next)) return begin(next);
      if (!(await ready(next))) await goHome();
    }

    const jobs = {
      // 타이틀에서 시작을 눌렀다. 아직 하나도 깨지 않았으면 카페를 거치지 않고 바로 퍼즐로 간다.
      async enter() {
        const scene = Cafe.nextStory(saved, false);
        if (scene) await tellStory(scene);
        if (Shop.clearedCount(saved)) return goHome();
        const { stage, resume } = goal(saved);
        await begin(stage, resume);
      },
      // 카페의 큰 단추
      async play() {
        const next = goal(saved);
        if (!next) return show('map');
        if (next.resume) return begin(next.stage, true);
        await ready(next.stage);
      },
      pick: ready, // 지도에서 스테이지를 골랐다
      home: () => goHome(),
      map: () => show('map'),
      won,
      // 카페에 있는 동안 자리를 고쳤거나 꾸미기를 마쳤다
      async news() {
        if (now === 'home') await tellNews();
      },
    };
    // 단추를 겹쳐 눌러도 한 번에 한 가지만 한다
    const alone = (job) => async (...args) => {
      if (busy) return;
      busy = true;
      try {
        await job(...args);
      } finally {
        busy = false;
      }
    };
    const flow = Object.fromEntries(Object.entries(jobs).map(([name, job]) => [name, alone(job)]));
    // 게임을 켰다
    flow.start = () => {
      now = 'title';
      screens.title.open();
    };
    return flow;
  }

  return { STAGES, CHAPTERS, NEWS, isCleared, newsAt, playing, goal, create };
});
