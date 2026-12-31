/* Pass Party scenes: one little stage per challenge, each with its own
   setting, characters and gag (pizza chef, pancake pan, soda bottle, alarm
   clock, sleeping cat, falling egg, rocket panel). Pure
   SVG strings; style.css animates them from data-mood (play, win, fail). */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZPassPartyScenes=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const svg=(id,body,bg)=>`<svg class="pp-scene-svg" data-scene="${id}" viewBox="0 0 400 260" aria-hidden="true">
  <defs>
   <linearGradient id="ppsSky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient>
   <radialGradient id="ppsGloss-${id}" cx="35%" cy="30%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect class="pps-bg" width="400" height="260" rx="28" fill="url(#ppsSky-${id})"/>
  ${body}
  <g class="pps-burst"><path d="M200 24 L214 60 L252 46 L238 82 L276 92 L240 110 L262 144 L222 132 L214 172 L196 136 L160 160 L170 122 L130 116 L164 98 L140 64 L178 74z"/></g>
  <g class="pps-stars"><path d="M60 50 l5 11 l12 1 l-9 8 l3 12 l-11 -7 l-11 7 l3 -12 l-9 -8 l12 -1z"/><path d="M340 40 l4 9 l10 1 l-8 6 l3 10 l-9 -6 l-9 6 l3 -10 l-8 -6 l10 -1z"/><path d="M350 190 l4 8 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1z"/></g>
 </svg>`;
 const face=(x,y,s=1)=>`<g class="pps-face" transform="translate(${x} ${y}) scale(${s})"><g class="pps-eyes-open"><ellipse cx="-9" cy="0" rx="4" ry="5.5" fill="#1b1424"/><ellipse cx="9" cy="0" rx="4" ry="5.5" fill="#1b1424"/><circle cx="-8" cy="-2" r="1.4" fill="#fff"/><circle cx="10" cy="-2" r="1.4" fill="#fff"/></g><g class="pps-eyes-happy"><path d="M-14 1 q5 -7 10 0 M4 1 q5 -7 10 0"/></g><g class="pps-eyes-x"><path d="M-13 -4 l8 8 M-5 -4 l-8 8 M5 -4 l8 8 M13 -4 l-8 8"/></g><path class="pps-smile" d="M-7 10 q7 8 14 0"/><path class="pps-frown" d="M-7 14 q7 -7 14 0"/></g>`;
 const SCENES={
  // Spin: a pizza chef whirls dough on one finger.
  spin:svg('spin',`
   <g opacity=".22">${Array.from({length:10},(_,i)=>`<rect x="${i*40}" y="150" width="38" height="38" fill="#fff"/><rect x="${i*40+20}" y="190" width="38" height="38" fill="#fff"/>`).join('')}</g>
   <rect y="222" width="400" height="38" rx="0" fill="#8a4b2a"/>
   <g class="pps-chef">
    <rect x="160" y="188" width="80" height="50" rx="20" fill="#fff"/>
    <circle cx="200" cy="160" r="34" fill="#f5c39a"/>
    <path d="M168 132 q-14 -30 12 -34 q6 -22 30 -12 q22 -14 32 10 q22 2 10 34z" fill="#fff" stroke="#e5e5ef" stroke-width="3"/>
    <path d="M182 172 q9 -7 18 0 q9 -7 18 0" fill="none" stroke="#5b3a22" stroke-width="5" stroke-linecap="round"/>
    ${face(200,156,1)}
    <path d="M232 190 q20 -30 14 -72" fill="none" stroke="#f5c39a" stroke-width="12" stroke-linecap="round"/>
   </g>
   <g class="pps-dough"><ellipse cx="246" cy="108" rx="62" ry="15" fill="#f6d28c"/><ellipse cx="246" cy="105" rx="50" ry="10" fill="#e8483a"/><g class="pps-pepperoni"><circle cx="226" cy="104" r="6" fill="#a8231a"/><circle cx="250" cy="101" r="6" fill="#a8231a"/><circle cx="270" cy="106" r="6" fill="#a8231a"/><circle cx="240" cy="109" r="5" fill="#a8231a"/></g></g>
   <g class="pps-whirl"><path d="M176 94 q-16 14 0 28 M316 94 q16 14 0 28" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>
  `,['#ffb36b','#ff7a4d']),
  // Toss: flip the pancake.
  toss:svg('toss',`
   <rect y="200" width="400" height="60" fill="#3b2b4f"/><rect x="110" y="196" width="180" height="12" rx="6" fill="#262033"/>
   <g class="pps-ceiling-cake"><ellipse cx="200" cy="12" rx="46" ry="10" fill="#e9a94f"/><path d="M190 20 q2 18 0 26" stroke="#7a3d0e" stroke-width="5" stroke-linecap="round" fill="none"/></g>
   <g class="pps-stack"><ellipse cx="200" cy="190" rx="50" ry="10" fill="#d38f3d"/><ellipse cx="200" cy="180" rx="50" ry="10" fill="#e9a94f"/><ellipse cx="200" cy="170" rx="50" ry="10" fill="#d38f3d"/><rect x="186" y="156" width="28" height="12" rx="3" fill="#ffe27a"/><path d="M168 170 q-4 18 4 24 M232 172 q4 14 -2 20" stroke="#7a3d0e" stroke-width="6" stroke-linecap="round" fill="none"/></g>
   <g class="pps-pan"><ellipse cx="200" cy="176" rx="64" ry="18" fill="#2b2b33"/><ellipse cx="200" cy="172" rx="56" ry="13" fill="#4a4a56"/><rect x="258" y="168" width="86" height="12" rx="6" fill="#6b3d23"/></g>
   <g class="pps-cake"><ellipse cx="200" cy="166" rx="46" ry="11" fill="#e9a94f"/><ellipse cx="200" cy="163" rx="38" ry="6" fill="#f4c56d"/>${face(200,164,.7)}</g>
  `,['#7ec8ff','#4c7dff']),
  // Shake: a soda bottle about to blow its top.
  shake:svg('shake',`
   <rect y="210" width="400" height="50" fill="#1d6b5a"/>
   <g class="pps-bottle">
    <path d="M176 88 h48 v24 q22 14 22 44 v64 q0 14 -14 14 h-64 q-14 0 -14 -14 v-64 q0 -30 22 -44z" fill="#38c172" stroke="#1f8a4c" stroke-width="4"/>
    <path d="M176 88 h48 v24 q22 14 22 44 v64 q0 14 -14 14 h-64 q-14 0 -14 -14 v-64 q0 -30 22 -44z" fill="url(#ppsGloss-shake)"/>
    <rect x="156" y="150" width="88" height="40" rx="6" fill="#fff"/><text x="200" y="177" text-anchor="middle" font-size="20" font-weight="900" fill="#e8483a">FIZZ</text>
    <g class="pps-bubbles"><circle cx="186" cy="214" r="5" fill="#c8ffe0"/><circle cx="210" cy="206" r="4" fill="#c8ffe0"/><circle cx="198" cy="220" r="3" fill="#c8ffe0"/><circle cx="220" cy="216" r="5" fill="#c8ffe0"/></g>
    <rect class="pps-cap" x="172" y="74" width="56" height="18" rx="5" fill="#e8483a"/>
   </g>
   <g class="pps-foam">${Array.from({length:14},(_,i)=>`<circle cx="${170+((i*23)%60)}" cy="70" r="${8+(i%3)*4}" fill="${['#fff','#c8ffe0','#ffe27a'][i%3]}" style="--fx:${(i%7-3)*26}px;--fd:${(i%5)*.05}s"/>`).join('')}</g>
   <g class="pps-pfft"><circle cx="200" cy="66" r="6" fill="#fff"/></g>
   <g class="pps-shakes"><path d="M128 120 q-12 20 0 40 M272 120 q12 20 0 40" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/></g>
  `,['#5ff2c0','#1f9e8a']),
  // Slap: smack the ringing alarm clock.
  slap:svg('slap',`
   <rect y="200" width="400" height="60" fill="#5a3a7a"/><rect x="40" y="196" width="320" height="14" rx="7" fill="#7c58a3"/>
   <g class="pps-clock">
    <circle cx="172" cy="96" r="22" fill="#ffd23a" stroke="#c48a00" stroke-width="4"/><circle cx="228" cy="96" r="22" fill="#ffd23a" stroke="#c48a00" stroke-width="4"/>
    <path d="M170 186 l-14 14 M230 186 l14 14" stroke="#333" stroke-width="7" stroke-linecap="round"/>
    <circle cx="200" cy="140" r="54" fill="#ff5d7a" stroke="#b3224a" stroke-width="5"/><circle cx="200" cy="140" r="42" fill="#fff"/>
    ${face(200,140,1.15)}
    <rect x="194" y="76" width="12" height="12" rx="3" fill="#b3224a"/>
   </g>
   <g class="pps-ring"><path d="M118 90 l-18 -10 M114 120 h-22 M118 150 l-18 10 M282 90 l18 -10 M286 120 h22 M282 150 l18 10" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>
   <g class="pps-zzz"><text x="270" y="70" font-size="30" font-weight="900" fill="#fff">z</text><text x="292" y="50" font-size="22" font-weight="900" fill="#fff">z</text></g>
  `,['#c77dff','#6a3bd6']),
  // Freeze: tiptoe past the sleeping cat.
  freeze:svg('freeze',`
   <rect y="200" width="400" height="60" fill="#2c3b66"/><ellipse cx="200" cy="205" rx="170" ry="16" fill="#3e5394"/>
   <g class="pps-cheese"><path d="M318 196 l40 0 l-40 -24z" fill="#ffd23a" stroke="#d4a100" stroke-width="3"/></g>
   <g class="pps-cat">
    <ellipse cx="170" cy="178" rx="86" ry="34" fill="#ff9f43"/>
    <path d="M100 172 q-40 10 -30 -24" fill="none" stroke="#ff9f43" stroke-width="16" stroke-linecap="round"/>
    <circle cx="228" cy="160" r="34" fill="#ff9f43"/><path d="M204 136 l6 -28 l18 20z M252 136 l-6 -28 l-18 20z" fill="#ff9f43"/>
    <g class="pps-cat-sleep"><path d="M210 160 q8 6 16 0 M232 160 q8 6 16 0" stroke="#5b2a0a" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    <g class="pps-cat-awake"><circle cx="218" cy="158" r="9" fill="#fff"/><circle cx="240" cy="158" r="9" fill="#fff"/><circle cx="218" cy="158" r="4" fill="#111"/><circle cx="240" cy="158" r="4" fill="#111"/><text x="262" y="120" font-size="44" font-weight="900" fill="#ffe27a">!</text></g>
    <path d="M222 176 q6 4 12 0" stroke="#5b2a0a" stroke-width="3" fill="none"/>
   </g>
   <g class="pps-zzz"><text x="262" y="120" font-size="26" font-weight="900" fill="#cfe0ff">Z</text><text x="282" y="96" font-size="20" font-weight="900" fill="#cfe0ff">z</text></g>
   <g class="pps-mouse"><ellipse cx="0" cy="0" rx="16" ry="11" fill="#c9cfe0"/><circle cx="14" cy="-8" r="7" fill="#c9cfe0"/><circle cx="18" cy="-10" r="1.8" fill="#111"/><path d="M-16 0 q-14 -4 -18 6" stroke="#c9cfe0" stroke-width="3" fill="none"/></g>
  `,['#3a4f8f','#162048']),
  // Catch it soft: a falling egg and a comfy nest.
  soft:svg('soft',`
   <rect y="214" width="400" height="46" fill="#5ab55a"/>
   <g class="pps-nest"><ellipse cx="200" cy="214" rx="78" ry="20" fill="#a66b3a"/><path d="M128 206 q72 22 144 0" stroke="#7a4a22" stroke-width="5" fill="none"/><path d="M134 214 q66 14 132 0" stroke="#c48a55" stroke-width="4" fill="none"/></g>
   <g class="pps-egg"><ellipse cx="200" cy="0" rx="24" ry="30" fill="#fffaf0" stroke="#e6dcc8" stroke-width="3"/><ellipse cx="192" cy="-10" rx="7" ry="10" fill="#fff"/></g>
   <g class="pps-chick"><circle cx="200" cy="196" r="20" fill="#ffd23a"/><path d="M196 198 l8 0 l-4 6z" fill="#ff8a1a"/><circle cx="193" cy="190" r="3" fill="#111"/><circle cx="207" cy="190" r="3" fill="#111"/><path d="M178 204 l44 0 l-6 10 l-8 -6 l-8 6 l-8 -6 l-8 6z" fill="#fffaf0"/></g>
   <g class="pps-splat"><path d="M150 214 q20 -16 50 -6 q30 -10 50 6 q-50 10 -100 0z" fill="#fffaf0"/><circle cx="200" cy="208" r="14" fill="#ffb81a"/></g>
  `,['#9fe6ff','#5cb8ff']),
  // Colours: hit the right button to launch the rocket.
  color:svg('color',`
   <g fill="#fff" opacity=".7"><circle cx="40" cy="40" r="2"/><circle cx="90" cy="20" r="1.6"/><circle cx="320" cy="30" r="2"/><circle cx="370" cy="70" r="1.6"/><circle cx="280" cy="80" r="1.4"/></g>
   <rect y="204" width="400" height="56" fill="#2a2f45"/>
   <g class="pps-rocket"><path d="M200 40 q26 30 26 90 v40 h-52 v-40 q0 -60 26 -90z" fill="#f2f4ff" stroke="#b9c0dd" stroke-width="3"/><circle cx="200" cy="104" r="13" fill="#6fb6ff" stroke="#3a6fd1" stroke-width="4"/><path d="M174 150 l-22 30 l22 -6z M226 150 l22 30 l-22 -6z" fill="#ff5d7a"/><g class="pps-flame"><path d="M182 172 q18 50 36 0z" fill="#ffd23a"/><path d="M190 172 q10 30 20 0z" fill="#ff7a1a"/></g></g>
   <g class="pps-smoke"><circle cx="170" cy="196" r="16" fill="#9aa2bf"/><circle cx="200" cy="200" r="20" fill="#b6bdd6"/><circle cx="232" cy="196" r="15" fill="#9aa2bf"/></g>
   <g class="pps-panel"><rect x="96" y="214" width="208" height="38" rx="12" fill="#151827"/>
    <circle class="pps-btn" data-c="blue" cx="140" cy="233" r="13" fill="#2f7bff"/><circle class="pps-btn" data-c="green" cx="200" cy="233" r="13" fill="#3fdc6c"/><circle class="pps-btn" data-c="red" cx="260" cy="233" r="13" fill="#ff3d55"/></g>
  `,['#3b2f7a','#0e0f2a'])
 };
 return {SCENES,scene:id=>SCENES[id]||''};
});
