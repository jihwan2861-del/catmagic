// 타이틀 화면: 로고, 카페 앞 거리, 눌러서 시작. 거리의 그림은 blender/title.py가 뽑는다.
(function (root) {
  const { Ui, Windows } = root;
  const $ = (id) => document.getElementById(id);

  // ---- 로고 ----
  // 글꼴에 기대지 않고 굵은 획으로 그린다. 한 글자의 획을 모두 넓게 깐 다음(크림색, 짙은 색) 제 색으로 다시 그린다.
  const INK = '#2e211d';
  const NYANG = ['M19 15V37Q19 46 28 45.500Q41 45 49 42', 'M70 8V60', 'M70 24H90', 'M70 41H90']; // ㄴ, ㅑ. ㅇ은 고양이 얼굴이다
  const GEUL = ['M21 13H68Q75 13 74 20Q73 28 70 34', 'M7 48H93', 'M24 65H67Q75 65 75 72.500Q75 80 67 80H33Q25 80 25 87.500Q25 95.500 33 95.500H78Q90 95.500 90 86']; // ㄱ, ㅡ, ㄹ
  const FACE = 'M28 72C26 62 27 56 30 55C33 54 37 57 40 60Q48 57.500 56 60C59 57 63 54 66 55C69 56 70 62 68 72C71 86 62 96 48 96C34 96 25 86 28 72Z';
  const line = (list, color, width) => `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${list.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  const back = (list, face, color, more) => line(list, color, 26.5 + more) + (face ? `<path d="${FACE}" fill="${color}" stroke="${color}" stroke-width="${13 + more}" stroke-linejoin="round"/>` : '');
  const face = (color) => `<path d="${FACE}" fill="${color}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M31.500 58.500L32 65L36.500 61.500ZM64.500 58.500L64 65L59.500 61.500Z" fill="#ffb3bd"/><g fill="${INK}"><circle cx="39.500" cy="77" r="3"/><circle cx="56.500" cy="77" r="3"/></g><path d="M43 81.500Q45.500 85 48 81.500Q50.500 85 53 81.500" fill="none" stroke="${INK}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><g fill="#f58fa3" opacity=".85"><ellipse cx="34" cy="83.500" rx="3.600" ry="2.200"/><ellipse cx="62" cy="83.500" rx="3.600" ry="2.200"/></g>`;
  // [획, 글자색, 고양이 색, 자리, 빛나는 곳]
  const LETTERS = [
    [NYANG, '#ff9db3', '#ffd489', 'translate(0 6) rotate(-6 50 50)', 'M17.500 17V28M68.500 10V22'],
    [GEUL, '#fffaf4', '', 'translate(101 -2) rotate(-1 50 50)', ''],
    [NYANG, '#ffd13d', '#fffdfa', 'translate(203 1) rotate(3 50 50)', 'M17.500 17V28M68.500 10V22'],
    [GEUL, '#fffaf4', '', 'translate(303 6) rotate(5 50 50)', ''],
  ];
  const LAYERS = [
    ([list, , cat]) => back(list, cat, '#fffaf4', 11),
    ([list, , cat]) => back(list, cat, INK, 0),
    ([list, color, cat, , shine]) => `${line(list, color, 13.5)}<path d="${shine}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>${cat ? face(cat) : ''}`,
  ];
  // 글자마다 --i를 적어 두면 css가 차례로 튀어 오르게 한다
  const LOGO = `<svg viewBox="-12 -14 428 132" role="img" aria-label="냥글냥글">${LAYERS.map((draw) => LETTERS.map((letter, i) => `<g style="--i:${i}"><g transform="${letter[3]}">${draw(letter)}</g></g>`).join('')).join('')}</svg>`;

  // ---- 거리 ----
  // blender/title.py가 적어 주는 [너비, 높이, 발의 가로, 발의 세로, 한 칸의 픽셀 수]
  const PICS = {
    'cafe-front': [1078, 1298, 539, 1281, 200],
    'house-bakery': [500, 678, 219, 556, 120], 'house-books': [482, 690, 213, 586, 120], 'house-clock': [431, 861, 193, 754, 120],
    'house-florist': [506, 757, 230, 650, 120], 'house-mart': [490, 789, 225, 664, 120], 'house-flat': [461, 893, 222, 768, 120],
    'street-lamp': [156, 421, 50, 404, 150], 'street-tree': [368, 413, 183, 384, 150], 'street-pink': [368, 413, 183, 384, 150],
    'street-pot': [239, 317, 119, 282, 170], 'street-flower': [274, 137, 137, 116, 170], 'street-mail': [194, 239, 72, 237, 170],
    'street-sign': [234, 349, 117, 328, 190], 'street-taxi': [408, 294, 202, 241, 170], 'street-van': [457, 328, 237, 273, 170],
    'owner-1': [463, 671, 226, 647, 290], 'owner-2': [463, 670, 234, 646, 290],
    'cat-cheese': [322, 268, 161, 217, 280], 'cat-pink': [322, 268, 161, 217, 280], 'cat-calico': [322, 244, 161, 193, 280],
    'cat-black': [330, 224, 165, 173, 280], 'cat-gray': [322, 224, 161, 173, 280], 'cat-choco': [340, 231, 170, 173, 280],
    'cat-mint': [322, 224, 161, 173, 280], 'cat-violet': [322, 224, 161, 173, 280],
  };
  // [그림, 가로, 세로, 배율, 움직임]. 가로는 화면 가운데에서, 세로는 보도의 끝에서 잰 칸 수다. 좁은 화면에서는 가운데 것만 보인다.
  const SCENE = [
    ['house-mart', -11.4, 3.5], ['house-clock', -7.95, 3.5], ['house-books', -4.6, 3.5], ['house-bakery', 4.6, 3.5], ['house-florist', 8.2, 3.5], ['house-flat', 11.8, 3.5],
    ['cafe-front', 0, 2],
    ['street-pink', -3.5, 1.75], ['street-tree', 3.8, 1.75], ['street-tree', -9.6, 1.75], ['street-pink', 10, 1.75],
    ['street-lamp', -6.1, 1.3, 1.15], ['street-lamp', 6.2, 1.3, 1.15],
    ['street-flower', -1.12, 1.65], ['street-sign', 2.78, 1.4], ['street-mail', 5, 1.4, 1.15], ['street-pot', -5, 1.5], ['street-pot', 8, 1.5],
    ['owner-1', -0.4, 0.76, 1.22, 'wave'], ['owner-2', -0.4, 0.76, 1.22, 'wave'],
    ['cat-gray', -2.35, 1.05, 1.08, 'breathe'], ['cat-pink', 1.5, 0.92, 1.08, 'hop'], ['cat-black', -1.75, 0.26, 1.08, 'hop'], ['cat-cheese', 0.75, 0.2, 1.08, 'breathe'], ['cat-calico', 2.35, 0.26, 1.08, 'breathe'],
    ['cat-violet', 4.4, 0.5, 1.08, 'breathe'], ['cat-mint', -4.15, 0.46, 1.08, 'breathe'], ['cat-choco', 7.1, 0.55, 1.08, 'hop'],
    ['street-van', 0, -0.75, 1, 'back'], ['street-taxi', 0, -1.3, 1.05, 'drive'],
  ];

  function street() {
    return SCENE.map(([name, x, y, times = 1, move = ''], i) => {
      const [w, h, footX, footY, scale] = PICS[name];
      const place = { '--x': x, '--y': (y - ((h - footY) / scale) * times).toFixed(3), '--w': ((w / scale) * times).toFixed(3), '--foot': `${((footX / w) * 100).toFixed(1)}%`, '--i': i };
      return `<img src="images/title/${name}.webp" alt="" width="${w}" height="${h}" draggable="false" class="${move && `flow-${move}`}" style="${Object.entries(place).map((p) => p.join(':')).join(';')}">`;
    }).join('');
  }

  let saved;

  function drawSound() {
    $('title-sound').innerHTML = Ui.icon(saved.sound ? 'sound' : 'mute');
    $('title-sound').setAttribute('aria-pressed', saved.sound);
  }

  function open() {
    $('title-screen').hidden = false;
    drawSound();
    Windows.focusOn($('title-screen'), $('start'));
  }

  function close() {
    $('title-screen').hidden = true;
  }

  // 카페 그림을 얼마나 받았는지(0~1). 다 받으면 막대가 사라진다. 다 받기 전에 시작해도 된다.
  function progress(part) {
    $('title-load').style.setProperty('--fill', part);
    $('title-load').hidden = part >= 1;
  }

  function init(options) {
    ({ saved } = options);
    $('logo').innerHTML = LOGO;
    $('title-street').innerHTML = street();
    // 소리 단추만 빼고 어디를 눌러도 시작한다
    // 소리 단추는 누르면 그림이 바뀌어서 event.target으로는 알 수 없다. 누른 길에 단추가 있었는지 본다.
    $('title-screen').addEventListener('click', (event) => { if (!event.composedPath().includes($('title-sound'))) options.onStart(); });
    $('title-screen').addEventListener('keydown', (event) => { if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) options.onStart(); });
    $('title-sound').addEventListener('click', () => {
      Windows.setSound(!saved.sound);
      drawSound();
    });
  }

  root.TitleView = { init, open, close, progress, LOGO };
})(self);
