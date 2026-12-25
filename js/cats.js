// 임시 고양이 그림. 전부 코드로 그린 SVG다. images 폴더에 그림이 있으면 cat-images.js가 대신 그린다.
// 그림체 기준은 images/guide 폴더의 board.webp와 style.webp: 굵은 먹선, 납작한 옅은 색, 멀리 떨어진 점 눈, 작은 ω 입.
(function (root) {
  const UNIT = 36; // 조각 하나의 높이
  const W = 60; // 고양이 너비
  const INK = '#2e211d'; // 외곽선, 눈, 입
  const LINE = 2.6; // 외곽선 굵기

  // fur 털, mark 무늬
  const COATS = [
    { name: '치즈냥', fur: '#ffd489', mark: '#f7a357' },
    { name: '검은냥', fur: '#6e6563', mark: '#574f4d' },
    { name: '회색냥', fur: '#c3c8d6', mark: '#8b93a8' },
    { name: '삼색냥', fur: '#fffdfa', mark: '#f8b072', spot: '#958c8a' },
    { name: '초코냥', fur: '#c48f6e', mark: '#935f44' },
    { name: '분홍냥', fur: '#ffcbd2', mark: '#f58fa3' },
    { name: '민트냥', fur: '#a9e3cb', mark: '#55b593' },
    { name: '보라냥', fur: '#ccb4f2', mark: '#8f6fd0' },
  ];
  const [CHEESE, BLACK, GRAY, CALICO, CHOCO, PINK, MINT, VIOLET] = COATS.keys();
  const both = (s) => `${s}<g transform="translate(${W} 0) scale(-1 1)">${s}</g>`;

  // 목 위쪽. 앉은 고양이는 길이와 상관없이, 들린 고양이도 모두 이 머리를 쓴다.
  const DOME = 'M.800 20.500C.800 8 11-.500 30-.500C49-.500 59.200 8 59.200 20.500';
  // 같은 머리 아래로 몸통만 길어지는 찹쌀떡 같은 몸과 짧은 두 발. 외곽선은 이 선의 바깥쪽에 그린다.
  function bodyPath(len) {
    const h = len * UNIT - 3;
    return `${DOME}V${h - 12.500}C59.200 ${h - 5} 51 ${h - 2.700} 43 ${h - 2.700}H17C9 ${h - 2.700} .800 ${h - 5} .800 ${h - 12.500}Z`;
  }
  const nubs = (len) => both(`<ellipse cx="17.500" cy="${len * UNIT - 7}" rx="2.600" ry="2.900"/>`);
  const EAR = 'M11 10C10.800 3.500 11.300-2 13-3.600C14.600-4.900 18.500-3 22 1.500Z';
  const EARS = both(`<path d="${EAR}"/>`);

  // 여러 고양이가 함께 쓰는 오려 내기 틀. 무늬가 외곽선 밖으로 나가지 않게 한다.
  const clipPath = (id, d) => `<clipPath id="${id}"><path d="${EAR}"/><path d="${EAR}" transform="translate(${W} 0) scale(-1 1)"/><path d="${d}"/></clipPath>`;
  const clips = [1, 2, 3, 4].map((n) => clipPath(`body${n}`, bodyPath(n))).join('') + clipPath('held', `${DOME}V230H.800Z`);
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${clips}</defs></svg>`);

  // 여러 도형을 한 덩어리로 칠한다. 외곽선은 합친 모양의 바깥쪽에만 보인다.
  const blob = (fill, shapes) =>
    `<g fill="${INK}" stroke="${INK}" stroke-width="${LINE * 2}" stroke-linejoin="round">${shapes}</g><g fill="${fill}">${shapes}</g>`;
  // 끝이 둥근 붓 자국
  const dabs = (color, width, d) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;

  // 분홍냥의 꽃무늬
  const flower = (x, y, r, color) =>
    `<g fill="${color}">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - r}" rx="${r * 0.72}" ry="${r}" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#fff3d6"/>`;

  // 이마와 볼의 무늬
  function headMarks(color) {
    const k = COATS[color];
    if (color === CALICO) {
      return `<path d="M-2-8H27C30 4 26 14 15 14.500C8 15 5 18-2 19Z" fill="${k.mark}"/><path d="M62-8H42C38 2 42 9 49 9.500C54 10 57 12 62 13Z" fill="${k.spot}"/>`;
    }
    if (color === GRAY) {
      // 이마에서 입까지 내려오는 흰 무늬
      return '<path d="M27.500-2H32.500C32.800 6 34 11 37 15.500C41.500 20 39 26.500 30 26.500C21 26.500 18.500 20 23 15.500C26 11 27.200 6 27.500-2Z" fill="#fbfbff"/>' + dabs(k.mark, 3.600, 'M0 13H5.500M60 13H54.500M0 21.500H6.500M60 21.500H53.500');
    }
    if (color === MINT) return `<g fill="${k.mark}"><circle cx="24" cy="5.500" r="2.400"/><circle cx="36" cy="5.500" r="2.400"/><circle cx="30" cy="9.500" r="2.400"/></g>`;
    if (color === VIOLET) return `<path d="M33.500 1.500A6 6 0 1 0 36.500 9.500A5 5 0 0 1 33.500 1.500Z" fill="#fff3b8" stroke="${k.mark}" stroke-width="1.400"/>`;
    if ([CHEESE, CHOCO].includes(color)) {
      return dabs(k.mark, 3.400, 'M23.500 3V7M30 2V8.500M36.500 3V7') + dabs(k.mark, 3.600, 'M0 13H5.500M60 13H54.500M0 21.500H6.500M60 21.500H53.500');
    }
    return '';
  }

  // 몸통 무늬. 조각마다 한 번씩 되풀이되어 길이를 셀 수 있다.
  function bodyMarks(color, len) {
    const k = COATS[color];
    let s = '';
    for (let i = 1; i < len; i++) {
      const y = i * UNIT;
      if (color === CALICO) s += `<ellipse cx="57" cy="${y + 4}" rx="12" ry="9" fill="${k.mark}"/><ellipse cx="2" cy="${y + 17}" rx="13" ry="9.500" fill="${k.spot}"/>`;
      else if (color === PINK) s += flower(14, y + 14, 3.400, k.mark) + flower(46, y + 5, 2.700, k.mark);
      else if (color === MINT) s += `<g fill="${k.mark}"><circle cx="13" cy="${y + 4}" r="4"/><circle cx="47" cy="${y + 4}" r="4"/><circle cx="30" cy="${y + 13}" r="4"/></g>`;
      else if (color === VIOLET) s += dabs(k.mark, 4, `M5 ${y + 8}L14 ${y + 2}L23 ${y + 8}L30 ${y + 2}L37 ${y + 8}L46 ${y + 2}L55 ${y + 8}`);
      else s += dabs(k.mark, 5, `M0 ${y + 4}H10M60 ${y + 4}H50M0 ${y + 15}H13M60 ${y + 15}H47`);
    }
    return s;
  }

  // 멀리 떨어진 점 눈과 작은 ω 입. 기쁘면 입을 다문 채 눈웃음을 짓는다.
  function face(color, mood) {
    const line = color === BLACK ? '#ffe07a' : INK;
    const dot = (x, r) => (color === BLACK ? `<circle cx="${x}" cy="18" r="${r + 0.8}" fill="${line}"/><circle cx="${x}" cy="18" r="${r - 0.8}" fill="${INK}"/>` : `<circle cx="${x}" cy="18" r="${r}" fill="${INK}"/>`);
    const eyes = {
      asleep: dabs(line, 2, 'M14.5 17.5q3 2.400 6 0M39.5 17.5q3 2.400 6 0'),
      happy: dabs(line, 2.300, 'M15 18.800q3.300-4.200 6.600 0M38.400 18.800q3.300-4.200 6.600 0'),
    }[mood] || `<g class="eyes">${dot(17.5, 2.2)}${dot(42.5, 2.2)}</g>`;
    const blush = both(`<ellipse cx="11.5" cy="23.5" rx="3.800" ry="2.200" fill="#f98f95" opacity="${color === BLACK ? 0.5 : 0.62}"/>`);
    const mouth = {
      happy: `${dabs(INK, 2.100, 'M25.200 18.600q2.400 3.400 4.800 0q2.400 3.400 4.800 0')}`,
    }[mood] || dabs(INK, 2.100, 'M26.2 18.6q1.9 2.900 3.8 0q1.9 2.900 3.8 0');
    return blush + eyes + mouth;
  }

  // 머리 위에 얹는 것. 분홍냥은 꽃, 잠들면 모자, 기쁘면 반짝이는 선.
  function topping(color, mood) {
    if (mood === 'asleep') {
      return `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M17 4C20-6 32-10 43-7.500C47-6.500 48-3 46.500 0C45-3 42-3 42 4Z" fill="#cdb8ee"/><rect x="14" y=".8" width="31" height="6.400" rx="3.200" fill="#fff"/><circle cx="48.500" cy=".8" r="3.900" fill="#fff"/></g>`;
    }
    const petals = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="45" cy="-1" rx="2.700" ry="3.300" transform="rotate(${a} 45 3)"/>`).join('');
    const blossom = color === PINK ? `<g stroke="${INK}" stroke-width="3.400" fill="${INK}">${petals}</g><g fill="#f893a8">${petals}</g><circle cx="45" cy="3" r="1.700" fill="#fff0c2"/>` : '';
    return blossom + (mood === 'happy' ? dabs('#fdc422', 2.400, 'M23-6.500L21.300-10M30-7.500V-11.800M37-6.500L38.700-10') : '');
  }

  // 기둥에 앉은 고양이의 몸. 길이가 len조각이고 왼쪽 위가 (0, 0)이다. 귀는 위로 조금 튀어나온다.
  const torso = (color, len) =>
    blob(COATS[color].fur, `${EARS}${nubs(len)}<path d="${bodyPath(len)}"/>`) + `<g clip-path="url(#body${len})">${headMarks(color)}${bodyMarks(color, len)}</g>`;
  const cat = (color, len, mood) => torso(color, len) + topping(color, mood) + face(color, mood);

  // 색을 가린 상자. 고양이 한 조각과 크기가 같다.
  const boxed = `<g stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round"><rect x="3" y="8" width="54" height="24.500" rx="3" fill="#e3b384"/><path d="M3 9L-0.500 1.500H26L30 8L34 1.500H60.500L57 9Z" fill="#f3cfa4"/></g><text x="30" y="27.500" font-size="18" text-anchor="middle" fill="${INK}">?</text>`;

  // 액체라서 들면 몸이 늘어난다
  const heldHeight = (len) => Number(((len + 1.35) * UNIT - 3).toFixed(1));

  // 겨드랑이 아래로 늘어진 몸. 손이 잡은 곳은 조금 들어가고, 끝은 콩알 같은 두 발과 꼬리다.
  function dangling(color, len) {
    const k = COATS[color];
    const h = heldHeight(len);
    const tail = `M46 ${h - 6}C56 ${h} 56 ${h + 5} 53.500 ${h + 10}C52 ${h + 15} 55.500 ${h + 18} 60 ${h + 16}`;
    const body = `M.800 26V38C.800 44 5.500 45 5.500 50C5.500 55 .800 54 .800 58V${h - 17}C.800 ${h - 8} 10 ${h - 4} 21 ${h - 4}H39C50 ${h - 4} 59.200 ${h - 8} 59.200 ${h - 17}V58C59.200 54 54.500 55 54.500 50C54.500 45 59.200 44 59.200 38V26Z`;
    const feet = both(`<ellipse cx="17.500" cy="${h - 3.500}" rx="5" ry="4.500"/>`);
    return dabs(INK, 11, tail) + dabs(color === CALICO ? k.spot : k.fur, 5.800, tail) + blob(k.fur, `<path d="${body}"/>${feet}`) +
      `<g clip-path="url(#held)"><g transform="translate(0 22)">${bodyMarks(color, len)}</g></g>`;
  }

  // 손등 위에 걸친 앞발
  const arms = (color) =>
    both(dabs(INK, 15.200, 'M2 39.500Q0 39.500-.800 42.500') + dabs(COATS[color].fur, 10, 'M9 39.500H3Q0 39.500-.800 42.500') + dabs(INK, 1.700, 'M-2.800 43.400L-3.500 45.800M.700 44.200L.400 46.600'));

  // 들린 얼굴. 턱에는 선이 없고 몸으로 그대로 이어진다.
  function heldHead(color) {
    const k = COATS[color];
    return blob(k.fur, `${EARS}<path d="${DOME}V36H.800Z"/>`) + `<path d="M.800 32H59.200V42H.800Z" fill="${k.fur}"/>` +
      `<g clip-path="url(#held)">${headMarks(color)}</g>` + topping(color, '') + face(color, '');
  }

  // 겨드랑이를 받친 왼손. 오른손은 뒤집어 쓴다. 엄지는 배 위에 올라온다.
  const HAND = (() => {
    const palm = '<path d="M-15.500 80V61C-15.500 50 -11 44.500 -3 44.500C4 44.500 8 48.500 8 55V80Z"/>';
    const thumb = 'M3 69C8 67 11 62 11.500 56.500';
    const sleeve = `<rect x="-18" y="76" width="28" height="11" rx="3" fill="#f9b4bf" stroke="${INK}" stroke-width="${LINE}"/>`;
    return blob('#fff', palm) + dabs(INK, 13, thumb) + dabs('#fff', 7.800, thumb) + dabs('#fff', 9, 'M-3 70H3') + sleeve;
  })();

  // 두 손에 들려 축 늘어진 고양이. hang만 따로 흔들린다.
  const heldCat = (color, len) => `<g class="hang">${dangling(color, len)}</g>` + both(HAND) + heldHead(color) + arms(color);

  const snore = (x, y) =>
    `<g class="snore" fill="${INK}" stroke="#fff8f0" stroke-width="3.500" paint-order="stroke"><text x="${x}" y="${y}" font-size="15">z</text><text x="${x + 8}" y="${y - 8}" font-size="11">z</text></g>`;

  root.CatArt = { UNIT, W, COATS, cat, boxed, heldCat, heldHeight, snore, hand: HAND };
})(self);
