// 카페 점장 설기. 얼굴 없는 바탕 그림(images/owner.webp) 위에 표정만 코드로 그려 얹는다.
(function (root) {
  const INK = '#2b1d1b';
  const W = 624;
  const H = 952;
  const L = [215, 461]; // 왼쪽 눈과 오른쪽 눈의 가운데
  const R = [408, 461];
  const line = `fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"`;
  const both = (draw) => draw(...L, 1) + draw(...R, -1);
  const dots = (rx, ry) => both((x, y) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/>`);
  const cat = `<path d="M281 482q15 20 31 2q16 18 31-2" ${line}/>`;
  const open = `<path d="M281 480q15 14 31 0q16 14 31 0q-2 34-31 34t-31-34Z" fill="#d9626f" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;

  const FACES = {
    smile: dots(21, 27) + cat,
    happy: both((x, y) => `<path d="M${x - 24} ${y + 10}q24-34 48 0" ${line}/>`) + open,
    surprised: both((x, y) => `<ellipse cx="${x}" cy="${y - 3}" rx="25" ry="32" fill="${INK}"/><circle cx="${x - 8}" cy="${y - 15}" r="8" fill="#fff"/>`) + `<ellipse cx="312" cy="497" rx="13" ry="16" fill="#d9626f" stroke="${INK}" stroke-width="7"/>`,
    flustered: both((x, y, side) => `<path d="M${x - 19 * side} ${y - 18}l${38 * side} 18l${-38 * side} 18" ${line}/>`) + `<path d="M284 496q9-12 18 0t18 0t18 0" ${line}/><path d="M487 392q-22 32 0 40q22-8 0-40Z" fill="#bfe3f5" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`,
    sleepy: both((x, y) => `<path d="M${x - 24} ${y + 2}q24 22 48 0" ${line}/>`) + `<ellipse cx="312" cy="494" rx="10" ry="8" fill="#d9626f" stroke="${INK}" stroke-width="6"/>`,
    proud: both((x, y) => `<path d="M${x - 24} ${y + 10}q24-34 48 0" ${line}/>`) + cat + `<path d="M333 492l7 15l9-17" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`,
  };

  const owner = (face = 'smile') => `<image href="images/owner.webp" width="${W}" height="${H}"/>${FACES[face]}`;
  root.CafeOwner = { W, H, FACES, owner };
})(self);
