// images 폴더에 그림이 있으면 코드 그림 대신 쓴다. 그림 규격은 images/README.md에 있다.
(function (root) {
  const art = root.CatArt;
  const { UNIT, W } = art;
  const drawn = { cat: art.cat, heldCat: art.heldCat };
  const FOLDERS = ['cheese', 'black', 'gray', 'calico', 'choco', 'pink', 'mint', 'violet']; // COATS와 같은 순서
  const BODIES = ['body-1', 'body-2', 'body-3', 'body-4', 'head-held', 'held-body']; // 고양이마다 한 벌
  const FACES = ['face', 'face-sleep', 'face-happy']; // 모든 고양이가 함께 쓴다. 눈이 노란 검은냥만 따로 있다.
  const BLACK = 1;

  const ready = new Set();
  const kept = []; // 불러온 그림을 브라우저가 버리지 않게 붙잡아 둔다
  let hand = art.hand;

  const facePath = (color, part) => (color === BLACK ? `images/black/${part}.png` : `images/${part}.png`);

  const path = (color, part) => `images/${FOLDERS[color]}/${part}.png`;
  const image = (href, x, y, w, h) => `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;

  // 길이에 맞는 몸을 놓고 그 위에 얼굴을 얹는다
  function cat(color, len, mood) {
    if (!ready.has(color)) return drawn.cat(color, len, mood);
    const look = mood === 'asleep' ? 'face-sleep' : mood === 'happy' ? 'face-happy' : 'face';
    return image(path(color, `body-${len}`), -4, -8, 68, len * UNIT + 8) + image(facePath(color, look), -4, -14, 68, 44);
  }

  // 들린 몸은 세 토막으로 나눠 가운데만 늘린다. 발과 꼬리는 찌그러지지 않는다.
  function heldCat(color, len) {
    if (!ready.has(color)) return drawn.heldCat(color, len);
    const more = UNIT * (len - 1);
    const slice = (from, to, y, h) =>
      `<svg x="-14" y="${y}" width="88" height="${h}" viewBox="0 ${from} 88 ${to - from}" preserveAspectRatio="none">${image(path(color, 'held-body'), 0, 0, 88, 88)}</svg>`;
    // 가운데를 조금 길게 깔고 위아래 토막을 덮어 이음선을 가린다
    const body = slice(39, 43, 58.5, 5 + more) + slice(0, 39, 20, 39) + slice(43, 88, 63 + more, 45);
    return `<g class="hang">${body}</g>${hand}<g transform="translate(${W} 0) scale(-1 1)">${hand}</g>${image(path(color, 'head-held'), -14, -12, 88, 64)}`;
  }

  const load = (href) => new Promise((resolve) => {
    const picture = new Image();
    picture.onload = () => {
      kept.push(picture);
      resolve(true);
    };
    picture.onerror = () => resolve(false);
    picture.src = href;
  });

  // 필요한 그림이 모두 있는 고양이만 바꾼다. 만드는 도중에도 게임은 그대로 할 수 있다.
  async function loadCat(color) {
    if (!(await load(path(color, 'body-1')))) return;
    const files = BODIES.map((part) => path(color, part)).concat(FACES.map((part) => facePath(color, part)));
    const found = await Promise.all(files.map(load));
    const missing = files.filter((_, i) => !found[i]);
    if (missing.length) console.warn(`${art.COATS[color].name}: 빠진 그림이 있어 임시 그림을 씁니다 - ${missing.join(', ')}`);
    else ready.add(color);
  }

  async function loadAll() {
    await Promise.all(FOLDERS.map((_, color) => loadCat(color)));
    if (!ready.size) return false;
    if (await load('images/hand.png')) hand = image('images/hand.png', -24, 40, 48, 56);
    return true;
  }

  Object.assign(art, { cat, heldCat, loadImages: loadAll });
})(self);
