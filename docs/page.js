{
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ---- the bosses: first he says something, then one sees what he does
  const bosses = [
    ['metronome', 'The Metronome', 'Stops the song, turns it back and makes you play the part again.', 'Nobody is waiting for you up there. I am.', 'Dictate - Treason, mapped by Realazy'],
    ['warden', 'The Warden', 'Closes the gate bit by bit, and the playfield gets as narrow as the gap.', 'I hear nothing. And neither do you.', 'Dictate - Treason, mapped by Realazy'],
    ['linger', 'The Linger', 'Repeats what you have just played, mirrored or upside down.', 'And if there is nobody up there? Nobody up there?', 'ABSOLUTE CASTAWAY - Mukyuu Meiyaku, mapped by AirinCat'],
    ['wind', 'The Wind', 'Raises the approach rate the whole song long, up to 10.3, and leans the map from side to side.', 'I know you. I have blown you out once before.', 'AKI AKANE - Hanabira, mapped by LunarBlossom'],
  ];
  const clip = $('clip'), meet = $('meet'), stage = $('stage');
  let wait, seen = false;

  const start = () => { meet.classList.add('gone'); clip.play().catch(() => clip.controls = true); };
  const begin = () => {
    clearTimeout(wait);
    if (!seen) return;
    clip.preload = 'auto';
    if (calm) { clip.controls = true; wait = setTimeout(() => meet.classList.add('gone'), 3200); return; }
    wait = setTimeout(() => clip.readyState > 2 ? start() : clip.addEventListener('canplay', start, { once: true }), 2600);
  };

  for (const [key, name, does, says, map] of bosses) {
    const b = document.createElement('button'), i = new Image();
    i.src = `pictures/face-${key}.png`; i.alt = ''; i.width = i.height = 52;
    b.append(i, name); b.setAttribute('role', 'tab');
    b.onclick = () => {
      for (const o of $('picker').children) { o.setAttribute('aria-selected', o === b); o.tabIndex = o === b ? 0 : -1; }
      clip.removeEventListener('canplay', start); clip.pause();
      clip.poster = `pictures/still-${key}.webp`; clip.src = `clips/${key}.mp4`; clip.setAttribute('aria-label', `A fight against ${name}`);
      $('portrait').src = `pictures/meet-${key}.webp`; $('portrait').alt = name;
      $('says').textContent = says; $('does').innerHTML = `<strong>${name}</strong>${does}`; $('map').textContent = map;
      meet.classList.remove('gone'); begin();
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
  // nothing is loaded or plays before somebody looks at it
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !seen) { seen = true; begin(); }
    else if (meet.classList.contains('gone') && !calm) e.isIntersecting ? clip.play().catch(() => {}) : clip.pause();
  }, { threshold: .35 }).observe(stage);

  // ---- her half of the song: three notes. The fourth ring closes, and nothing comes from her
  const sound = {}, lumi = $('lumi'), ring = $('ring'), say = $('say'), hint = $('hint');
  const later = (s, f) => setTimeout(f, s * 1000);
  const play = n => { const a = sound[n]; if (!a) return; a.currentTime = 0; a.play().catch(() => {}); };
  let step = 0;

  const speak = (who, text) => { say.className = 'say ' + who; say.textContent = text; };
  const pulse = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };

  lumi.onclick = () => {
    if (step > 3) return;
    if (!step) for (const n of ['one', 'two', 'three', 'answer']) { sound[n] ??= new Audio(`sounds/${n}.mp3`); sound[n].preload = 'auto'; }
    if (step < 3) {
      play(['one', 'two', 'three'][step]); pulse(lumi, 'sings'); step++;
      hint.textContent = ['', 'Again.', 'And again.', 'Once more.'][step];
      return;
    }

    // she does not know how it goes on
    step = 4; pulse(lumi, 'silent'); lumi.classList.add('done'); hint.classList.add('off');
    later(1.6, () => { play('answer'); pulse(ring, 'calls'); });
    later(5.6, () => speak('lumi', 'Do you hear that?'));
    later(8, () => speak('pip', 'Hear what?'));
    later(10.2, () => speak('lumi', 'Somebody up there is singing the rest.'));
    later(13.6, () => speak('pip', "I don't hear anything."));
    later(17, () => {
      say.textContent = ''; step = 0; lumi.classList.remove('done', 'silent', 'sings'); hint.textContent = 'Touch Lumi. With sound.'; hint.classList.remove('off');
      document.body.classList.add('heard'); // whoever goes back to the top now sees it too
    });
  };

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

  // ---- As long as nothing is released, the page says so. The first release on GitHub turns every "Tell me when it's out" into the download, by itself.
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
