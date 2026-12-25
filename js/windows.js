// 퍼즐 앞뒤와 카페에서 뜨는 작은 창: 준비, 잠깐 멈춤, 설정. 단추와 창의 모양은 css/ui.css에 있다.
(function (root) {
  const { Ui, CatRules: R, CatLevels: LEVELS, CatShop: Shop, CatPlayer: Player, star } = root;
  const { COATS, cat, boxed, snore } = root.CatArt;
  const $ = (id) => document.getElementById(id);

  let saved;
  let save;
  let play;
  let onChange; // 설정에서 코인이나 가구를 받았다

  // 창을 열고, 닫히면 고른 것을 돌려준다. data-pick을 적은 단추를 누르면 그 값이고, 그냥 닫으면 ''이다.
  function ask(box) {
    box.returnValue = '';
    return new Promise((done) => {
      box.addEventListener('close', () => done(box.returnValue), { once: true });
      Ui.open(box);
    });
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('dialog[open] [data-pick]'); // 이미 닫힌 창의 단추는 듣지 않는다
    if (!button) return;
    const box = button.closest('dialog');
    box.returnValue = button.dataset.pick;
    Ui.close(box);
  });

  // 화면이 바뀌면 초점도 옮긴다. 키보드로 하면 첫 단추를, 손가락이나 마우스로 하면 테두리가 보이지 않게 화면 자체를 고른다.
  let keys = false;
  document.addEventListener('keydown', () => { keys = true; }, true);
  document.addEventListener('pointerdown', () => { keys = false; }, true);
  const focusOn = (screen, first) => (keys ? first : screen).focus({ preventScroll: true });

  // ---- 여러 화면이 함께 쓰는 그림 ----
  // 발바닥 도장 세 칸
  const stamps = (count) => `<span class="ui-stamps" role="img" aria-label="발바닥 도장 ${count}개">${[1, 2, 3].map((n) => (n <= count ? '<i class="on"></i>' : '<i></i>')).join('')}</span>`;
  // 그 스테이지에 나오는 고양이들이 나란히 선 그림. tall이면 하나 걸러 한 마리가 길다.
  function crowd(stage, mood, tall) {
    const colors = [...new Set(LEVELS[stage - 1].jars.flat().map(R.colorOf))].sort((a, b) => a - b);
    const cats = colors.map((color, i) => {
      const len = tall && i % 2 === 0 ? 2 : 1;
      return `<g class="flow-hop" style="--i:${i}"><g transform="translate(${i * 64} ${(2 - len) * 36})">${cat(color, len, mood)}</g></g>`;
    });
    return `<svg class="flow-crowd" viewBox="-6 ${tall ? -10 : 26} ${colors.length * 64 + 8} ${tall ? 84 : 48}" role="img" aria-label="${colors.map((c) => COATS[c].name).join(', ')}">${cats.join('')}</svg>`;
  }

  // ---- 준비 창 ----
  // 처음 나오는 규칙. [그림들, 설명]. 그림은 왼쪽에서 오른쪽으로 일이 벌어지는 차례다.
  const finished = (color) => `${star(-6, 2, 7)}${star(66, 4, 8)}${cat(color, 1, 'happy')}`;
  const NEWS = {
    asleep: [[cat(5, 1, 'asleep') + snore(51, -3), finished(R.CHEESE), cat(5, 1, 'happy')], '잠든 고양이는 옮길 수 없어요. 치즈냥을 완성하면 모두 깨어나요.'],
    box: [[boxed, finished(R.BLACK), cat(4, 1, 'happy')], '상자 속 고양이는 맨 위로 오면 나와요. 검은냥을 완성하면 상자가 모두 열려요.'],
    gray: [[finished(R.GRAY), '<rect x="-4" y="14" width="68" height="20" rx="10" fill="#fbb1be" stroke="#7a5f56" stroke-width="2.600"/><path d="M4 20Q30 26 56 20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>'], '이제 빈 기둥이 하나뿐이에요. 회색냥을 완성하면 방석이 하나 생겨요.'],
    calico: [[finished(R.CALICO), `<svg x="8" y="-6" width="44" height="44" color="#2e211d">${Ui.icon('undo').replace(/<\/?i[^>]*>/g, '')}</svg>`], '삼색냥을 완성하면 되돌리기를 1번 더 받아요.'],
  };
  const newsArt = (cells) => `<svg viewBox="-16 -20 ${cells.length * 100 - 8} 62" aria-hidden="true">${cells.map((cell, i) => `<g transform="translate(${i * 100} 0)">${i ? '<path d="M-28 16H-16M-21 10L-15 16L-21 22" fill="none" stroke="#7a5f56" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>' : ''}${cell}</g>`).join('')}</svg>`;

  function ready({ stage, news, resume, lose }) {
    const best = Player.pawsAt(saved, stage);
    $('ready-title').textContent = `스테이지 ${stage}`;
    $('ready-body').innerHTML = (news ? `<div class="flow-news"><b>처음 나와요!</b>${newsArt(NEWS[news][0])}<p>${NEWS[news][1]}</p></div>` : crowd(stage, 'happy'))
      + `<div class="flow-goals"><h3>발바닥 받기${best ? `<span>지금까지 ${stamps(best)}</span>` : ''}</h3><ul><li>스테이지 깨기</li><li>방석 놓기를 쓰지 않기</li><li>첫 시도에 깨거나 되돌리기 한 번까지</li></ul></div>`
      + (lose ? `<p class="ui-note">시작하면 하던 스테이지 ${lose}는 사라져요.</p>` : '');
    $('ready-foot').innerHTML = resume
      ? '<button type="button" class="ui-btn" data-pick="start">처음부터</button><button type="button" class="ui-btn is-main" data-pick="resume" autofocus>이어서 하기</button>'
      : `<button type="button" class="ui-btn is-main" data-pick="start" autofocus>${Ui.icon('play')}시작</button>`;
    return ask($('ready'));
  }

  // ---- 소리 ----
  function setSound(on) {
    saved.sound = on;
    save();
    drawSound();
    play([[420, 560, 0, 0.07]]);
  }
  function drawSound() {
    for (const box of document.querySelectorAll('[data-sound]')) box.checked = saved.sound;
  }

  // 'retry' 다시 하기, 'home' 카페로, '' 계속하기
  function pause() {
    drawSound();
    return ask($('pause'));
  }

  // ---- 설정 ----
  // 시험용 단추는 숨겨 둔다. 주소 끝에 #test를 붙이면 보이고, 이미 모두 열어 둔 기록에서는 다시 끌 수 있게 보인다.
  function settings() {
    drawSound();
    $('for-test').hidden = location.hash !== '#test' && !saved.unlock;
    $('unlock').checked = saved.unlock;
    $('log').hidden = true;
    $('summary').textContent = '';
    return ask($('settings'));
  }

  function logText() {
    const head = ['스테이지', '성공', '시도', '첫시도성공', '이동', '되돌리기', '방석', '걸린초', '발바닥'].join('\t');
    const rows = Object.keys(saved.log).map(Number).sort((a, b) => a - b).map((n) => {
      const r = saved.log[n];
      return [n, r.cleared ? 'O' : 'X', r.tries, r.firstTry ? 'O' : 'X', r.moves, r.undo, r.cushion, r.seconds, r.paws || 0].join('\t');
    });
    return [head, ...rows].join('\n');
  }

  async function copyLog() {
    const box = $('log');
    box.value = logText();
    try {
      await navigator.clipboard.writeText(box.value);
      $('summary').textContent = '기록을 복사했어요. 메모나 메신저에 붙여 넣으세요.';
    } catch {
      box.hidden = false;
      box.focus();
      box.select();
      $('summary').textContent = '아래 기록을 길게 눌러 복사하세요.';
    }
  }

  // 시험용 선물: 코인 2000개와 모든 고양이를 주고, 모든 가구가 열리는 레벨로 올린다
  function giveAll() {
    saved.coins += 2000;
    saved.allCats = true;
    Shop.adopt(saved);
    Player.openAll(saved);
    save();
    onChange();
    play([[523, 530, 0, 0.13], [659, 665, 0.1, 0.13], [784, 800, 0.2, 0.24]]);
    $('summary').textContent = `코인 2000개와 고양이 20마리를 받고, 레벨 ${Player.levelOf(saved)}이 되어 가구가 모두 열렸어요.`;
  }

  function init(options) {
    ({ saved, save, play, onChange } = options);
    for (const box of document.querySelectorAll('[data-sound]')) box.addEventListener('change', () => setSound(box.checked));
    $('copy').addEventListener('click', copyLog);
    $('gift').addEventListener('click', giveAll);
    $('unlock').addEventListener('change', () => {
      saved.unlock = $('unlock').checked;
      save();
      $('summary').textContent = saved.unlock ? '이제 지도에서 어느 스테이지든 할 수 있어요.' : '깬 다음 스테이지까지만 할 수 있어요.';
    });
  }

  root.Windows = { init, ask, focusOn, stamps, crowd, ready, pause, settings, setSound };
})(self);
