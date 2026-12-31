{
  const $ = id => document.getElementById(id), all = q => document.querySelectorAll(q);

  // ---- the boards and planks, painted in the size they have just now
  const PX = 3, done = new WeakMap();
  const paint = el => {
    const w = Math.round(el.offsetWidth / PX), h = Math.round(el.offsetHeight / PX), card = (el.closest('[data-card]')?.dataset.card || 1) - 1;
    if (!w || !h || done.get(el) === w + 'x' + h) return;
    done.set(el, w + 'x' + h);
    for (const old of el.querySelectorAll(':scope>canvas')) old.remove();
    const board = el.classList.contains('board'), kind = board ? 'board' : el.classList.contains('first') ? 'first' : 'button', m = board ? Carpenter.MARGIN : 2;
    for (const k of board ? [kind] : [kind, kind + 'Lit']) {
      const c = Carpenter.paint(k, w, h, card);
      c.className = k.endsWith('Lit') ? 'lit' : 'wood'; c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `left:${-m * PX}px;top:${-m * PX}px;width:${c.width * PX}px;height:${c.height * PX}px`;
      el.prepend(c);
    }
  };
  const seen = new ResizeObserver(es => es.forEach(e => paint(e.target)));
  for (const el of all('.board,.plank')) seen.observe(el);

  // ---- the plank in the corner comes when the signpost is out of sight
  new IntersectionObserver(([e]) => document.body.classList.toggle('away', !e.isIntersecting)).observe(document.querySelector('.post'));

  // ---- where the file goes
  const paths = { win: ['%appdata%\\osu\\rulesets', 'Press Win + R, paste it and press Enter. Close osu! before you put the file in.'], lin: ['~/.local/share/osu/rulesets', 'Paste it into the address bar of your file manager. Close osu! before you put the file in.'] };
  const system = os => {
    $('path').replaceChildren(...paths[os][0].split(/(?=[\\/])/).flatMap(s => [document.createElement('wbr'), s])); $('how').textContent = paths[os][1];
    for (const b of all('[data-os]')) b.setAttribute('aria-pressed', b.dataset.os === os);
  };
  for (const b of all('[data-os]')) b.onclick = () => system(b.dataset.os);
  if (/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)) system('lin');
  const word = (el, s) => { const t = [...el.childNodes].find(n => n.nodeType === 3); if (t) t.data = s; else el.append(s); };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('path').textContent); word($('copy'), 'Copied'); }
    catch { getSelection().selectAllChildren($('path')); word($('copy'), 'Ctrl+C'); }
    setTimeout(() => word($('copy'), 'Copy'), 1600);
  };

  // ---- As long as nothing is released, the page says so. The first release on GitHub turns every "Tell me when it's out" into the download, by itself.
  fetch('https://api.github.com/repos/Parato/lumikiai/releases/latest').then(r => r.ok ? r.json() : null).then(r => {
    const file = r?.assets?.find(a => a.name === 'osu.Game.Rulesets.Lumikiai.dll');
    if (!file) return;
    document.body.classList.add('out');
    for (const a of all('[data-get]')) {
      a.href = file.browser_download_url;
      if (a.querySelector('b')) a.querySelector('b').textContent = a.dataset.get; else word(a, a.dataset.get);
      a.addEventListener('click', () => setTimeout(() => $('install').scrollIntoView(), 400)); // and next one sees what to do with the file
    }
    for (const e of all('[data-later]')) e.hidden = false;
    for (const e of all('[data-soon]')) e.hidden = true;
  }).catch(() => {});
}
