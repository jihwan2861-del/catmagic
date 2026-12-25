// '우리 매장' 창: 지점을 골라 옮겨 다니고, 새 지점을 열고, 지금 매장을 넓힌다. 규칙은 branch.js에 있다.
(function (root) {
  const { Ui, CafeBranch: Branch, CafeRules: Cafe, CafeRoom: Room, StoreView, cover, burst } = root;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SOUNDS = {
    pick: [[420, 560, 0, 0.07]],
    wrong: [[210, 150, 0, 0.14]],
    move: [[330, 190, 0.1, 0.1]],
    grow: [[392, 400, 0, 0.12], [523, 530, 0.1, 0.12], [659, 670, 0.2, 0.12], [784, 1060, 0.3, 0.34]],
  };

  let saved;
  let save;
  let play;
  let onChange; // 코인이나 지점이 바뀌었다
  let picked = 1; // 창에서 고른 지점

  // ---- 로비의 단추 ----
  // 지금 있는 지점의 이름. 새 지점을 열 수 있게 되면 분홍 점이 붙는다.
  function draw() {
    const { name } = Branch.BRANCHES[saved.branch - 1];
    const ready = Branch.list(saved).some((b) => !b.open && !Branch.whyNotOpen(saved, b.id));
    $('open-branch').innerHTML = `${Ui.icon('home')}${name}${ready ? '<i class="ui-dot"></i>' : ''}`;
    $('open-branch').setAttribute('aria-label', `우리 매장, 지금은 ${name}${ready ? ', 새 지점을 열 수 있어요' : ''}`);
    if ($('branches').open) drawButton(); // 창을 보는 동안에도 손님이 코인을 낸다
  }

  // ---- 창 ----
  const look = (id, now) => ({ ...Object.fromEntries(Cafe.SLOTS.map((s) => [s.id, now[s.id] ?? -1])), open: Cafe.isOpen(saved), place: id - 1 });
  function paint() {
    for (const canvas of $('branch-list').querySelectorAll('canvas')) {
      const id = Number(canvas.dataset.id);
      const { store, now } = id === saved.branch ? { store: saved.store, now: saved.cafe.now } : saved.others[id] || Branch.fresh();
      Room.small(canvas, StoreView.stage(), store, look(id, now));
    }
  }

  function drawList() {
    const list = Branch.list(saved);
    $('branch-list').innerHTML = list.map(({ id, name, place, here, open }) => {
      const locked = !open && !Cafe.isOpen(saved);
      const note = here ? '지금 여기' : open || locked ? place : `${Ui.icon('coin')}${Branch.BRANCHES[id - 1].price}`;
      return `<button type="button" class="ui-card${locked ? ' is-locked' : ''}" data-branch="${id}" aria-pressed="${id === picked}"><canvas width="312" height="204" data-id="${id}" aria-hidden="true"></canvas><strong>${name}</strong><small>${note}</small></button>`;
    }).join('');
    drawPicked();
    paint();
    StoreView.load().then(() => { if ($('branches').open) paint(); }); // 그림이 덜 왔으면 온 다음에 한 번 더 그린다
  }

  // 고른 지점에서 할 수 있는 일 { why 할 수 없는 까닭, note 두 줄, label, price }. 할 일이 없으면 label이 없다.
  function deal() {
    const { id, name, here, open, price } = Branch.list(saved)[picked - 1];
    if (here) {
      const next = Branch.nextSize(saved);
      if (!next) return { note: ['가장 넓은 매장이에요.', '가구를 마음껏 놓아 보세요!'] };
      return { why: Branch.whyNotGrow(saved), note: [`${next.size}×${next.size}칸으로 넓혀요. 가구는 그대로예요.`, '테이블을 더 놓으면 손님도 더 와요.'], label: '넓히기', price: next.price };
    }
    if (open) return { note: ['코인과 산 디자인은 함께 써요.', '고양이는 어느 지점으로든 부를 수 있어요.'], label: `${name}으로 가기` };
    const gifts = Branch.gifts(saved);
    return { why: Branch.whyNotOpen(saved, id), note: ['다 꾸며진 카페를 하나 더 열어요.', gifts ? `새 디자인 ${gifts}가지도 함께 받아요!` : '고양이도 몇 마리 먼저 가 있을 거예요.'], label: '새로 열기', price };
  }

  function drawButton() {
    const { why, label, price } = deal();
    const button = $('branch-do');
    button.hidden = !label;
    button.innerHTML = `${label}${price ? ` ${Ui.icon('coin')}${price}` : ''}`;
    button.classList.toggle('is-off', !!why);
  }

  function drawPicked() {
    const { place, open, size, cats } = Branch.list(saved)[picked - 1];
    const sizes = Branch.SIZES.map(([n]) => n);
    $('branch-about').textContent = `${place} · ${size}×${size}칸${open ? ` · 고양이 ${cats}마리` : ''}`;
    $('branch-note').innerHTML = deal().note.join('<br>');
    $('branch-size').innerHTML = sizes.map((n) => `<li${n <= size ? ' class="on"' : ''}>${n}</li>`).join('');
    $('branch-size').setAttribute('aria-label', `매장 크기 ${sizes.length}단계 가운데 ${sizes.indexOf(size) + 1}단계`);
    drawButton();
    for (const card of $('branch-list').children) card.setAttribute('aria-pressed', Number(card.dataset.branch) === picked);
  }

  function open() {
    picked = saved.branch;
    drawList();
    Ui.open($('branches'));
  }

  // ---- 넓히기 ----
  // 새로 생긴 칸이 뒤에서 앞으로 반짝이며 나타난다
  function shine(from) {
    const stage = StoreView.stage();
    const { w, d } = saved.store;
    stage.look(w * 0.6, d * 0.6, 0);
    if (calm.matches) return;
    const start = performance.now();
    const draw = (c) => {
      const t = (performance.now() - start) / 1000 - 0.35;
      for (let x = 0; x < w; x++) {
        for (let y = x < from ? from : 0; y < d; y++) {
          const left = 1 - (t - ((x + y - from) / (w + d - from)) * 0.7) / 0.5;
          if (left > 0) stage.tiles(c, [x, y, x + 1, y + 1], `rgb(255 246 205 / ${Math.min(1, left)})`);
        }
      }
      if (t > 1.3) stage.under.delete(draw);
    };
    stage.under.add(draw);
  }

  function grow() {
    const from = saved.store.w;
    Branch.grow(saved);
    save();
    Ui.close($('branches'));
    StoreView.refresh();
    shine(from);
    play(SOUNDS.grow);
    Ui.toast(`매장이 ${saved.store.w}×${saved.store.d}칸으로 넓어졌어요!`);
    onChange();
  }

  // ---- 지점 옮기기 ----
  // fresh는 방금 연 지점인지
  async function travel(id, fresh) {
    Ui.close($('branches'));
    play(SOUNDS.move);
    await cover(() => {
      StoreView.move(() => Branch.go(saved, id));
      save();
      onChange();
    });
    const { name } = Branch.BRANCHES[id - 1];
    if (!fresh) return StoreView.say(`${name}에 어서 와!`, 'happy');
    play(SOUNDS.grow);
    burst($('store-front'));
    return StoreView.say(`${name} 문 열었어!`, 'proud');
  }

  function act() {
    const { why } = deal();
    if (why) {
      play(SOUNDS.wrong);
      return Ui.toast(why);
    }
    if (picked === saved.branch) return grow();
    const fresh = !Branch.isOpen(saved, picked);
    if (fresh) Branch.openBranch(saved, picked);
    return travel(picked, fresh);
  }

  function init(options) {
    ({ saved, save, play, onChange } = options);
    $('open-branch').addEventListener('click', open);
    $('branch-do').addEventListener('click', act);
    $('branch-list').addEventListener('click', (event) => {
      const card = event.target.closest('[data-branch]');
      if (!card || Number(card.dataset.branch) === picked) return;
      picked = Number(card.dataset.branch);
      play(SOUNDS.pick);
      drawPicked();
    });
  }

  root.BranchView = { init, draw, open };
})(self);
