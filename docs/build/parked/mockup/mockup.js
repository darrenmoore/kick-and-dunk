// In a block, because the browser already has a `top` and a `screen` of its own.
{
// Draws the mock-up screens. The players and the first two arenas are pictures of the real ones.
const svg = (box, inside, cls = '') => `<svg class="${cls}" viewBox="${box}" ${cls ? 'preserveAspectRatio="xMidYMin slice"' : ''} aria-hidden="true">${inside}</svg>`;
const star = (r, cx = 0, cy = 0) => `M${Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 - Math.PI / 2; const d = i % 2 ? r * 0.48 : r;
  return `${(cx + Math.cos(a) * d).toFixed(1)} ${(cy + Math.sin(a) * d).toFixed(1)}`;
}).join('L')}Z`;
const spikes = (out, inside, n) => `M${Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n; const d = i % 2 ? inside : out * (i % 4 ? 0.88 : 1);
  return `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`;
}).join('L')}Z`;
const stroke = (d) => svg('0 0 24 24', `<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);
const icon = {
  coin: svg('-50 -50 100 100', `<circle r="48" fill="#8a4b00"/><circle r="44" fill="#ffb81f"/><circle r="44" fill="none" stroke="#fff3b0" stroke-width="5"/><circle r="32" fill="#ffd84a" stroke="#e08a00" stroke-width="4"/><path d="${star(24)}" fill="#fff8d0" stroke="#e08a00" stroke-width="4" stroke-linejoin="round"/>`),
  lock: (open) => svg('0 0 80 96', `<path d="M20 44V28a20 20 0 0 1 40 0v${open ? 4 : 16}" ${open ? 'transform="rotate(24 60 40)"' : ''} fill="none" stroke="#14162a" stroke-width="20" stroke-linecap="round"/><path d="M20 44V28a20 20 0 0 1 40 0v${open ? 4 : 16}" ${open ? 'transform="rotate(24 60 40)"' : ''} fill="none" stroke="#e9ecff" stroke-width="10" stroke-linecap="round"/><rect x="6" y="42" width="68" height="50" rx="12" fill="#ffc52a" stroke="#14162a" stroke-width="6"/><path d="M14 52h52" stroke="#fff0a8" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="65" r="7" fill="#14162a"/><path d="M40 66v13" stroke="#14162a" stroke-width="7" stroke-linecap="round"/>`),
  play: svg('0 0 24 24', '<path d="M6 3.500 20 12 6 20.500Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  again: stroke('<path d="M20 11a8 8 0 0 0-14.500-4L3 9.500M3 4v5.500h5.500M4 13a8 8 0 0 0 14.500 4l2.500-2.500M21 20v-5.500h-5.500"/>'),
  home: stroke('<path d="M3 11.500 12 4l9 7.500M6 10v10h12V10M10 20v-5h4v5"/>'),
  /** Comic-book "pow" with a fat gold tick: this one is picked. */
  picked: svg('-60 -60 120 120', `<path d="${spikes(56, 41, 12)}" fill="#fff" stroke="#14162a" stroke-width="6" stroke-linejoin="round"/><path d="${spikes(47, 35, 12)}" fill="#ff3fb4"/><path d="${spikes(34, 27, 12)}" fill="#a01be0"/><path d="M-22 1-7 17 24-19" fill="none" stroke="#14162a" stroke-width="25" stroke-linejoin="miter"/><path d="M-22 1-7 17 24-19" fill="none" stroke="#ffd92f" stroke-width="14"/><path d="M-19 0-7 12 21-19" fill="none" stroke="#fff8c0" stroke-width="4"/>`),
  /** The buttons of a PlayStation controller. */
  cross: svg('0 0 40 40', '<circle cx="20" cy="20" r="18" fill="#14162a" stroke="#fff" stroke-width="2.5"/><path d="m13 13 14 14M27 13 13 27" stroke="#8fb4ff" stroke-width="4" stroke-linecap="round"/>'),
  circle: svg('0 0 40 40', '<circle cx="20" cy="20" r="18" fill="#14162a" stroke="#fff" stroke-width="2.5"/><circle cx="20" cy="20" r="8.500" fill="none" stroke="#ff7a8a" stroke-width="4"/>'),
  plus: stroke('<path d="M12 5v14M5 12h14"/>'),
  eye: stroke('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
  shirt: stroke('<path d="M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3a4 4 0 0 1-8 0Z"/>'),
};

/** A painted idea of an arena that does not exist yet. */
function scene({ sky, back = '', ground, stripe, line = '#fff', left = '#2fa8ff', right = '#ff3f9e', around, extra = '' }) {
  const id = `s${Math.round(Math.abs([...JSON.stringify([sky, ground])].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)))}`;
  const goal = (x, s, c) => `<g transform="translate(${x} 0) scale(${s} 1)"><path d="M0 128 12 84h16l-6 44Z" fill="#fff" opacity=".35"/><path d="M0 128 12 84h16" fill="none" stroke="#f6eaff" stroke-width="4" stroke-linejoin="round"/><path d="M8 40h26v24H8Z" fill="#14162a" stroke="${c}" stroke-width="3"/><ellipse cx="31" cy="68" rx="11" ry="3.500" fill="none" stroke="#ff6a2a" stroke-width="3"/></g>`;
  const stripes = Array.from({ length: 5 }, (_, i) => `<path d="M${60 + i * 42} 76h21l${(i - 2) * 9 + 6} 84h-27Z" fill="${stripe}"/>`).join('');
  return svg('0 0 320 180', `<defs><linearGradient id="${id}" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${i / (sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient><clipPath id="${id}p"><path d="M54 76H266L306 160H14Z"/></clipPath></defs>
    <path d="M0 0h320v80H0Z" fill="url(#${id})"/>${back}<path d="M0 74h320v106H0Z" fill="${around}"/><path d="M54 76H266L306 160H14Z" fill="${ground}"/><g clip-path="url(#${id}p)">${stripes}</g>
    <path d="M54 76H266L306 160H14Z" fill="none" stroke="${line}" stroke-width="2.500"/><path d="M160 76v84" stroke="${line}" stroke-width="2"/><ellipse cx="160" cy="113" rx="32" ry="16" fill="none" stroke="${line}" stroke-width="2"/>
    <path d="M54 76 14 160" stroke="${left}" stroke-width="4"/><path d="M266 76l40 84" stroke="${right}" stroke-width="4"/>${extra}${goal(8, 1, left)}${goal(312, -1, right)}`, 'scene');
}
const each = (list, draw) => list.map(draw).join('');
const palm = ([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q4-22 0-44" stroke="#8a5a34" stroke-width="5" fill="none"/>${each([-70, -30, 10, 50, 90, 200, 160], (a) => `<path d="M0-44q14-12 28 2q-14-4-28-2" fill="#1f9d57" transform="rotate(${a} 0 -44)"/>`)}</g>`;
const scenes = {
  beach: scene({
    sky: ['#3fb4ff', '#a8e8ff'], ground: '#f6d58a', stripe: '#efc873', around: '#f9e2a8',
    back: `<circle cx="248" cy="20" r="13" fill="#fff3a0"/><path d="M0 48h320v28H0Z" fill="#1f9fe0"/><path d="M0 60q20-6 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#fff" stroke-width="2.500"/>${each([[118, '#ff5a7a'], [138, '#ffd23f'], [158, '#45c8ff'], [178, '#7ee06a']], ([x, c]) => `<path d="M${x} 74V54l9-9 9 9v20Z" fill="${c}"/><path d="M${x + 5} 74V60h8v14Z" fill="#fff"/>`)}${each([[70, 76, 1], [228, 76, 1.05], [92, 74, 0.7]], palm)}`,
    extra: '<path d="M30 172l9-14 5 6 6-9 12 17Z" fill="#e0b25a"/><path d="M270 176l12-22 14 22Z" fill="#ff5a7a"/><path d="M282 154v24" stroke="#fff" stroke-width="2"/>',
  }),
  ice: scene({
    sky: ['#12204f', '#2f5fa8', '#8fe8d8'], ground: '#d6f3ff', stripe: '#bfe8fb', line: '#ff5a6e', around: '#eef9ff',
    back: `<path d="M0 22q80-26 160 0t160-6v14q-80 26-160 6T0 40Z" fill="#5fffc0" opacity=".4"/><path d="M0 76 50 40l40 30 44-40 50 46 46-34 90 36Z" fill="#7fa8d8"/><path d="m134 30 14 13-9 3-6-4-9 1Z" fill="#fff"/>${each([92, 222], (x) => `<path d="M${x} 76a20 20 0 0 1 40 0Z" fill="#f4fbff" stroke="#9cc8e8" stroke-width="2"/><path d="M${x + 13} 76a7 9 0 0 1 14 0Z" fill="#33508a"/>`)}`,
    extra: `${each([26, 62, 98, 134, 170, 206, 242, 278], (x) => `<g transform="translate(${x + 9} 180)"><ellipse cy="-9" rx="9" ry="13" fill="#1b2140"/><ellipse cy="-7" rx="5.500" ry="9" fill="#fff"/><path d="M-3-16h6l-3 4Z" fill="#ffa51f"/></g>`)}${each([[40, 20], [80, 50], [130, 14], [190, 44], [240, 24], [290, 54], [110, 90], [210, 100], [60, 120], [260, 130]], ([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/>`)}`,
  }),
  candy: scene({
    sky: ['#ff9ad5', '#ffd9f0'], ground: '#ffc4e4', stripe: '#ffb0d9', around: '#c9f5e4', line: '#fff', left: '#5f8bff', right: '#ff5a7a',
    back: `<path d="M0 78q30-44 60-10 30-54 74-6 34-50 80 0 40-46 106 16Z" fill="#fff6e0"/><path d="M96 48q20-22 44 14-12 8-20-2-12 8-24-12" fill="#a8623c"/>${each([[66, '#ff4f8b'], [106, '#7a5cff'], [214, '#2fc89a'], [256, '#ff9a1f']], ([x, c]) => `<path d="M${x} 78V46" stroke="#fff" stroke-width="4"/><circle cx="${x}" cy="38" r="13" fill="${c}"/><path d="M${x} 38m-7 0a7 7 0 1 1 7 7 4 4 0 1 1 0-8" fill="none" stroke="#fff" stroke-width="3"/>`)}`,
    extra: each([[104, 98, '#ff4f6e'], [206, 98, '#36c98f'], [92, 138, '#36c98f'], [218, 138, '#ff4f6e']], ([x, y, c]) => `<ellipse cx="${x}" cy="${y + 7}" rx="15" ry="5" fill="#b0508a" opacity=".5"/><path d="M${x - 14} ${y + 6}q0-20 14-20t14 20q-14 5-28 0" fill="${c}"/><ellipse cx="${x - 5}" cy="${y - 6}" rx="3" ry="4" fill="#fff" opacity=".8"/>`),
  }),
  volcano: scene({
    sky: ['#3a1230', '#a8323a', '#ff8a3a'], ground: '#4a3a4a', stripe: '#54424f', around: '#2c2030', line: '#ffd9a0', left: '#45dcff', right: '#ff5a2f',
    back: '<path d="M80 78 140 20h36l64 58Z" fill="#2a1626"/><path d="M140 20q18 10 36 0l-6 14-7-6-5 22-7-20-6 8Z" fill="#ff7a1f"/><path d="M150 18q-12-16 6-18 14 0 10 18" fill="#ffd23f"/><path d="M22 78V50q0-16 18-18h20v12H46v8h10v26H46l-6-14h-6l-4 14Z" fill="#3aa86a"/><circle cx="50" cy="37" r="2" fill="#14162a"/><path d="M262 78q4-18 24-18 2-22 14-24 10 0 12 8l-9 2q-3 14-3 32Z" fill="#7a5cd0"/>',
    extra: `${each([[110, 100, 0], [196, 132, 180]], ([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-17-9h34l4 18h-42Z" fill="#33305a" stroke="#ffd23f" stroke-width="2"/><path d="M-8-5l8 5-8 5M2-5l8 5-8 5" fill="none" stroke="#45dcff" stroke-width="3"/></g>`)}<path d="M20 176q30-8 50 0t60-2 70 3 60-4 44 3" fill="none" stroke="#ff7a1f" stroke-width="5"/>`,
  }),
  moon: scene({
    sky: ['#05061c', '#1a1450'], ground: '#8f93b8', stripe: '#858ab0', around: '#6a6e96', left: '#45dcff', right: '#ff5fe0',
    back: `${each([[20, 14], [60, 40], [100, 10], [140, 30], [180, 12], [292, 16], [300, 50], [120, 54], [40, 60], [200, 48]], ([x, y]) => `<circle cx="${x}" cy="${y}" r="1.600" fill="#fff"/>`)}<circle cx="238" cy="30" r="22" fill="#2f8bff"/><path d="M224 20q10-8 18 0-2 10-10 8-8 4-8-8M240 36q12-4 16 2-6 12-14 10Z" fill="#4fd87a"/><path d="M80 76a28 28 0 0 1 56 0Z" fill="#c8d4ff" opacity=".85"/><path d="M108 48v28M84 62h48" stroke="#8a94d8" stroke-width="2"/><path d="M166 76V50q0-14 8-22 8 8 8 22v26Z" fill="#fff"/><path d="M166 62l-7 14h7M182 62l7 14h-7" fill="#ff4f6e"/><circle cx="174" cy="50" r="4" fill="#45dcff"/>`,
    extra: each([[90, 100, 9], [230, 128, 13], [120, 146, 7]], ([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r / 2.4}" fill="#6a6e96"/>`),
  }),
};

const photo = (name) => `<img src="img/${name}" alt="">`;
const whole = (name) => `<img class="whole" src="img/${name}.webp" alt="">`;
const price = (n) => `<span class="price">${icon.coin}${n}</span>`;
/** state: open, chosen, ready (enough coins) or locked (not enough yet). */
const card = (pic, name, state, { cost, focus, isNew } = {}) => `<div class="card ${state} ${focus ? 'focus' : ''}">
  ${state === 'chosen' ? `<div class="picked">${icon.picked}</div>` : ''}${state === 'ready' || state === 'locked' ? `<div class="padlock">${icon.lock()}</div>` : ''}${isNew ? '<div class="new">New!</div>' : ''}
  <div class="pic">${pic}</div><div class="name">${name}</div>
  <div class="foot">${{ open: 'Yours', chosen: 'Picked!', ready: `Open it! ${price(cost)}`, locked: price(cost) }[state]}</div></div>`;
const button = (text, { main, pic = '', cls = '', focus } = {}) => `<div class="btn ${main ? 'main' : ''} ${focus ? 'focus' : ''} ${cls}">${pic}${text}${focus ? `<b class="press">${icon.cross}</b>` : ''}</div>`;
/** One under the other, the likeliest on top. */
const stack = (...buttons) => `<div class="stack">${buttons.join('')}</div>`;
const back = `<div class="back">${svg('0 0 214 92', '<path d="M8 46 60 6v14h134q12 0 10 12l-5 30q-2 11-13 11H60v13Z" fill="#14162a" stroke="#14162a" stroke-width="10" stroke-linejoin="round"/><path d="M8 46 60 6v14h134q12 0 10 12l-5 30q-2 11-13 11H60v13Z" fill="#ff3fb4" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M22 45 56 19v10h138" fill="none" stroke="#ffb3e2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')}<span>Back</span><b>${icon.circle}</b></div>`;
const shout = (text, size, cls = '') => `<div class="shout ${cls}" data-t="${text}" style="font-size:${size}px"><span>${text}</span></div>`;
const face = (who, size = 74) => `<span class="face" style="width:${size}px;height:${size}px"><img src="img/face-${who}.webp" alt=""></span>`;
const purse = (n, who = 'flash') => `<div class="purse">${face(who)}${icon.coin}${n}</div>`;
const top = (title, coins = 160) => `<div class="top">${back}<h1>${shout(title, 62)}</h1>${purse(coins)}</div>`;
const screen = (id, inside) => `<section class="screen" id="${id}">${inside}</section>`;

const pickArena = (focus) => `${top('Pick an arena')}<div class="arenas">
  ${card(photo('sunset-city.jpg'), 'Sunset City', 'chosen')}${card(photo('street-court.jpg'), 'Street Court', 'open')}
  ${card(scenes.beach, 'Sunny Beach', 'ready', { cost: 100, focus })}${card(scenes.ice, 'Penguin Rink', 'locked', { cost: 200 })}
  ${card(scenes.candy, 'Candy Court', 'locked', { cost: 200 })}${card(scenes.volcano, 'Dino Volcano', 'locked', { cost: 400 })}
  ${card(scenes.moon, 'Moon Base', 'locked', { cost: 400 })}</div><div class="go">${button('Play in Sunset City', { main: true, pic: icon.play })}</div>`;
const dialog = (title, pic, cls, inside) => `<div class="shade"></div><div class="dialog panel"><div class="corner">${back}</div><div class="plate">${title}</div><div class="frame"><div class="pic">${pic}</div><div class="padlock ${cls}">${icon.lock()}</div></div>${inside}</div>`;

const confetti = each(Array.from({ length: 90 }, (_, i) => i), (i) => {
  const x = (i * 97) % 1672; const y = (i * 211) % 880; const c = ['#ffd23f', '#45dcff', '#ff3fb4', '#7ee06a', '#a04be8'][i % 5];
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${12 + (i % 3) * 5}px;height:11px;background:${c};rotate:${i * 47}deg"></div>`;
});
/** Things to wear that nobody has built yet, drawn over the real head. */
const wear = {
  bunny: svg('0 0 260 220', '<g stroke="#1a1230" stroke-width="5"><path d="M112 50Q88-22 116-8q22 14 18 56Z" fill="#fff"/><path d="M156 48Q168-24 188-4q12 20-10 56Z" fill="#fff"/></g><path d="M116 38Q104 2 116 6q10 12 8 32ZM162 38q8-38 18-28 4 14-8 32Z" fill="#ff9ac8"/>', 'thing'),
  crown: svg('0 0 260 220', '<path d="M92 62 84 10l28 24 26-36 26 34 28-20-8 50q-46-16-92 0Z" fill="#ffcf2a" stroke="#1a1230" stroke-width="5" stroke-linejoin="round"/><circle cx="138" cy="38" r="7" fill="#ff3f6e"/><circle cx="110" cy="44" r="5" fill="#45dcff"/><circle cx="166" cy="43" r="5" fill="#45dcff"/>', 'thing'),
  flowers: svg('0 0 260 220', each([[84, 74, '#ff6fb0'], [106, 58, '#ffd23f'], [132, 50, '#ff5a5a'], [160, 52, '#8f7bff'], [186, 62, '#ff6fb0']], ([x, y, c]) => `<g transform="translate(${x} ${y})" stroke="#1a1230" stroke-width="3">${each([0, 72, 144, 216, 288], (a) => `<circle cx="0" cy="-9" r="8" fill="${c}" transform="rotate(${a})"/>`)}<circle r="6" fill="#fff6c0"/></g>`), 'thing'),
};
const head = (name, over = '') => `${photo(`head-${name}.webp`)}${over}`;
const move = (name) => whole(`move-${name}`);

/** Whose game it is. `seat` is P1 or P2, for whoever has it or is choosing it. */
const profile = (who, name, coins, color, { seat, taken, focus } = {}) => `<div class="profile ${focus ? 'focus' : ''} ${taken ? 'taken' : ''}" style="--c:${color}">
  ${seat ? `<div class="seat ${seat}">${seat}</div>` : ''}<div class="photo"><img src="img/face-${who}.webp" alt=""></div><div class="name">${name}</div>${price(coins)}</div>`;
const newPlayer = '<div class="profile add"><div class="photo">' + icon.plus + '</div><div class="name">New player</div></div>';

document.body.innerHTML = [
  screen('pieces', `
    <div class="panel"><h3>Buttons: one under the other, the next thing to press on top in yellow</h3><div class="row" style="align-items:start;gap:34px">${stack(button('Rematch', { main: true, pic: icon.again, focus: true }), button('Main menu', { pic: icon.home }))}</div><small>The blue ring is where the controller or keys are</small></div>
    <div class="panel"><h3>Back: always top left, always this arrow</h3><div>${back}</div><h3 style="margin-top:12px">Coins: always this coin, beside whose they are</h3><div class="row" style="gap:44px;padding-left:16px">${purse(160)}${price(100)}</div></div>
    <div class="panel"><h3>Little pictures</h3><div class="row icons" style="flex-wrap:wrap">${icon.picked}${icon.coin}${icon.lock()}${icon.lock(true)}${icon.cross}${icon.circle}${icon.play}${icon.again}${icon.home}${icon.shirt}${icon.plus}</div><small>Picked, coin, locked, open, the controller's buttons, play, again, home, my player, new</small></div>
    <div class="panel wide"><h3>Cards: the same four, for arenas, things to wear and moves</h3><div class="four">
      <div>${card(photo('sunset-city.jpg'), 'Sunset City', 'chosen')}<p><b>Picked.</b> Yellow edge and a gold tick that goes pow</p></div>
      <div>${card(photo('street-court.jpg'), 'Street Court', 'open')}<p><b>Yours.</b> Bright, nothing in the way</p></div>
      <div>${card(scenes.beach, 'Sunny Beach', 'ready', { cost: 100 })}<p><b>Enough coins.</b> Bright, the lock wobbles, yellow "Open it!"</p></div>
      <div>${card(scenes.moon, 'Moon Base', 'locked', { cost: 400 })}<p><b>Not enough yet.</b> Darker, a lock and the price</p></div></div></div>`),
  screen('title', `<img class="hero" src="img/flash-idle.webp" style="left:60px;height:600px" alt=""><img class="hero" src="img/ziggy-win.webp" style="right:60px;height:620px" alt="">
    <div class="now"><small>Playing</small>${face('flash', 66)}Flash<i>+</i>${face('ziggy', 66)}Ziggy<span class="btn">Change</span></div>
    <div style="position:relative;display:grid;justify-items:center;padding-top:96px"><div style="rotate:-4deg;display:grid;justify-items:center">${shout('Kick &amp;', 170, 'ice')}<div style="margin-top:-14px">${shout('Dunk', 190)}</div></div>
    <div style="margin-top:46px">${stack(button('2 players', { main: true, pic: icon.play, focus: true }), button('1 player'), button('Settings'))}</div></div>`),
  screen('who-is-playing', `<div class="top">${back}<h1>${shout('Who is playing?', 74)}</h1><div style="width:214px"></div></div><div class="profiles">
    ${profile('flash', 'Flash', 160, '#2f7bff', { focus: true })}${profile('ziggy', 'Ziggy', 45, '#22b573')}${profile('ruby', 'Ruby', 310, '#ff4f6e')}${newPlayer}</div>`),
  screen('two-players', `<div class="top">${back}<h1>${shout('Player 2, who are you?', 66)}</h1><div style="width:214px"></div></div><div class="profiles five">
    ${profile('flash', 'Flash', 160, '#2f7bff', { seat: 'P1', taken: true })}${profile('ziggy', 'Ziggy', 45, '#22b573', { seat: 'P2', focus: true })}${profile('ruby', 'Ruby', 310, '#ff4f6e')}${profile('sky', 'Sky', 0, '#a04be8')}${profile('comet', 'Comet', 95, '#ff9a1f')}</div>`),
  screen('new-player', `<div class="top">${back}<h1>${shout('New player', 62)}</h1><div style="width:214px"></div></div><div class="making"><div class="you"><div class="photo"><img src="img/face-sky.webp" alt=""></div><div class="type">Sky<i></i></div><small>Type your name</small></div>
    <div class="panel" style="padding:30px 34px;display:grid;gap:32px;justify-items:center"><h3 style="font-size:30px">Pick a look. You can change it later!</h3><div class="faces">${each(['flash', 'sky', 'ziggy', 'comet', 'wall', 'ruby', 'skip', 'tank', 'blaze', 'hoot'], (who) => `<div class="look ${who === 'sky' ? 'on' : ''}"><img src="img/face-${who}.webp" alt="">${who === 'sky' ? `<div class="picked">${icon.picked}</div>` : ''}</div>`)}</div>${button('That is me!', { main: true, focus: true })}</div></div>`),
  screen('pick-an-arena', pickArena(true)),
  screen('enough-coins', `${pickArena()}${dialog('Sunny Beach', scenes.beach, 'ready', `<p>The ball stops in the sand. Throw it!</p>${button(`Open it! ${price(100)}`, { main: true, focus: true })}`)}`),
  screen('not-enough-yet', `${pickArena()}${dialog('Moon Base', scenes.moon, '', `<p>Everybody jumps super high!</p><div class="more">${icon.coin}<b>240 more coins</b><span>About 3 matches!</span></div>${button('Play a match', { main: true, pic: icon.play, focus: true })}`)}`),
  screen('opened', `${confetti}<div style="position:absolute;left:48px;top:34px">${back}</div><div style="position:relative;display:grid;justify-items:center;gap:30px;padding-top:12px">${shout('New arena!', 124)}
    <div style="position:relative;width:900px;height:460px;border:8px solid #fff;border-radius:34px;overflow:hidden;box-shadow:0 0 90px #ffd23f">${scenes.beach.replace('class="scene"', 'class="scene" style="width:100%;height:100%"')}</div>
    <div style="margin-top:-74px;position:relative" class="plate">Sunny Beach</div>${button('Play here now', { main: true, pic: icon.play, focus: true })}</div><div style="position:absolute;right:48px;top:42px">${purse(60)}</div>`),
  screen('after-a-match', `${confetti}<img class="hero" src="img/flash-win.webp" style="left:40px;height:640px" alt=""><img class="hero" src="img/ziggy-win.webp" style="right:210px;height:500px" alt=""><img class="hero" src="img/comet-win.webp" style="right:-20px;height:470px" alt="">
    <div style="position:absolute;right:48px;top:42px">${purse(160)}</div>
    <div style="position:relative;display:grid;justify-items:center;gap:22px">${shout('You win!', 128, 'ice')}
    <div class="panel row" style="padding:8px 40px 12px;gap:34px;border-color:#5fa8ff;font:var(--shout);font-size:62px"><span style="font-size:32px">Blue</span><span style="color:#8fd0ff">7</span>-<span style="color:#ff7a86">5</span><span style="font-size:32px">Red</span></div>
    <div class="panel lines"><div class="line">You played a match${price('+20')}</div><div class="line">Your team got 7 points${price('+35')}</div><div class="line">You did 9 tricks${price('+9')}</div><div class="line">You won!${price('+20')}</div><div class="line total">All together<span class="price" style="font-size:42px;color:var(--yellow)">+84 ${icon.coin}</span></div></div>
    ${stack(button('Rematch', { main: true, pic: icon.again, focus: true }), button('Main menu', { pic: icon.home }))}</div>`),
  screen('after-two-players', `${confetti}<img class="hero" src="img/flash-win.webp" style="left:-40px;height:560px" alt=""><img class="hero" src="img/ziggy-win.webp" style="right:-10px;height:480px" alt="">
    <div style="position:relative;display:grid;justify-items:center;gap:22px">${shout('Flash wins!', 118, 'ice')}
    <div class="panel row" style="padding:8px 40px 12px;gap:34px;border-color:#5fa8ff;font:var(--shout);font-size:62px"><span style="font-size:32px">Blue</span><span style="color:#8fd0ff">7</span>-<span style="color:#ff7a86">5</span><span style="font-size:32px">Red</span></div>
    <div style="display:flex;gap:28px">${each([['flash', 'Flash', '#2f7bff', 7, 35, 9, 20, 84, 160], ['ziggy', 'Ziggy', '#e0262f', 5, 25, 11, 0, 56, 101]], ([who, name, edge, points, forPoints, tricks, win, all, now]) => `<div class="panel lines" style="width:480px;border-color:${edge}"><div class="line" style="font:var(--shout);font-size:32px">${name}${purse(now, who)}</div><div class="line">You played a match${price('+20')}</div><div class="line">${points} points${price(`+${forPoints}`)}</div><div class="line">${tricks} tricks${price(`+${tricks}`)}</div>${win ? `<div class="line">You won!${price(`+${win}`)}</div>` : '<div class="line">&nbsp;</div>'}<div class="line total">All together<span class="price" style="font-size:42px;color:var(--yellow)">+${all} ${icon.coin}</span></div></div>`)}</div>
    ${stack(button('Rematch', { main: true, pic: icon.again, focus: true }), button('Main menu', { pic: icon.home }))}</div>`),
  screen('arena-ideas', `<div style="text-align:center">${shout('New arenas', 62)}</div><div class="ideas">${each([
    ['beach', 'Sunny Beach', 'The ball stops in the sand. Throw it!'], ['ice', 'Penguin Rink', 'Slippy! Everybody slides.'], ['candy', 'Candy Court', 'Boing! Jelly bounces the ball.'],
    ['volcano', 'Dino Volcano', 'Zoom pads! Score and it erupts.'], ['moon', 'Moon Base', 'Everybody jumps super high!']], ([id, name, says]) => `<div class="card"><div class="pic">${scenes[id]}</div><div class="name">${name}</div><div class="foot">${says}</div></div>`)}</div>`),
  screen('my-player', `${top('My player')}<div style="display:grid;grid-template-columns:520px 1fr;gap:36px;margin-top:22px">
    <div style="position:relative;height:740px"><div style="position:absolute;left:30px;right:30px;bottom:64px;height:120px;border-radius:50%;background:#4f9136;border:8px solid #2f7bff;box-shadow:0 26px 0 #1a1440"></div><img src="img/flash-idle.webp" style="position:absolute;left:0;bottom:80px;width:520px" alt=""><div style="position:absolute;left:75px;top:80px;width:380px">${wear.flowers}</div>
      <div style="position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:center;gap:16px">${button('Flash')}${button('7')}</div></div>
    <div class="panel" style="padding:24px 30px 30px;display:grid;gap:32px;align-content:start"><div class="tabs">${button('Hair')}${button('Hats', { cls: 'on' })}${button('Faces')}${button('Hands')}${button('Capes and wings')}${button('Colours')}</div>
      <div class="grid">${card(head('none'), 'No hat', 'chosen')}${card(head('cap'), 'Cap', 'open')}${card(head('headphones'), 'Headphones', 'open')}${card(head('headband'), 'Headband', 'open')}
      ${card(head('goggles'), 'Goggles up', 'open')}${card(head('none', wear.bunny), 'Bunny ears', 'open')}${card(head('none', wear.flowers), 'Flower crown', 'ready', { cost: 100, focus: true })}${card(head('none', wear.crown), 'Gold crown', 'locked', { cost: 200 })}</div>
      <p style="text-align:center;font-size:25px;margin-top:6px">Try anything on. Locked things too!</p></div></div>`),
  screen('my-moves', `${top('My moves')}<div style="display:grid;grid-template-columns:520px 1fr;gap:36px;margin-top:22px">
    <div style="display:grid;gap:14px;align-content:start">${each([['Somebody in your way', 'C', 'flick', 'Rainbow Flick', true], ['Ball in the air', 'X', 'kick', 'Bicycle Kick'], ['Close to the hoop', 'X', 'dunk', 'Slam Dunk'], ['Super kick', 'C', 'throw', 'Rocket Kick'], ['Super dunk', 'C', 'jump', 'Mega Dunk'], ['When you score', '', 'cheer', 'Jump for joy']], ([when, key, pic, name, on]) => `<div class="slot ${on ? 'on' : ''}"><img src="img/move-${pic}.webp" alt=""><div style="flex:1"><small>${when}</small>${name}</div>${key ? `<kbd>${key}</kbd>` : ''}</div>`)}</div>
    <div class="panel" style="padding:24px 30px 30px;display:grid;gap:40px;align-content:start"><div style="position:relative;height:330px;border-radius:20px;background:radial-gradient(ellipse at 50% 90%,#ff8a5c,#d8459b 40%,#45268c 80%);overflow:hidden"><div style="position:absolute;left:25%;right:25%;bottom:14px;height:62px;border-radius:50%;background:#4f9136;border:6px solid #2f7bff"></div>
      <svg viewBox="0 0 200 60" style="position:absolute;left:50%;translate:-50%;bottom:20px;width:380px" aria-hidden="true"><g fill="none" stroke="#45dcff" stroke-linecap="round"><path d="M20 34a80 20 0 0 1 150-10" stroke-width="7"/><path d="M182 30a80 20 0 0 1-150 14" stroke-width="7" opacity=".7"/></g></svg>
      <img src="img/move-run.webp" style="position:absolute;left:50%;translate:-50%;bottom:22px;height:290px" alt="">
      <div style="position:absolute;left:24px;top:20px">${shout('Tornado Turn', 40)}</div><p style="position:absolute;left:28px;bottom:26px;width:270px;font-size:22px">Spin right round them, with the ball!</p><div style="position:absolute;right:22px;bottom:20px">${button('Try it', { pic: icon.play })}</div></div>
      <div class="grid">${card(move('flick'), 'Rainbow Flick', 'chosen')}${card(move('run'), 'Tornado Turn', 'ready', { cost: 100, focus: true })}${card(move('kick'), 'Through the Legs', 'ready', { cost: 100 })}${card(move('throw'), 'Moonwalk', 'locked', { cost: 200 })}</div>
      <p style="text-align:center;font-size:25px">Try any move first. Locked ones too!</p></div></div>`),
].join('');
}
