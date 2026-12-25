// 처음 하는 일을 가르쳐 주는 안내. 누를 곳만 밝게 두고 나머지는 어둡게 가린 뒤 손가락으로 가리킨다.
// 무엇을 가리킬지는 부르는 쪽이 정한다. 여기서는 그 자리를 화면이 움직여도 따라다니기만 한다.
(function (root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const EDGE = 12; // 화면 가장자리에서 띄우는 틈
  const HAND = 50; // 손가락이 차지하는 높이
  const FINGER = '<svg viewBox="0 0 64 66" aria-hidden="true"><path d="M23 37V10A6.500 6.500 0 0 1 36 10V27A5.800 5.800 0 0 1 47 29A5.800 5.800 0 0 1 57 33V45C57 57 50 63 40 63H35C28 63 24 60 20 54L10 41A5.600 5.600 0 0 1 18.500 33.500Z" fill="#fff" stroke="#2e211d" stroke-width="3.400" stroke-linejoin="round"/><path d="M36 27V36M47 30V37" fill="none" stroke="#2e211d" stroke-width="3" stroke-linecap="round"/></svg>';

  // next()는 지금 가리킬 것 { id, button, lit, text }이나 null을 돌려준다. lit은 단추와 함께 밝게 둘 네모 { left, top, right, bottom }.
  // onShow(id)는 새 안내가 뜰 때, onSkip()은 넘기기를 눌렀을 때 부른다.
  function create({ next, onShow, onSkip }) {
    const box = document.createElement('div');
    box.id = 'coach';
    box.hidden = true;
    box.innerHTML = `<svg id="coach-dim" aria-hidden="true"><mask id="coach-mask"><rect width="100%" height="100%" fill="#fff"/><rect class="hole"/><rect class="hole"/></mask><rect width="100%" height="100%" mask="url(#coach-mask)"/></svg>
      <div id="coach-block"></div><i id="coach-ring"></i><i id="coach-hand">${FINGER}</i>
      <div class="ui-panel" id="coach-say"><p class="ui-name">점장 설기</p><button type="button" class="ui-btn is-small" id="coach-skip">넘기기</button><p id="coach-text" role="status"></p></div>`;
    document.body.append(box);
    const [block, ring, hand, say, text] = ['block', 'ring', 'hand', 'say', 'text'].map((name) => box.querySelector(`#coach-${name}`));
    const holes = box.querySelectorAll('.hole');
    let now = null;
    let shown = ''; // 보여 주는 안내의 이름
    let drawn = ''; // 마지막으로 그린 자리
    let frame = 0;
    let press = []; // 누르면 단추가 눌리는 네모들. 보이는 밝은 자리와 같다

    const cover = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

    // 말풍선 자리: 단추와 손가락을 가리지 않는 곳 가운데 밝은 곳을 가장 덜 가리는 데를 고른다
    function saySpot(target, lit, up) {
      const { offsetWidth: w, offsetHeight: h } = say;
      const keep = { ...target, top: target.top - (up ? HAND : 0), bottom: target.bottom + (up ? 0 : HAND) };
      const fit = (v, size, max) => Math.max(EDGE, Math.min(max - size - EDGE, v));
      const spots = [lit, keep].flatMap((b) => {
        const [x, y] = [fit((b.left + b.right - w) / 2, w, innerWidth), fit((b.top + b.bottom - h) / 2, h, innerHeight)];
        return [[x, b.bottom + EDGE], [x, b.top - h - EDGE], [b.right + EDGE, y], [b.left - w - EDGE, y]];
      }).map(([x, y]) => {
        const spot = { left: fit(x, w, innerWidth), top: fit(y, h, innerHeight) };
        const area = { ...spot, right: spot.left + w, bottom: spot.top + h };
        return { ...spot, bad: cover(area, keep) * 1000 + cover(area, lit) };
      });
      return spots.reduce((best, spot) => (spot.bad < best.bad ? spot : best));
    }

    function draw() {
      const { left, top, right, bottom } = now.button.getBoundingClientRect();
      const target = { left: left - 6, top: top - 6, right: right + 6, bottom: bottom + 6 };
      const lit = now.lit || target;
      const key = [target, lit].flatMap((b) => [b.left, b.top, b.right, b.bottom].map(Math.round)).concat(innerWidth, innerHeight, shown).join();
      if (key === drawn) return;
      drawn = key;
      const round = Math.min(26, (target.bottom - target.top) / 2);
      [target, lit].forEach((b, i) => {
        for (const [name, v] of Object.entries({ x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top, rx: i ? 40 : round })) holes[i].setAttribute(name, i && !now.lit ? 0 : Math.max(0, v));
      });
      const place = (e, x, y) => { e.style.translate = `${Math.round(x)}px ${Math.round(y)}px`; };
      place(ring, target.left, target.top);
      Object.assign(ring.style, { width: `${target.right - target.left}px`, height: `${target.bottom - target.top}px`, borderRadius: `${round}px` });
      press = [target, ...(now.tapLit ? [lit] : [])];
      const up = bottom + HAND > innerHeight - 4; // 아래에 자리가 없으면 손가락이 위에서 내려온다
      const wide = right - left > 90;
      hand.classList.toggle('up', up);
      place(hand, left + (right - left) * (wide ? 0.78 : 0.6), up ? top + 9 : wide ? bottom - 12 : top + (bottom - top) * 0.66);
      const spot = saySpot(target, lit, up);
      place(say, spot.left, spot.top);
    }

    function look() {
      frame = requestAnimationFrame(look);
      now = document.querySelector('dialog[open], .flow-paw') ? null : next();
      if (now && !now.button.getClientRects().length) now = null; // 아직 화면에 없는 단추
      if (!now) {
        shown = drawn = '';
        box.hidden = true;
        return;
      }
      if (shown !== now.id) {
        shown = now.id;
        text.textContent = now.text;
        box.hidden = false;
        now.button.focus({ preventScroll: true }); // 키보드로도 바로 누를 수 있게
        onShow(shown);
      }
      draw();
    }

    // 화면은 막이 모두 받는다. 밝은 곳이면 단추를 대신 눌러 주고, 어두운 곳이면 말풍선을 한 번 흔든다.
    // 단추가 매장을 따라 움직이는 동안에도 보이는 자리를 누르면 꼭 눌린다.
    const isLit = ({ clientX: x, clientY: y }) => press.some((b) => x > b.left && x < b.right && y > b.top && y < b.bottom);
    block.addEventListener('pointerdown', (event) => {
      if (!now || !isLit(event)) return;
      const { button } = now;
      button.classList.add('is-down');
      setTimeout(() => button.classList.remove('is-down'), 160);
    });
    block.addEventListener('click', (event) => {
      if (!now) return;
      if (isLit(event)) return now.button.click();
      if (!calm.matches) say.animate({ scale: [1, 1.05, 1] }, 260);
    });
    box.querySelector('#coach-skip').addEventListener('click', onSkip);

    return {
      start() { if (!frame) look(); },
      stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        shown = drawn = '';
        box.hidden = true;
      },
    };
  }

  root.Coach = { create };
})(self);
