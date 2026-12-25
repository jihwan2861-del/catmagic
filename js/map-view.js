// 스테이지 지도: 스무 스테이지씩 다섯 장으로 나눈 길. 깬 곳에는 발바닥 도장이 보이고, 지금 할 곳에 고양이가 서 있다.
(function (root) {
  const { Ui, Windows, CatFlow: Flow, CatPlayer: Player, CatHome: Home, CatShop: Shop } = root;
  const $ = (id) => document.getElementById(id);
  const PER_CHAPTER = Flow.STAGES / Flow.CHAPTERS.length;
  // 길은 한 줄에 네 스테이지씩, 뱀처럼 오가며 내려간다. 가로는 %, 세로는 px이다.
  const COLUMNS = [13, 37.7, 62.3, 87];
  const ROW = 104;
  const TOP = 62;
  const ROWS = PER_CHAPTER / COLUMNS.length;
  const HEIGHT = TOP + ROW * (ROWS - 1) + 74;
  // 장마다 간판 옆에 놓는 매장 그림: [그림, 가운데에서 가로로 떨어진 거리(px), 너비(px)]
  const SCENES = [
    [['counter-old-t0', -212, 122], ['window-old-r', -128, 56], ['table-old', 128, 52], ['door-closed', 196, 66]],
    [['city-flower-t0', -214, 92], ['door-open', -136, 74], ['yard-sign', 134, 72], ['table-0', 208, 60]],
    [['sofa-t1', -206, 112], ['lamp-1-0', -128, 38], ['window-1-r', 132, 58], ['cushion', 208, 62]],
    [['counter-1-t0', -208, 124], ['stool-1', -126, 40], ['tower-t0', 136, 66], ['table-1', 208, 58]],
    [['table-2', -216, 58], ['tent-t0', -140, 92], ['lamp-2-1', 124, 40], ['house-t0', 200, 98]],
  ];

  let saved;
  let play;
  let onPick;
  let onBack;

  const spotOf = (i) => {
    const row = Math.floor(i / COLUMNS.length);
    const at = i % COLUMNS.length;
    return [COLUMNS[row % 2 ? COLUMNS.length - 1 - at : at], TOP + row * ROW];
  };

  // 자리를 잇는 길. 줄 끝에서는 둥글게 돌아 내려가고, 장과 장 사이에서는 간판 밑으로 이어진다.
  function roadPath(first, last) {
    const rows = Array.from({ length: ROWS }, (_, row) => {
      const [from, y] = spotOf(row * COLUMNS.length);
      const [to] = spotOf((row + 1) * COLUMNS.length - 1);
      const out = to + (to > 50 ? 13 : -13);
      return `L${from} ${y}L${to} ${y}${row < ROWS - 1 ? `C${out} ${y} ${out} ${y + ROW} ${to} ${y + ROW}` : ''}`;
    });
    const [end, y] = spotOf(PER_CHAPTER - 1);
    const start = first ? `M${COLUMNS[0]} ${TOP}` : `M50 -4C50 ${TOP - 26} ${COLUMNS[0]} 0 ${COLUMNS[0]} ${TOP}`;
    return `${start}${rows.join('')}${last ? '' : `C${end} ${y + 62} 50 ${y + 26} 50 ${HEIGHT + 4}`}`;
  }

  function stop(stage, i, limit, now) {
    const [x, y] = spotOf(i);
    const cleared = Flow.isCleared(saved, stage);
    const locked = stage > limit;
    const paws = Player.pawsAt(saved, stage);
    const names = ['flow-stop', cleared && 'is-done', locked && 'is-locked', stage === now && 'is-now'].filter(Boolean).join(' ');
    const label = `스테이지 ${stage}${locked ? ', 잠김' : cleared ? `, 발바닥 ${paws}개` : ''}`;
    return `<button type="button" class="${names}" style="left:${x}%;top:${y}px" data-stage="${stage}" aria-label="${label}"${locked ? ' aria-disabled="true"' : ''}>${stage === now ? Home.pet(Shop.CATS[0], 'happy') : ''}<b>${stage}</b>${cleared ? Windows.stamps(paws) : ''}</button>`;
  }

  function draw() {
    const next = Flow.goal(saved);
    const now = next ? next.stage : 0;
    const limit = saved.unlock ? Flow.STAGES : saved.reached;
    $('map-paws').textContent = Object.values(saved.log).reduce((sum, r) => sum + (r.cleared ? r.paws : 0), 0);
    $('map-road').innerHTML = Flow.CHAPTERS.map((name, c) => {
      const from = c * PER_CHAPTER + 1;
      const stages = Array.from({ length: PER_CHAPTER }, (_, i) => from + i);
      const done = stages.filter((stage) => Flow.isCleared(saved, stage)).length;
      const line = roadPath(!c, c === Flow.CHAPTERS.length - 1);
      return `<section class="flow-chapter" data-chapter="${c + 1}" aria-label="${c + 1}장 ${name}">
        <div class="flow-scene">${SCENES[c].map(([pic, x, w]) => `<img src="images/store/${pic}.webp" alt="" loading="lazy" draggable="false" style="--x:${x}px;width:${w}px">`).join('')}<h2><small>${c + 1}장</small>${name}<span>${done}/${PER_CHAPTER}</span></h2></div>
        <div class="flow-road" style="height:${HEIGHT}px"><svg viewBox="0 0 100 ${HEIGHT}" preserveAspectRatio="none" aria-hidden="true"><path d="${line}"/><path d="${line}"/><path d="${line}"/></svg>${stages.map((stage, i) => stop(stage, i, limit, now)).join('')}</div>
      </section>`;
    }).join('');
  }

  function open() {
    draw();
    $('map').hidden = false;
    // 지금 할 곳이 가운데에 오게 한다
    const road = $('map-road');
    const now = road.querySelector('.is-now') || road.querySelector('.flow-stop');
    road.scrollTop += now.getBoundingClientRect().top - road.getBoundingClientRect().top - road.clientHeight / 2;
    Windows.focusOn($('map'), now);
  }

  function close() {
    $('map').hidden = true;
    $('map-road').textContent = '';
  }

  function init(options) {
    ({ saved, play, onPick, onBack } = options);
    $('map-back').addEventListener('click', onBack);
    $('map').addEventListener('keydown', (event) => { if (event.key === 'Escape') onBack(); });
    $('map-road').addEventListener('click', (event) => {
      const button = event.target.closest('[data-stage]');
      if (!button) return;
      if (!button.hasAttribute('aria-disabled')) return onPick(Number(button.dataset.stage));
      play([[210, 150, 0, 0.14]]);
      Ui.toast(`스테이지 ${saved.reached}부터 차례로 깨 주세요.`);
    });
  }

  root.MapView = { init, open, close };
})(self);
