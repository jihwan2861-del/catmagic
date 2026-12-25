// 코인, 사료, 입양의 규칙. 화면 코드 없이 저장 내용만 바꾼다. 가구를 사고파는 규칙은 store.js에 있다.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatShop = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const REWARD = 20; // 스테이지를 처음 깰 때 받는 코인
  const CUSHION_PRICE = 600; // 두 번째 방석부터
  const HELP_FROM = 11; // 도우미가 열리는 스테이지
  const FOOD_PRICE = 20; // 사료 하나는 한 마리가 한 번 먹는다
  const TRICKS = [
    { love: 3, id: 'stretch', name: '쭉 늘어나기' },
    { love: 6, id: 'dance', name: '춤추기' },
  ];

  // color는 색 번호, wear는 꾸밈. 앞에서부터 차례로 입양한다.
  const CATS = [
    ['치즈', 0], ['까미', 1], ['구름', 2], ['얼룩', 3], ['모카', 4], ['복숭', 5], ['민트', 6], ['라벤', 7],
    ['식빵', 0, 'ribbon'], ['깜장콩', 1, 'bell'], ['먼지', 2, 'glasses'], ['김밥', 3, 'beret'], ['호두', 4, 'scarf'], ['딸기', 5, 'ribbon'], ['쑥떡', 6, 'bell'], ['포도', 7, 'glasses'],
    ['감자', 0, 'beret'], ['탄이', 1, 'scarf'], ['연탄', 2, 'crown'], ['만두', 3, 'crown'],
  ].map(([name, color, wear], id) => ({ id, name, color, wear: wear || '', from: id ? id * 5 : 1 }));

  const clearedCount = (saved) => Object.values(saved.log).filter((r) => r.cleared).length;

  // 깬 스테이지 수에 맞게 고양이를 들이고, 새로 온 고양이를 돌려준다. 새 고양이는 배부른 채로 매장에 나온다.
  function adopt(saved) {
    const cleared = saved.allCats ? Infinity : clearedCount(saved);
    const fresh = CATS.filter((c) => c.from <= cleared && !saved.cats[c.id]);
    for (const c of fresh) {
      saved.cats[c.id] = { love: 0, full: true };
      saved.room.push(c.id);
    }
    return fresh;
  }

  // 상점이 없던 때의 기록에도 그동안 깬 스테이지만큼 코인과 고양이를 준다
  function setUp(saved) {
    if (saved.cats) return;
    Object.assign(saved, { coins: clearedCount(saved) * REWARD, food: 2, owned: [], cats: {}, room: [] });
    adopt(saved);
  }

  function reward(saved) {
    saved.coins += REWARD;
    return adopt(saved);
  }

  function pay(saved, price) {
    if (saved.coins < price) return false;
    saved.coins -= price;
    return true;
  }

  function buyFood(saved) {
    if (!pay(saved, FOOD_PRICE)) return false;
    saved.food++;
    return true;
  }

  // 먹이면 친밀도가 오르고 배가 부르다. 새로 배운 동작이 있으면 함께 돌려준다.
  function feed(saved, id) {
    const cat = saved.cats[id];
    if (!cat || !saved.food) return null;
    saved.food--;
    cat.love++;
    cat.full = true;
    return { learned: TRICKS.find((t) => t.love === cat.love) || null };
  }

  const tricksOf = (saved, id) => TRICKS.filter((t) => saved.cats[id].love >= t.love);

  // 매장에 부르거나(here) 쉬게 한다. 다른 지점에 있던 고양이도 이리로 온다(branch.js)
  function callCat(saved, id, here) {
    for (const branch of [saved, ...Object.values(saved.others || {})]) branch.room = branch.room.filter((n) => n !== id);
    if (here) saved.room.push(id);
  }

  return { REWARD, CUSHION_PRICE, HELP_FROM, FOOD_PRICE, TRICKS, CATS, clearedCount, adopt, setUp, reward, pay, buyFood, feed, tricksOf, callCat };
});
