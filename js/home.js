// 고양이 카페 화면(로비)의 틀: 위쪽의 레벨과 코인, 아래쪽 메뉴, 고양이 카드와 고양이 목록. 매장은 store-view.js가 맡는다.
(function (root) {
  const S = root.CatShop;
  const Cafe = root.CafeRules;
  const { Ui, Coach, StoreView: Store, BranchView, CafeBranch: Branch, LevelView, Windows, CatFlow: Flow, CatPlayer: Player } = root;
  const { cat } = root.CatArt;
  const INK = '#2e211d';
  const $ = (id) => document.getElementById(id);

  // 도와줄 수 있는 고양이와 하는 일. 색 번호 순서다.
  root.CatHelp = ['잠든 고양이를 모두 깨워요', '상자를 모두 열어요', '방석을 하나 놓아요', '되돌리기를 1번 더 줘요'];

  // ---- 그림 ----
  const WEAR = {
    ribbon: '<path d="M10 1L1-5V7ZM10 1L19-5V7Z" fill="#ef6f8d"/><circle cx="10" cy="1" r="2.600" fill="#ef6f8d"/>',
    bell: '<path d="M12 30Q30 36 48 30" fill="none" stroke="#e0567a" stroke-width="4"/><circle cx="30" cy="34" r="4.200" fill="#fdc422"/>',
    glasses: '<g fill="rgb(255 255 255 / .35)"><circle cx="17.500" cy="18" r="6.800"/><circle cx="42.500" cy="18" r="6.800"/></g><path d="M24.300 17Q30 13.500 35.700 17" fill="none"/>',
    beret: '<path d="M12 4C10-8 44-12 48 2C48 7 14 9 12 4Z" fill="#d9534f"/><path d="M30-6L31-10" fill="none"/>',
    scarf: '<path d="M6 27Q30 36 54 27L55 33Q30 41 5 33Z" fill="#6fa8dc"/><path d="M42 33L51 32L53 44L45 45Z" fill="#6fa8dc"/>',
    crown: '<path d="M18 3L16-9L24-3L30-12L36-3L44-9L42 3Z" fill="#fdc422"/>',
  };
  const wearing = (c) => (c.wear ? `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${WEAR[c.wear]}</g>` : '');
  const pet = (c, mood = '') => `<svg viewBox="-6 -16 72 54" aria-hidden="true">${cat(c.color, 1, mood)}${wearing(c)}</svg>`;

  let saved;
  let save;
  let play;
  let coins = 0; // 지금 화면에 보이는 코인
  let picked = -1; // 카드를 보고 있는 고양이
  let coach; // 처음 고칠 때의 안내

  // 위쪽의 레벨과 코인, 아래쪽 메뉴를 지금 기록에 맞게 그린다. 꾸미는 동안에는 레벨 대신 뒤로 가기와 제목이 보인다.
  function drawTop() {
    const decorating = Store.isDecorating();
    const done = Cafe.doneCount(saved);
    const count = Object.keys(saved.cats).length;
    const next = Flow.goal(saved);
    const fresh = saved.player.fresh.length;
    $('home-top').classList.toggle('is-over', !decorating);
    $('my-level').hidden = $('open-settings').hidden = decorating;
    $('dock').hidden = decorating || picked >= 0; // 고양이 카드가 뜬 동안에는 카드가 메뉴 자리를 쓴다
    $('leave').hidden = $('cafe-title').hidden = !decorating;
    LevelView.draw($('my-level'), Player.xpOf(saved));
    BranchView.draw();
    Ui.count($('coins'), coins, saved.coins);
    coins = saved.coins;
    $('go-puzzle').innerHTML = !next ? '스테이지 고르기' : next.resume ? `이어서 하기 <b class="ui-count">${next.stage}</b>` : `스테이지 ${next.stage}`;
    $('decor-dot').hidden = !fresh;
    $('open-decor').setAttribute('aria-label', fresh ? `꾸미기, 새로 열린 것 ${fresh}개` : '꾸미기');
    $('cat-count').textContent = `${count}/${S.CATS.length}`;
    $('fix-next').hidden = $('dock').hidden || done === Cafe.SLOTS.length;
    $('fix-count').textContent = `${done}/${Cafe.SLOTS.length}`;
    $('no-cats').hidden = count > 0 || decorating;
  }

  // ---- 고양이 카드 ----
  function pickCat(id) {
    picked = id;
    drawTop();
    drawCard();
  }

  function closeCard() {
    if (picked < 0) return;
    picked = -1;
    $('cat-card').hidden = true;
    drawTop();
  }

  function drawCard(news) {
    if (picked < 0) return;
    const c = S.CATS[picked];
    const own = saved.cats[picked];
    const helps = root.CatHelp[c.color];
    const next = S.TRICKS.find((t) => t.love > own.love);
    const note = helps ? (own.full ? `배불러요. 스테이지에서 한 번 도와줘요: ${helps}` : '사료를 먹으면 스테이지에서 도와줄 수 있어요.')
      : next ? `사료를 ${next.love - own.love}번 더 먹으면 '${next.name}'를 배워요.` : '이제 둘도 없는 친구예요.';
    $('cat-card').hidden = false;
    $('card-name').textContent = c.name;
    $('card-love').innerHTML = `${Ui.icon('heart')}<span class="sr">친밀도 </span>${own.love}`;
    $('card-note').textContent = news || note;
    $('card-buttons').innerHTML = `<button type="button" class="ui-btn" data-do="stroke">${Ui.icon('heart')}쓰다듬기</button><button type="button" class="ui-btn" data-do="feed">${saved.food ? `${Ui.icon('food')}사료 주기 <b class="ui-count">${saved.food}</b>` : `사료 주기 ${Ui.icon('coin')}${S.FOOD_PRICE}`}</button>` +
      S.tricksOf(saved, picked).map((t) => `<button type="button" class="ui-btn" data-do="${t.id}">${t.name}</button>`).join('');
  }

  const broke = () => {
    play([[210, 150, 0, 0.14]]);
    return `코인이 ${S.FOOD_PRICE - saved.coins}개 모자라요. 스테이지를 깨면 모을 수 있어요.`;
  };

  // 사료가 없으면 바로 하나 사서 준다
  function feed() {
    if (!saved.food && !S.buyFood(saved)) return drawCard(broke());
    const { learned } = S.feed(saved, picked);
    save();
    drawTop();
    Store.act(picked, 'feed');
    drawCard(learned ? `새 동작을 배웠어요: ${learned.name}` : '');
  }

  // ---- 고양이 목록 ----
  function drawCats(news) {
    $('cats-note').textContent = news || (Object.keys(saved.cats).length ? '누르면 그 고양이에게 가요. 쉬거나 다른 지점에 있는 고양이는 이리로 불러요.' : '스테이지 1을 깨면 첫 고양이가 와요.');
    $('food-left').textContent = saved.food;
    $('buy-food').innerHTML = `사료 사기 ${Ui.icon('coin')}${S.FOOD_PRICE}`;
    $('buy-food').classList.toggle('is-off', saved.coins < S.FOOD_PRICE);
    $('cat-list').innerHTML = S.CATS.map((c) => {
      if (!saved.cats[c.id]) return `<li><button type="button" class="ui-card is-locked" disabled><strong>?</strong><small>스테이지 ${c.from}</small></button></li>`;
      const at = Branch.whereIs(saved, c.id);
      const here = at === saved.branch;
      return `<li><button type="button" data-cat="${c.id}" class="ui-card${here ? ' is-on' : ''}">${pet(c)}<strong>${c.name}</strong><small>${here ? '매장에 있음' : at ? `${Branch.BRANCHES[at - 1].name}에 있음` : '쉬는 중'}</small></button></li>`;
    }).join('');
  }

  function meet(id) {
    if (!saved.room.includes(id)) {
      S.callCat(saved, id, true);
      save();
      Store.refresh();
    }
    Ui.close($('cats'));
    Store.visit(id);
    pickCat(id);
  }

  // ---- 처음 고칠 때의 안내 ----
  // 지금 누르라고 가리킬 것. 무엇을 가르칠지는 cafe.js의 guide가 정한다.
  function pointAt() {
    const step = Cafe.guide(saved);
    if (!step || picked >= 0) return null;
    if (step !== 'fix') {
      if (Store.isDecorating()) return null;
      const text = step === 'next' ? '잘했어! 스테이지를 깨면 코인이 모여. 남은 곳도 하나씩 고치자!' : '재료비가 조금 모자라네. 스테이지를 깨서 코인을 모아 오자!';
      return { id: step, button: $('go-puzzle'), text };
    }
    const lit = Store.counterBox();
    if (!lit) return null;
    if (Store.isDecorating()) return { id: 'buy', button: $('sheet-yes'), lit, text: '새 계산대야! 고치기를 누르면 이렇게 바뀌어.' };
    const button = document.querySelector('#fixes [data-slot="counter"]');
    return button && { id: 'fix', button, lit, tapLit: true, text: '여기 분홍색 +를 눌러서 계산대부터 고쳐 보자!' };
  }

  function guided(state) {
    if (saved.cafe.guide === state) return;
    saved.cafe.guide = state;
    save();
  }

  // ---- 열고 닫기 ----
  // key가 있으면 그 가구가 골라진 꾸미기를 연다
  function open(key) {
    $('home').hidden = false;
    coins = saved.coins; // 다른 화면에서 바뀐 코인은 바로 보인다
    closeCard();
    Store.open(key);
    drawTop();
    if (saved.cafe.guide !== 'done') coach.start();
    Windows.focusOn($('home'), $(key ? 'leave' : 'go-puzzle'));
  }

  function close() {
    coach.stop();
    Store.close();
    $('home').hidden = true;
  }

  // 이야기를 다 들었다. 문을 연 날이면 첫 손님이 들어오는 문 앞을 보여 준다.
  function told(scene) {
    drawTop();
    if (scene.id === 'open') Store.showDoor();
  }

  // flow는 화면을 오가는 흐름(flow.js)이다
  function init(options) {
    let voice;
    let flow;
    ({ saved, save, voice, flow } = options);
    play = voice.play;
    let soon = 0;
    const newsSoon = () => { // 고치거나 놓은 모습을 잠깐 보고 나서 알린다
      clearTimeout(soon);
      soon = setTimeout(flow.news, 700);
    };
    Store.init({
      saved, save, voice,
      tell: {
        coins: () => { drawTop(); drawCard(); },
        cat: pickCat,
        empty: closeCard,
        fixed: newsSoon,
        seen: drawTop,
        mode: () => { closeCard(); drawTop(); if (!Store.isDecorating()) newsSoon(); },
        grow: BranchView.open,
      },
    });
    BranchView.init({ saved, save, play, onChange: drawTop });
    coach = Coach.create({
      next: pointAt,
      onShow(step) {
        if (step === 'fix') guided('on');
        if (step === 'fix' || step === 'buy') Store.seeCounter();
        play([[620, 700, 0, 0.05], [700, 640, 0.06, 0.06]]);
      },
      onSkip: () => guided('done'),
    });
    $('go-puzzle').addEventListener('click', () => { // 가리킨 대로 스테이지로 간다
      const step = Cafe.guide(saved);
      if (step === 'next') guided('done');
      else if (step === 'earn') guided('earn');
    });
    $('leave').addEventListener('click', Store.back);
    $('home').addEventListener('keydown', (event) => { if (event.key === 'Escape') Store.back(); });
    $('go-puzzle').addEventListener('click', flow.play);
    $('open-map').addEventListener('click', flow.map);
    $('open-settings').addEventListener('click', Windows.settings);
    $('my-level').addEventListener('click', LevelView.mine);
    $('fix-next').addEventListener('click', Store.fixNext);
    $('open-cats').addEventListener('click', () => {
      drawCats();
      Ui.open($('cats'));
    });
    $('buy-food').addEventListener('click', () => {
      if (!S.buyFood(saved)) return drawCats(broke());
      save();
      drawTop();
      play([[784, 790, 0, 0.1], [1047, 1060, 0.09, 0.2]]);
      drawCats('사료를 하나 샀어요.');
    });
    $('cat-list').addEventListener('click', (event) => {
      const button = event.target.closest('[data-cat]');
      if (button) meet(Number(button.dataset.cat));
    });
    $('card-buttons').addEventListener('click', (event) => {
      const button = event.target.closest('[data-do]');
      if (!button) return;
      if (button.dataset.do === 'feed') feed();
      else Store.act(picked, button.dataset.do);
    });
    $('card-rest').addEventListener('click', () => {
      S.callCat(saved, picked, false);
      save();
      Store.refresh();
      closeCard();
    });
    $('card-close').addEventListener('click', closeCard);
  }

  // 다른 창에서 코인, 고양이, 가구가 바뀌었다
  function refresh() {
    drawTop();
    if (!$('home').hidden) Store.refresh();
  }

  root.CatHome = { init, open, close, told, place: Store.place, refresh, pet };
})(self);
