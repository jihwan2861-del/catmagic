// 두 손에 들린 고양이. 겨드랑이를 축으로 흔들리고, 몸은 액체처럼 아래로 늘어난다. 규칙은 모르고 움직임만 맡는다.
(function (root) {
  const { UNIT, W, heldCat, heldHeight } = root.CatArt;
  const GRIP = 46; // 손이 받친 높이
  const limit = (v, max) => Math.max(-max, Math.min(max, v));

  // x, y는 정수리의 화면 위치
  function holdCat({ color, len, scale, x, y, calm }) {
    const h = heldHeight(len);
    const box = document.createElement('div');
    box.className = 'flying';
    box.innerHTML = `<svg width="${W * scale}" height="${h * scale}" viewBox="0 0 ${W} ${h}" style="display:block;overflow:visible;transform-origin:50% ${GRIP * scale}px" aria-hidden="true">${heldCat(color, len)}</svg>`;
    const body = box.firstChild;
    const hang = body.querySelector('.hang');
    hang.style.transformOrigin = `${W / 2}px ${GRIP}px`;
    document.body.append(box);

    let goalX = x;
    let goalY = y;
    let angle = 0;
    let spin = 0;
    let stretch = calm ? 1 : Math.max(0.6, (len * UNIT - 3) / h); // 기둥 안에서의 길이로 시작한다
    let pull = 0;
    let last = 0;
    let frame = 0;

    function draw() {
      box.style.transform = `translate(${x - (W / 2) * scale}px, ${y}px)`;
      body.style.transform = `rotate(${angle * 0.35}deg) scale(${1 / Math.sqrt(stretch)}, ${stretch})`;
      hang.style.transform = `rotate(${angle * 0.4}deg)`; // 손보다 몸이 더 흔들린다
    }

    function step(now) {
      const dt = Math.min(0.032, (now - (last || now - 16)) / 1000);
      last = now;
      if (dt > 0) {
        const ease = 1 - Math.exp(-dt * 24);
        const dx = (goalX - x) * ease;
        const dy = (goalY - y) * ease;
        x += dx;
        y += dy;
        // 옆으로 끌면 몸이 뒤처지고, 위로 들면 더 길어진다
        spin += ((limit((dx / dt) * 0.05, 40) - angle) * 120 - spin * 7) * dt;
        angle += spin * dt;
        pull += ((1.04 + limit((-dy / dt) * 0.0004, 0.2) - stretch) * 190 - pull * 9) * dt;
        stretch = Math.max(0.7, stretch + pull * dt);
        draw();
      }
      frame = requestAnimationFrame(step);
    }

    draw();
    if (!calm) frame = requestAnimationFrame(step);

    return {
      follow(nextX, nextY) {
        goalX = nextX;
        goalY = nextY;
        if (!calm) return;
        x = nextX;
        y = nextY;
        draw();
      },
      // 지금 고양이의 왼쪽 위
      corner: () => ({ x: x - (W / 2) * scale, y }),
      remove() {
        cancelAnimationFrame(frame);
        box.remove();
      },
    };
  }

  root.holdCat = holdCat;
})(self);
