// 결과 창: 완성한 고양이들이 웃고, 발바닥 도장이 찍히고, 코인과 경험치가 날아가 쌓인다.
(function (root) {
  const { Ui, Windows, LevelView, CatShop: Shop, CatHome: Home, wait, burst, fling } = root;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const STAMPS_AT = [0.55, 0.8, 1.05]; // 도장이 찍히는 때(초). css/ui.css의 ui-stamp와 맞춘다.

  let play;
  let turn = 0; // 결과 창을 연 횟수. 닫고 새로 열었으면 앞의 움직임을 그만둔다.

  // 도장을 셋 다 받지 못했으면 어떻게 하면 되는지 알려 준다
  const adviceOf = ({ stage, first, paws, cushion, moves }) => (stage === 100 && first ? '스테이지 100개를 모두 깼어요. 정말 대단해요!'
    : paws === 3 ? `${moves}번 만에 고양이를 모두 모았어요!`
    : cushion ? '방석 놓기를 쓰지 않으면 발바닥이 하나 더 찍혀요.' : '되돌리기를 한 번까지만 쓰면 발바닥이 하나 더 찍혀요.');

  // what은 flow.js가 준다. 'next' 다음 스테이지, 그 밖에는 카페로 간다.
  async function show(what) {
    const { stage, first, paws, xp, cats, before, next } = what;
    const mine = ++turn;
    const box = $('result');
    const gone = () => mine !== turn || !box.open;
    $('result-title').textContent = `스테이지 ${stage} 완료!`;
    $('result-cats').innerHTML = Windows.crowd(stage, 'happy', true);
    $('result-paws').innerHTML = [1, 2, 3].map((n) => (n <= paws ? '<i class="on"></i>' : '<i></i>')).join('');
    $('result-paws').setAttribute('aria-label', `발바닥 도장 ${paws}개`);
    $('result-note').textContent = adviceOf(what);
    $('result-coins').textContent = before.coins;
    $('result-coin-plus').textContent = first ? `+${Shop.REWARD}` : '';
    $('result-xp-plus').textContent = xp ? `+${xp}` : '';
    LevelView.draw($('result-level'), before.xp);
    $('result-new').hidden = !cats.length;
    if (cats.length) $('result-new').innerHTML = `${Home.pet(cats[0], 'happy')}<p>새 고양이 <b>${cats[0].name}</b>! 카페에서 만나 보세요.</p>`;
    $('result-next').hidden = !next;
    $('result-home').classList.toggle('is-main', !next);
    $('result-home').toggleAttribute('autofocus', !next);

    await wait(calm.matches ? 0 : 650); // 마지막 고양이가 폴짝 뛰는 것을 보고 연다
    box.dataset.stay = ''; // 도장이 찍히는 동안에는 바깥을 눌러도 닫히지 않는다
    const closed = Windows.ask(box);
    box.querySelector('.ui-body').scrollTop = 0;
    play([[523, 523, 0.05, 0.14], [659, 659, 0.17, 0.14], [784, 784, 0.29, 0.2]]);
    if (!calm.matches) play(STAMPS_AT.slice(0, paws).flatMap((at, i) => [[190 + i * 30, 80, at, 0.13], [900 + i * 220, 940 + i * 220, at + 0.02, 0.09]]));
    count(what, gone).then(() => { if (mine === turn) delete box.dataset.stay; });
    return closed;
  }

  // 도장이 다 찍히면 코인과 경험치가 날아가 쌓인다
  async function count({ paws, first, xp, before }, gone) {
    const box = $('result');
    await wait(calm.matches ? 0 : 1180);
    if (gone()) return;
    if (paws === 3) burst(box);
    if (first) {
      fling(box, Ui.icon('coin'), $('result-paws'), $('result-coins').parentElement, 5, (i) => {
        if (gone()) return;
        if (!i) Ui.count($('result-coins'), before.coins, before.coins + Shop.REWARD); // 첫 코인이 닿을 때부터 숫자가 오른다
        play([[1047 + i * 40, 1080 + i * 40, 0, 0.07]]);
      });
    }
    if (!xp) return;
    await wait(calm.matches ? 0 : first ? 420 : 0);
    if (gone()) return;
    fling(box, Ui.icon('paw'), $('result-paws'), $('result-level'), Math.min(5, xp), () => {});
    await wait(calm.matches ? 0 : 520);
    if (!gone()) await LevelView.climb($('result-level'), before.xp, before.xp + xp);
  }

  const init = (options) => { ({ play } = options); };

  root.ResultView = { init, show };
})(self);
