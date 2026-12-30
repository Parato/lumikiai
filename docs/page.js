{
  const $ = id => document.getElementById(id);

  // ---- the bosses
  const bosses = [
    ['metronome', 'The Metronome', 'Rushes ahead, rewinds, and plays a part of the song backwards.'],
    ['warden', 'The Warden', 'Closes the playfield around you, bit by bit.'],
    ['who1', '???', 'Somewhere in the Crystal Cave.'],
    ['linger', 'The Linger', 'Makes you play passages again, mirrored and upside down.'],
    ['who2', '???', 'Somewhere in the Ash Garden.'],
    ['who3', '???', 'Deeper in the Ash Garden.'],
    ['wind', 'The Wind', 'Raises the approach rate from 8.5 to 10.3 while you play.'],
    ['who4', '???', 'You will find out at the top.'],
  ];

  for (const [key, name, does] of bosses) {
    const b = document.createElement('button'), i = new Image();
    i.src = `pictures/face-${key}.png`; i.alt = '';
    b.append(i, name); b.id = 'pick-' + key; b.setAttribute('role', 'tab');
    b.onclick = () => {
      for (const o of $('picker').children) { o.setAttribute('aria-selected', o === b); o.tabIndex = o === b ? 0 : -1; }
      $('stage').src = `pictures/boss-${key}.webp`; $('stage').alt = name;
      $('who').textContent = name; $('does').textContent = does;
    };
    $('picker').append(b);
  }
  $('picker').onkeydown = e => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const all = [...$('picker').children], to = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
    to.focus(); to.click();
  };
  $('picker').firstChild.click();

  // ---- asleep and awake
  $('light').oninput = e => e.target.parentNode.style.setProperty('--at', e.target.value + '%');

  // ---- the worlds
  const strip = $('strip'), go = d => strip.scrollBy({ left: d * (strip.firstElementChild.offsetWidth + 14), behavior: 'smooth' });
  $('back').onclick = () => go(-1);
  $('on').onclick = () => go(1);

  // ---- where the file goes
  const paths = { win: '%appdata%\\osu\\rulesets', lin: '~/.local/share/osu/rulesets' };
  const system = os => {
    $('path').textContent = paths[os];
    for (const b of document.querySelectorAll('[data-os]')) b.setAttribute('aria-pressed', b.dataset.os === os);
  };
  for (const b of document.querySelectorAll('[data-os]')) b.onclick = () => system(b.dataset.os);
  if (/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)) system('lin');
  $('copy').onclick = async e => {
    try { await navigator.clipboard.writeText($('path').textContent); e.target.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren($('path')); }
    setTimeout(() => e.target.textContent = 'Copy', 1600);
  };

  // ---- As long as nothing is released, the page says so. The first release on GitHub turns every "Coming soon" into the download, by itself.
  fetch('https://api.github.com/repos/Parato/lumikiai/releases/latest').then(r => r.ok ? r.json() : null).then(r => {
    const file = r?.assets?.find(a => a.name === 'osu.Game.Rulesets.Lumikiai.dll');
    if (!file) return;
    for (const a of document.querySelectorAll('[data-get]')) {
      a.href = file.browser_download_url; a.textContent = a.dataset.get;
      a.onclick = () => setTimeout(() => $('install').scrollIntoView(), 400); // and next one sees what to do with the file
    }
    for (const e of document.querySelectorAll('[data-later]')) e.hidden = false;
    for (const e of document.querySelectorAll('[data-soon]')) e.hidden = true;
    for (const e of document.querySelectorAll('[data-version]')) e.textContent = 'Updated ' + new Date(r.published_at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
    for (const e of document.querySelectorAll('[data-size]')) e.textContent = ' · ' + Math.round(file.size / 1e6) + ' MB';
  }).catch(() => {});
}
