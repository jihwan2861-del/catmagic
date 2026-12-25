// 내 레벨을 보여 주는 것: 레벨 막대, 레벨 업 축하, 다음에 열리는 것, 예전 기록의 안내. 규칙은 player.js에 있다.
(function (root) {
  const { Ui, Windows, CatPlayer: Player, CafeStore: Store, StoreView, wait, burst } = root;
  const $ = (id) => document.getElementById(id);

  let saved;
  let play;

  // ---- 레벨 막대 ----
  // 그 경험치의 모습으로 막대를 그린다. 같은 막대를 다시 그리면 부드럽게 찬다.
  function draw(element, xp) {
    const { level, have, need } = Player.stepOf(xp);
    set(element, level, have / need);
    element.setAttribute('aria-label', `내 레벨 ${level}, 다음 레벨까지 경험치 ${need - have}`);
  }
  function set(element, level, part) {
    if (!element.firstChild) element.innerHTML = '<b></b><span class="ui-bar"></span>';
    element.firstChild.textContent = level;
    element.lastChild.style.setProperty('--fill', part);
  }

  // 경험치가 from에서 to까지 차오른다. 레벨을 넘을 때마다 끝까지 찼다가 비고 숫자가 오른다.
  async function climb(element, from, to) {
    const last = Player.stepOf(to).level;
    for (let { level } = Player.stepOf(from); level < last; level++) {
      set(element, level, 1);
      await wait(520);
      element.lastChild.replaceWith(element.lastChild.cloneNode()); // 새 막대로 바꿔야 거꾸로 줄어들지 않고 바로 빈다
      set(element, level + 1, 0);
      play([[880, 1180, 0, 0.12]]);
      await wait(40);
    }
    draw(element, to);
  }

  // ---- 열리는 것의 그림과 이름 ----
  const noteOf = (key) => {
    const [id, style] = key.split(':');
    if (!style) return Store.goodsOf(id).note;
    return ['counter', 'table'].includes(id) ? '매장에 있는 가구의 디자인을 바꿀 수 있어요.' : '꾸미기의 벽과 바닥에서 바꿀 수 있어요.';
  };
  // box 안의 그림판(data-key)에 가구를 그린다. 그림이 아직 덜 왔으면 온 다음에 한 번 더 그린다.
  function paint(box) {
    const all = () => { for (const canvas of box.querySelectorAll('canvas[data-key]')) StoreView.picture(canvas, canvas.dataset.key); };
    all();
    StoreView.load().then(all);
  }

  // ---- 레벨 업 ----
  let shown = ''; // 크게 보고 있는 것
  function show(key) {
    shown = key;
    $('up-art').dataset.key = key;
    $('up-name').textContent = Store.nameOf(key);
    $('up-note').textContent = noteOf(key);
    $('up-place').dataset.pick = key;
    for (const card of $('up-picks').children) card.setAttribute('aria-pressed', card.dataset.show === key);
    paint($('level-up'));
  }

  // 새로 열린 것과 선물을 보여 준다. '바로 놓아 보기'를 누르면 고른 가구의 이름을 돌려준다.
  function up({ to, keys, gift }) {
    $('up-title').textContent = `레벨 ${to}!`;
    $('up-new').hidden = $('up-place').hidden = !keys.length;
    $('up-next').classList.toggle('is-main', !keys.length);
    $('up-next').textContent = keys.length ? '계속' : '좋아요';
    $('up-picks').hidden = keys.length < 2;
    $('up-picks').innerHTML = keys.map((key) => `<button type="button" class="ui-card" data-show="${key}"><canvas width="160" height="112" data-key="${key}"></canvas><strong>${Store.nameOf(key).split(' · ').pop()}</strong></button>`).join('');
    const gifts = [gift.coins && `${Ui.icon('coin')}${gift.coins}`, gift.food && `${Ui.icon('food')}사료 ${gift.food}개`].filter(Boolean);
    $('up-gift').innerHTML = `${Ui.icon('gift')}<span>선물</span><b>${gifts.join(' ')}</b>`;
    if (keys.length) show(keys[0]);
    play([[523, 523, 0, 0.1], [659, 659, 0.09, 0.1], [784, 784, 0.18, 0.1], [1047, 1047, 0.27, 0.16], [784, 784, 0.42, 0.1], [1047, 1060, 0.51, 0.5], [1319, 1330, 0.51, 0.5]]);
    const closed = Windows.ask($('level-up'));
    burst($('level-up'), 26);
    return closed;
  }

  // ---- 내 레벨 ----
  function mine() {
    const { have, need } = Player.stepOf(Player.xpOf(saved));
    draw($('mine-bar'), Player.xpOf(saved));
    $('mine-left').textContent = `경험치 ${have}/${need}`;
    const coming = Player.coming(saved);
    $('mine-next').innerHTML = coming.flatMap(({ level, keys }) => keys.map((key) => `<li><canvas width="160" height="130" data-key="${key}"></canvas><div><strong>${Store.nameOf(key)}</strong><p class="ui-note">레벨 ${level}에 열려요</p></div></li>`)).slice(0, 5).join('')
      || '<li><p class="ui-note">모든 가구가 열렸어요. 카페를 마음껏 꾸며 보세요!</p></li>';
    paint($('mine-next'));
    return Windows.ask($('mine'));
  }

  // ---- 레벨이 없던 때의 기록 ----
  function notice() {
    const { level } = saved.player;
    const next = Player.coming(saved)[0];
    $('notice-text').textContent = `지금까지의 기록으로 레벨 ${level}에서 시작해요!`;
    $('notice-note').textContent = `깬 스테이지와 고친 자리로 계산했어요. 이미 산 가구는 모두 그대로 있어요.${next ? ` 레벨이 오르면 새 가구가 열려요. 다음은 ${Store.nameOf(next.keys[0])}!` : ''}`;
    draw($('notice-bar'), Player.xpOf(saved));
    play([[523, 530, 0, 0.13], [659, 665, 0.1, 0.13], [784, 800, 0.2, 0.24]]);
    return Windows.ask($('notice'));
  }

  function init(options) {
    ({ saved, play } = options);
    $('mine-how').innerHTML = [['스테이지를 처음 깨면', Player.XP.stage], ['발바닥이 하나 늘 때마다', Player.XP.paw], ['카페 한 자리를 고치면', Player.XP.fix]].map(([when, xp]) => `<li>${when} <b>+${xp}</b></li>`).join('');
    $('up-picks').addEventListener('click', (event) => {
      const card = event.target.closest('[data-show]');
      if (!card || card.dataset.show === shown) return;
      play([[420, 560, 0, 0.07]]);
      show(card.dataset.show);
    });
  }

  root.LevelView = { init, draw, climb, up, mine, notice };
})(self);
