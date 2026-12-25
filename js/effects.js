// 잠깐 나타났다 사라지는 것: 고양이를 들고 놓고 합칠 때의 표시, 화면을 바꿀 때 덮는 발바닥, 축하할 때 터지는 조각
(function (root) {
  const { UNIT, W } = root.CatArt;
  const INK = '#2e211d';
  const SUN = '#fdc422';

  // 네 갈래로 빛나는 별
  const star = (x, y, r) => {
    const i = r * 0.26;
    return `<path d="M${x} ${y - r}Q${x + i} ${y - i} ${x + r} ${y}Q${x + i} ${y + i} ${x} ${y + r}Q${x - i} ${y + i} ${x - r} ${y}Q${x - i} ${y - i} ${x} ${y - r}Z" fill="${SUN}" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"/>`;
  };
  const dabs = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const puff = `<path d="M-3 0C-12 2-17-5-12-10C-13-16-4-18-2-12" fill="#fff" stroke="${INK}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`;

  const KINDS = {
    // 들었을 때: 귀 옆에서 톡 튀는 선
    lift: () => dabs('M-3-4L-9-9M-6 5L-13 3M63-4L69-9M66 5L73 3', SUN, 3.400),
    // 놓았을 때: 발밑에서 퍼지는 먼지
    land: (h) => `<g transform="translate(0 ${h + 1})">${puff}</g><g transform="translate(${W} ${h + 1}) scale(-1 1)">${puff}</g>`,
    // 합쳐질 때: 별과 빛
    join: (h) => star(-7, 8, 7) + star(W + 7, 14, 8) + star(-6, h - 12, 6) + star(W + 6, h - 6, 6) + dabs('M22-13L19-20M30-14.500V-23M38-13L41-20', SUN, 3.600),
  };

  // x, y는 고양이의 왼쪽 위, len은 고양이 길이
  function sparkle(kind, x, y, scale, len) {
    const h = len * UNIT - 3;
    const box = document.createElement('div');
    box.className = 'flying spark';
    box.style.transform = `translate(${x}px, ${y}px)`;
    box.innerHTML = `<svg width="${W * scale}" height="${h * scale}" viewBox="0 0 ${W} ${h}" style="display:block;overflow:visible" aria-hidden="true"><g>${KINDS[kind](h)}</g></svg>`;
    document.body.append(box);
    setTimeout(() => box.remove(), 560);
  }

  // ---- 화면을 바꿀 때 ----
  const PAW = `<svg viewBox="2 2 28 27" fill="#fbaab8" stroke="${INK}" stroke-width="1" aria-hidden="true"><path d="M16 15C20.500 15 25 19.500 25 23.400C25 26.500 22.300 27.600 19.800 26.900C17.400 26.200 14.600 26.200 12.200 26.900C9.700 27.600 7 26.500 7 23.400C7 19.500 11.500 15 16 15Z"/><ellipse cx="6" cy="14.500" rx="2.700" ry="3.500" transform="rotate(-24 6 14.500)"/><ellipse cx="12" cy="7.700" rx="2.900" ry="3.900" transform="rotate(-6 12 7.700)"/><ellipse cx="20" cy="7.700" rx="2.900" ry="3.900" transform="rotate(6 20 7.700)"/><ellipse cx="26" cy="14.500" rx="2.700" ry="3.500" transform="rotate(24 26 14.500)"/></svg>`;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // 커다란 고양이 발이 내려와 화면을 덮으면 swap으로 화면을 바꾸고, 다시 올라간다. 움직임은 css/flow.css에 있다.
  async function cover(swap) {
    const paw = document.createElement('div');
    paw.className = 'flow-paw';
    paw.innerHTML = PAW + '<i></i>'.repeat(4);
    document.body.append(paw);
    await wait(210);
    swap();
    await wait(50); // 새 화면이 그려질 틈을 준다
    paw.classList.add('up');
    await wait(240);
    paw.remove();
  }

  // ---- 축하할 때 ----
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const BITS = ['#fbaab8', '#ffd95c', '#a9e3cb', '#bfe0f5'];

  // box의 위쪽 가운데에서 별과 동그라미가 사방으로 튄다
  function burst(box, count = 18) {
    if (calm.matches) return;
    for (let i = 0; i < count; i++) {
      const bit = document.createElement('i');
      bit.className = 'flow-bit';
      bit.innerHTML = i % 3 ? `<svg viewBox="-8 -8 16 16"><circle r="4.500" fill="${BITS[i % 4]}" stroke="${INK}" stroke-width="2"/></svg>` : `<svg viewBox="-10 -10 20 20">${star(0, 0, 9)}</svg>`;
      box.append(bit);
      const turn = ((i + 0.5) / count) * Math.PI * 2;
      const [x, y] = [Math.cos(turn) * (120 + (i % 4) * 26), Math.sin(turn) * (70 + (i % 5) * 20)];
      bit.animate([
        { transform: 'translate(0, 0) scale(.3)', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(1.100)`, opacity: 1, offset: 0.55, easing: 'ease-in' },
        { transform: `translate(${x * 1.15}px, ${y + 90}px) scale(.8) rotate(160deg)`, opacity: 0 },
      ], { duration: 900 + (i % 5) * 90, easing: 'cubic-bezier(.1, .8, .4, 1)', fill: 'both' });
      setTimeout(() => bit.remove(), 1400);
    }
  }

  // 작은 그림(html)이 from에서 to로 여러 개 날아간다. 하나씩 닿을 때마다 land(몇 번째)를 부른다.
  function fling(box, html, from, to, count, land) {
    if (calm.matches) return void land(0);
    const home = box.getBoundingClientRect();
    const [a, b] = [from, to].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - home.left, r.top + r.height / 2 - home.top]; });
    for (let i = 0; i < count; i++) {
      const bit = document.createElement('i');
      bit.className = 'flow-fly';
      bit.innerHTML = html;
      box.append(bit);
      const [mx, my] = [a[0] + (i - (count - 1) / 2) * 26, a[1] - 34 - (i % 2) * 16];
      bit.animate([
        { transform: `translate(${a[0]}px, ${a[1]}px) scale(.4)`, opacity: 0 },
        { transform: `translate(${mx}px, ${my}px) scale(1.150)`, opacity: 1, offset: 0.4, easing: 'ease-in' },
        { transform: `translate(${b[0]}px, ${b[1]}px) scale(.7)`, opacity: 1 },
      ], { duration: 520, delay: i * 70, easing: 'ease-out', fill: 'both' });
      setTimeout(() => {
        bit.remove();
        land(i);
      }, 520 + i * 70);
    }
  }

  Object.assign(root, { star, sparkle, wait, cover, burst, fling });
})(self);
