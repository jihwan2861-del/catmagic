// 점장 설기와의 이야기 장면. 언제 어떤 이야기를 들려줄지는 flow.js가 정한다.
(function (root) {
  const { W, H, owner } = root.CafeOwner;
  const $ = (id) => document.getElementById(id);

  let voice;
  let scene = null;
  let at = 0;
  let done;

  // 이야기를 들려준다. 다 봤거나 넘기면 끝난다
  function tell(next) {
    scene = next;
    at = 0;
    $('story-title').textContent = scene.title;
    $('story').showModal();
    drawLine();
    return new Promise((resolve) => { done = resolve; });
  }

  function drawLine() {
    const line = scene.lines[at];
    const cheese = line.who === '치즈';
    $('story-art').innerHTML = owner(line.face);
    $('story-who').textContent = line.who || '점장 설기';
    $('story-who').classList.toggle('cheese', cheese);
    $('story-text').textContent = line.text;
    $('story-next').textContent = at === scene.lines.length - 1 ? '좋아!' : '다음';
    if (cheese) voice.meow(0, { short: true });
    else voice.play([[620, 700, 0, 0.05], [700, 640, 0.06, 0.06]]);
  }

  function end() {
    if (!scene) return;
    scene = null;
    $('story').close();
    done();
  }

  function next() {
    if (!scene) return;
    if (++at < scene.lines.length) return drawLine();
    end();
  }

  function init(options) {
    ({ voice } = options);
    $('story-art').setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('story').addEventListener('click', (event) => (event.target.closest('#story-skip') ? end() : next()));
    $('story').addEventListener('cancel', (event) => {
      event.preventDefault();
      end();
    });
  }

  root.CafeView = { init, tell };
})(self);
