// 매장에 놓을 수 있는 가구 목록. 쓰는 법은 매장-약속.md에 있다.
// 가구 안의 자리 [X, Y]는 블렌더 모델과 같다: 가운데가 [0, 0]이고 X는 가구의 오른쪽, 앞은 -Y다. 단위는 칸이다.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CafeThings = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // size: 차지하는 [가로, 세로] 칸 · flat: 바닥에 깔려서 밟고 지나간다 · wall: 벽에 붙여 놓는다 · turns: 돌릴 수 있는 방향의 수(보통 2)
  // parts: 앞뒤 순서를 따로 매길 조각들. 없으면 통째로 한 조각이다. pic은 그림 이름, at은 자리, size는 칸, tall은 높이
  // seats: 손님이 앉는 자리. z는 앉는 면의 높이, look은 가구 앞쪽에서 얼마나 돌아앉는지(도), part는 앉는 조각, dish는 음식을 놓는 곳 [X, Y, Z]
  // cats: 고양이가 쓰는 자리. act는 nap(낮잠), sit(앉기), play(놀기), scratch(긁기), eat(먹기). out이면 가구 옆 바닥이라 그 칸이 비어 있어야 쓴다.
  // staff: 점장이 서는 곳 · order: 손님이 주문하는 곳
  const LIST = [
    {
      id: 'counter', name: '계산대', size: [4, 2], styles: ['나무', '딸기 크림', '초코'], // 뒷줄은 점장이 서는 자리다
      parts: [{ pic: 'counter', at: [0, -0.5], size: [4, 1], tall: 1.5 }],
      staff: { at: [0, 0.5], look: 0 }, order: { at: [-0.5, -1.5], look: 180 },
    },
    {
      id: 'table2', name: '2인 테이블', size: [3, 1], styles: ['나무', '딸기 우유', '밤하늘'],
      parts: [{ pic: 'stool', at: [-1, 0], tall: 0.55 }, { pic: 'table', at: [0, 0], tall: 0.77 }, { pic: 'stool', at: [1, 0], tall: 0.55 }],
      seats: [
        { part: 0, at: [-1, 0], z: 0.55, look: 90, dish: [-0.22, 0, 0.77] },
        { part: 2, at: [1, 0], z: 0.55, look: 270, dish: [0.22, 0, 0.77] },
      ],
    },
    {
      id: 'sofa', name: '소파', size: [3, 1], tall: 0.95,
      seats: [{ at: [-0.7, -0.05], z: 0.5, look: 0 }, { at: [0.7, -0.05], z: 0.5, look: 0 }],
      cats: [{ at: [0, -0.05], z: 0.5, act: 'nap', look: 0 }],
    },
    { id: 'plant', name: '화분', size: [1, 1], tall: 1.1 },
    { id: 'cushion', name: '고양이 방석', size: [1, 1], tall: 0.12, flat: true, cats: [{ at: [0, 0], z: 0.1, act: 'nap', look: 0 }] },
    { id: 'bowl', name: '밥그릇', size: [1, 1], tall: 0.25, cats: [{ at: [0, -1], act: 'eat', look: 180, out: true }] },
    // 아래 여덟 가지는 shop.js의 이름과 같다
    { id: 'yarn', name: '털실 공', size: [1, 1], tall: 0.55, cats: [{ at: [0, -1], act: 'play', look: 180, out: true }] },
    { id: 'mouse', name: '쥐 인형', size: [1, 1], tall: 0.4, cats: [{ at: [0, -1], act: 'play', look: 180, out: true }] },
    { id: 'rug', name: '발바닥 러그', size: [2, 2], tall: 0.05, flat: true, cats: [{ at: [-0.5, 0.5], z: 0.05, act: 'nap', look: 0 }, { at: [0.5, -0.5], z: 0.05, act: 'sit', look: 0 }] },
    { id: 'scratcher', name: '스크래처', size: [1, 1], tall: 1.35, cats: [{ at: [0, -1], act: 'scratch', look: 180, out: true }] },
    { id: 'house', name: '숨숨집', size: [2, 2], tall: 1.5, cats: [{ at: [0, -0.1], z: 0.05, act: 'nap', look: 0 }] },
    { id: 'hammock', name: '창가 해먹', size: [2, 1], tall: 2.3, wall: true, cats: [{ at: [0, 0], z: 1.06, act: 'nap', look: 0 }] },
    { id: 'tent', name: '별 텐트', size: [2, 2], tall: 2.0, cats: [{ at: [0, 0], z: 0.13, act: 'nap', look: 0 }] },
    { id: 'tower', name: '캣타워', size: [2, 1], tall: 2.3, cats: [{ at: [0.1, 0.1], z: 2.25, act: 'sit', look: 0 }, { at: [-0.24, 0], z: 0.92, act: 'nap', look: 0 }] },
  ];

  const byId = new Map(LIST.map((t) => [t.id, t]));
  return { LIST, find: (id) => byId.get(id) };
});
