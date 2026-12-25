// 모든 화면이 함께 쓰는 것: 아이콘 그림, 창 여닫기, 알림 글, 숫자 올리기. 모양은 css/ui.css에, 쓰는 법은 화면-약속.md에 있다.
(function (root) {
  // ---- 아이콘 그림 ----
  // 가로세로 32칸에 그린다. 굵은 외곽선은 글자색을 따르고, 속은 매장과 고양이에 쓰는 파스텔 색으로 채운다.
  const [SUN, PINK, ROSE, MINT, SKY, WOOD, CREAM] = ['#ffd95c', '#fbb1be', '#f58fa3', '#a9e3cb', '#bfe0f5', '#e3b384', '#fff3d6'];
  // 획 하나를 외곽선이 있는 통통한 모양으로 그린다. tip은 획에 이어 붙이는 화살촉이다.
  const puff = (line, tip = '', fill = '#fff') =>
    `<path d="${line}" fill="none" stroke-width="8.800"/><path d="${tip}" fill="currentColor" stroke-width="5.400"/><path d="${line}" fill="none" stroke="${fill}" stroke-width="3.400"/><path d="${tip}" fill="${fill}" stroke="none"/>`;
  const dots = (color, ...list) => `<g fill="${color}" stroke="none">${list.map(([x, y, rx, ry = rx, turn = 0]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})"/>`).join('')}</g>`;
  const paw = (x, y, k, color) => dots(color, [x, y + 2.4 * k, 4.2 * k, 3.4 * k], [x - 4.9 * k, y - 1.3 * k, 1.6 * k, 2.1 * k, -24], [x - 1.8 * k, y - 4.2 * k, 1.7 * k, 2.3 * k, -6], [x + 1.8 * k, y - 4.2 * k, 1.7 * k, 2.3 * k, 6], [x + 4.9 * k, y - 1.3 * k, 1.6 * k, 2.1 * k, 24]);
  const speaker = `<path d="M4.500 12.500V19.500H9.500L16.500 25.500V6.500L9.500 12.500Z" fill="${SUN}"/>`;
  const teeth = 'M16 5.500V26.500M6.900 10.750L25.100 21.250M25.100 10.750L6.900 21.250';
  const head = '<path d="M7.400 12C6.800 8.600 6.900 6 7.900 5.400C9 4.800 11.200 6.400 12.800 8.600Z"/><path d="M24.600 12C25.200 8.600 25.100 6 24.100 5.400C23 4.800 20.800 6.400 19.200 8.600Z"/><path d="M4 18C4 12 8.600 8.800 16 8.800C23.400 8.800 28 12 28 18V20.500C28 24.200 25 25.600 21.500 25.600H10.500C7 25.600 4 24.200 4 20.500Z"/>';

  const ICONS = {
    coin: `<circle cx="16" cy="16" r="12.600" fill="#fdc422"/>${paw(16, 16.4, 1.24, '#a86c10')}`,
    paw: `<g fill="${PINK}"><path d="M16 15C20.500 15 25 19.500 25 23.400C25 26.500 22.300 27.600 19.800 26.900C17.400 26.200 14.600 26.200 12.200 26.900C9.700 27.600 7 26.500 7 23.400C7 19.500 11.500 15 16 15Z"/><ellipse cx="6" cy="14.500" rx="2.700" ry="3.500" transform="rotate(-24 6 14.500)"/><ellipse cx="12" cy="7.700" rx="2.900" ry="3.900" transform="rotate(-6 12 7.700)"/><ellipse cx="20" cy="7.700" rx="2.900" ry="3.900" transform="rotate(6 20 7.700)"/><ellipse cx="26" cy="14.500" rx="2.700" ry="3.500" transform="rotate(24 26 14.500)"/></g>`,
    heart: `<path d="M16 27.500C7 21 3.600 16.500 3.600 11.800C3.600 7.800 6.600 5 10 5C12.600 5 14.900 6.500 16 9C17.100 6.500 19.400 5 22 5C25.400 5 28.400 7.800 28.400 11.800C28.400 16.500 25 21 16 27.500Z" fill="${ROSE}"/><path d="M8.300 12.300Q8.300 9.800 10.600 9.300" fill="none" stroke="#fff" stroke-width="2.400"/>`,
    lock: `<path d="M10 15V11.300A6 6 0 0 1 22 11.300V15" fill="none" stroke-width="7.600"/><path d="M10 15V11.300A6 6 0 0 1 22 11.300V15" fill="none" stroke="#e6e9f2" stroke-width="2.400"/><rect x="5.500" y="14" width="21" height="14" rx="4.500" fill="${SUN}"/><circle cx="16" cy="19.800" r="1.500" fill="currentColor" stroke-width="1.400"/><path d="M16 20.500V23.500"/>`,
    gear: `<path d="${teeth}" stroke-width="11"/><circle cx="16" cy="16" r="10.600" fill="currentColor" stroke="none"/><path d="${teeth}" stroke="${SKY}" stroke-width="5.600"/><circle cx="16" cy="16" r="8" fill="${SKY}" stroke="none"/><circle cx="16" cy="16" r="3.600" fill="#fff" stroke-width="2.600"/>`,
    back: puff('M19.500 7L10.500 16L19.500 25'),
    close: puff('M8.500 8.500L23.500 23.500M23.500 8.500L8.500 23.500'),
    home: `<path d="M7.500 14V27H24.500V14" fill="${CREAM}"/><path d="M12.700 27V21.500A3.300 3.300 0 0 1 19.300 21.500V27Z" fill="${MINT}"/><path d="M5 15.500L16 5.800L27 15.500" fill="none" stroke-width="8.200"/><path d="M5 15.500L16 5.800L27 15.500" fill="none" stroke="${ROSE}" stroke-width="3"/>`,
    map: `<path d="M3.500 9.500L11.800 6.500L20.200 9.500L28.500 6.500V24.500L20.200 27.500L11.800 24.500L3.500 27.500Z" fill="${CREAM}"/><path d="M11.800 6.500V24.500L20.200 27.500V9.500Z" fill="${MINT}"/><path d="M21.500 19.500C17.500 15 16 12.300 16 9.600A5.500 5.500 0 0 1 27 9.600C27 12.300 25.500 15 21.500 19.500Z" fill="${ROSE}"/><circle cx="21.500" cy="9.700" r="1.600" fill="#fff" stroke="none"/>`,
    sound: `${speaker}<path d="M21 12Q23.500 16 21 20M25 8.500Q30 16 25 23.500" fill="none"/>`,
    mute: `${speaker}<path d="M21.500 12.500L28.500 19.500M28.500 12.500L21.500 19.500"/>`,
    play: `<path d="M11 8L23.500 16L11 24Z" fill="currentColor" stroke-width="8.800"/><path d="M11 8L23.500 16L11 24Z" fill="#fff" stroke="#fff" stroke-width="3.400"/>`,
    pause: `<path d="M10.800 8.500V23.500M21.200 8.500V23.500" stroke-width="10"/><path d="M10.800 8.500V23.500M21.200 8.500V23.500" stroke="#fff" stroke-width="4.600"/>`,
    retry: puff('M25 17.500A9 9 0 1 1 16.800 8.500', 'M16.500 3.800L23.200 8.600L16.500 13.400Z'),
    undo: puff('M11 11.500H19A6.300 6.300 0 0 1 19 24.200H11.500', 'M11.500 6L4.800 11.500L11.500 17Z'),
    check: puff('M7 17L13.500 23.500L25 9.500'),
    plus: puff('M16 7V25M7 16H25'),
    minus: puff('M7 16H25'),
    gift: `<path d="M16 10.500C9.500 10.500 6.800 8 8 5.500C9.400 2.700 14.700 4.600 16 10.500ZM16 10.500C22.500 10.500 25.200 8 24 5.500C22.600 2.700 17.300 4.600 16 10.500Z" fill="${SUN}"/><rect x="6" y="15" width="20" height="13" rx="3" fill="${PINK}"/><rect x="3.500" y="10.500" width="25" height="7" rx="3" fill="${PINK}"/><path d="M13.500 10.500H18.500V28H13.500Z" fill="${SUN}"/>`,
    food: `<path d="M6.500 18C6.500 12.500 10.500 8.500 16 8.500C21.500 8.500 25.500 12.500 25.500 18Z" fill="#b98157"/>${dots('#8b5a3a', [12, 13.6, 1.5], [17.2, 12.2, 1.5], [20.8, 15, 1.5])}<path d="M3.500 17.500H28.500L25.800 26.300Q25.300 28 23.500 28H8.500Q6.700 28 6.200 26.300Z" fill="${ROSE}"/>${paw(16, 22.9, 0.62, '#fff')}`,
    cat: `<g fill="currentColor" stroke-width="5.400">${head}</g><g fill="#ffd489" stroke="none">${head}</g><path d="M12.900 9.800V11.900M16 9.600V12.800M19.100 9.800V11.900" stroke="#f7a357" stroke-width="2.200"/>${dots('#f98f95', [7.6, 21.2, 2.1, 1.3], [24.4, 21.2, 2.1, 1.3])}${dots('currentColor', [10.2, 18, 1.6], [21.8, 18, 1.6])}<path d="M13.900 18.600q1.050 1.700 2.100 0q1.050 1.700 2.100 0" fill="none" stroke-width="1.700"/>`,
    sofa: `<path d="M7.500 25V28M24.500 25V28"/><rect x="5.500" y="6" width="21" height="15" rx="5.500" fill="${MINT}"/><path d="M8.500 17.500H23.500V25H8.500Z" fill="#c9f0de"/><rect x="2.500" y="13" width="7" height="12" rx="3.500" fill="${MINT}"/><rect x="22.500" y="13" width="7" height="12" rx="3.500" fill="${MINT}"/>`,
    turn: puff('M7 13.500C7 26.500 25 26.500 25 13.500', 'M2.500 13L7 6.500L11.500 13ZM20.500 13L25 6.500L29.500 13Z'),
    box: `<rect x="5.500" y="13" width="21" height="14.500" rx="2" fill="${WOOD}"/><path d="M5.500 13.500L2.800 8.200H13.500L16 13L18.500 8.200H29.200L26.500 13.500Z" fill="#f3cfa4"/>${paw(16, 21, 0.68, '#a56f45')}`,
    cushion: `<path d="M16 12C25 12 30 14.300 29.200 19C28.500 23.800 24 26 16 26C8 26 3.500 23.800 2.800 19C2 14.300 7 12 16 12Z" fill="${PINK}"/><path d="M8 16.300Q16 13.900 24 16.300" fill="none" stroke="#fff" stroke-width="2.200"/>${paw(16, 21, 0.56, '#ef6f8d')}`,
    info: `<circle cx="16" cy="16" r="12.600" fill="${SKY}"/><path d="M16 15.500V22.500" stroke-width="4"/><circle cx="16" cy="9.700" r="1.100" fill="currentColor"/>`,
  };

  const svg = (name) => `<svg viewBox="0 0 32 32" fill="#fff" stroke="currentColor" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  const icon = (name) => `<i class="ui-icon" data-icon="${name}">${svg(name)}</i>`;
  // 화면에 적어 둔 빈 아이콘을 그림으로 채운다
  function fill() {
    for (const spot of document.querySelectorAll('.ui-icon:empty')) spot.innerHTML = svg(spot.dataset.icon);
  }

  // ---- 창 ----
  // 열고 닫는 움직임은 css가 맡는다. 닫으면 브라우저가 눌렀던 단추로 돌려보내고 close 사건을 알린다. Esc도 브라우저가 처리한다.
  const open = (box) => { if (!box.open) box.showModal(); };
  const close = (box) => { if (box.open) box.close(); };

  const isOutside = ({ target, clientX: x, clientY: y }) => {
    if (!target.matches('dialog.ui-window')) return false;
    const { left, right, top, bottom } = target.getBoundingClientRect();
    return x < left || x > right || y < top || y > bottom;
  };
  let pressed = null; // 바깥에서 누르기 시작한 창. 안에서 끌다가 바깥에서 놓은 것은 닫지 않는다.
  document.addEventListener('pointerdown', (event) => { pressed = isOutside(event) ? event.target : null; });
  document.addEventListener('click', (event) => {
    const box = event.target.closest('dialog.ui-window');
    if (!box) return;
    if (event.target.closest('.ui-close') || (pressed === box && isOutside(event) && !box.hasAttribute('data-stay'))) close(box);
  });

  // ---- 누르는 모양 ----
  // 손가락은 떼고 나서야 :active가 되는 기기가 있어서 닿는 순간 직접 납작하게 하고, 톡 쳐도 보이게 잠깐 둔다.
  // 카드는 목록을 밀다가 함께 눌리지 않게 브라우저에 맡긴다.
  let down = null; // 지금 눌려 있는 단추
  const release = () => { const button = down; down = null; if (button) setTimeout(() => button.classList.remove('is-down'), 90); };
  document.addEventListener('pointerdown', ({ target }) => {
    release();
    down = target.closest('.ui-btn, .ui-icon-btn, .ui-level');
    if (down) down.classList.add('is-down');
  });
  for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, release);

  // ---- 알림 글 ----
  let note = null;
  let timer = 0;
  function toast(text) {
    if (!note) {
      note = document.createElement('p');
      note.className = 'ui-toast';
      note.setAttribute('role', 'status');
      note.popover = 'manual'; // 열려 있는 창보다도 위에 뜬다
      document.body.append(note);
    }
    clearTimeout(timer);
    show(false); // 껐다 켜야 가장 위로 올라오고 움직임도 처음부터 나온다
    note.textContent = text;
    show(true);
    timer = setTimeout(show, 1500 + text.length * 70, false);
  }
  function show(on) {
    if (note.togglePopover) note.togglePopover(on);
    else note.hidden = !on;
  }

  // ---- 숫자 올리기 ----
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const running = new WeakMap(); // 숫자가 움직이는 중인 요소. 새로 부르면 앞의 것은 멈춘다.
  function count(element, from, to) {
    cancelAnimationFrame(running.get(element));
    if (calm.matches || from === to) return void (element.textContent = to);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 650));
      element.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) running.set(element, requestAnimationFrame(step));
    };
    step(start);
  }

  root.Ui = { ICONS: Object.keys(ICONS), icon, open, close, toast, count };
  fill();
  document.addEventListener('DOMContentLoaded', fill); // 이 파일보다 아래에 적은 아이콘까지
})(self);
