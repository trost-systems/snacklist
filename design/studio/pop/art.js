// Original spot illustrations. The four character bodies share the same face and gait.
const cut = {
  Tomato: `<path fill="#ff4934" d="M56 59C54 39 70 22 89 26C110 13 142 30 143 57C146 78 132 96 106 99C81 104 56 88 56 59Z"/>
 <path d="M89 31Q79 23 64 28Q76 18 87 21Q82 14 84 7L90 7L94 21Q111 10 119 18Q104 22 103 28Q115 29 119 38Q104 34 95 35Q86 46 77 43Q86 37 89 31Z" fill="#8ad655"/>
 <path d="M126 37Q134 42 134 50" class="shine"/>`,
  Pickle: `<path d="M91 26C102 1 144 7 141 35C138 58 124 90 91 98C61 105 42 73 66 58C77 51 84 46 91 26Z" fill="#b5ec55"/>
 <path d="M111 22l6 -2m-6 69l3 -4m6 -42l4 -3m-7 21l3 2M77 83l-4 -1m61 -48l-2 -3M94 41l2 -4" stroke="#54862e" stroke-width="4"/>
 <path d="M119 21Q127 20 130 25" class="shine"/>`,
  Berry: `<path d="M57 54Q59 26 97 25C122 15 150 41 139 63Q115 107 95 103C76 101 53 73 57 54Z" fill="#ff679c"/>
 <path d="M99 18Q110 4 120 10L109 23Q126 20 133 33Q116 30 106 35Q98 46 86 41L91 31Q76 35 65 29Q69 22 87 20L80 9Q89 8 99 18Z" fill="#91d96e"/>
 <path d="M67 47l-1 3m55 -6l-1 2m9 9l-2 3m-3 10l-3 3m-17 20l-3 2m-13-5l-2 -2m31-7l-3 2" stroke="#691942" stroke-width="2.8"/>`,
  Lemon: `<path fill="#ffeb50" d="M60 63Q58 33 99 22Q105 6 115 20Q151 27 142 60Q136 85 104 93Q73 104 62 81Q49 73 60 63Z"/>
 <path d="M110 22Q132 1 152 17Q136 31 110 22Z" fill="#94df66"/>
 <path d="M109 22Q103 12 104 8"/>
 <path class="shine" d="M122 33Q129 35 132 45"/>
 <path d="M124 68l2 -2m2 -8l2 -2m-14 18l1 -3" stroke="#b77c15" stroke-width="2.3"/>`,
};
globalThis.character = function character(type, portrait = false) {
  const eyes = `<g transform="rotate(-8 92 62) translate(0 ${type === 'Pickle' ? 5 : 0})">
 <g fill="#29151c" stroke="none"><ellipse cx="76" cy="56" rx="3.9" ry="7.5"/><ellipse cx="97" cy="56" rx="4" ry="7.5"/></g>
 <path d="M77 69Q86 79 101 65M99 64l4 2" stroke-width="3"/>
 <ellipse cx="109" cy="63" rx="5.6" ry="3" stroke="none" fill="#ffb38a"/>
 </g>`;
  const limbs = `<g class="run">
 <ellipse cx="88" cy="144" rx="59" ry="4" fill="#2b1925" stroke="none"/>
 <path d="M101 90Q107 131 136 101M87 89Q83 105 62 118" stroke-width="7"/>
 <g transform="rotate(-9 64 119)">
 <path d="M52 112Q60 120 70 124L64 137H23C20 123 31 121 39 123Q46 122 44 112Z" fill="var(--kicks)"/>
 <path d="M40 122l6 3M46 118l6 3"/><path d="M22 133H65V140H23Q19 139 22 133Z" fill="#fffbeb"/>
 <path d="M60 105L75 117L70 125L54 113Z" fill="#fffbeb"/>
 </g>
 <g transform="rotate(32 145 100)"><path d="M133 92L141 85H151V124Q144 129 139 119L139 110L128 105Z" fill="var(--kicks)"/>
 <path d="M150 83L156 83V123Q155 128 150 126Z" fill="#fffbeb"/>
 <path d="M141 110l4-1M141 115l4-1M127 89L137 94L130 109L120 105Z" fill="#fffbeb"/></g>
 <path d="M131 60Q158 51 158 78M70 64Q46 98 32 64" stroke-width="5.8"/>
 <path d="M148 74Q157 78 165 73Q175 83 165 90Q159 99 153 94Q148 99 144 92Q139 89 144 83Z" fill="#fffdf3"/>
 <path d="M150 76L148 69L165 67L165 75Z" fill="#fff9dc"/>
 <g transform="rotate(14 30 90)">
 <path d="M17 81Q18 57 29 59Q43 60 41 81" stroke-width="4"/>
 <path d="M7 79H50L52 117H5Z" fill="var(--bag)"/>
 <path d="M41 79L43 116M11 86H36" stroke-width="1.8"/>
 <path d="M16 99l6 6 12-14" stroke-width="4.3"/>
 <path d="M38 61C34 51 29 52 27 55Q17 51 16 59Q9 63 17 70Q20 76 25 71Q33 74 36 68L42 68L44 59Z" fill="#fffdf2"/>
 <path d="M36 58L43 56L48 71L41 74Z" fill="#fffbeb"/>
 </g></g>`;
  return `<svg aria-hidden="true" class="buddy" viewBox="${portrait ? '47 0 111 111' : '-6 0 190 153'}" fill="none" stroke="#29151c" stroke-linecap="round" stroke-linejoin="round" stroke-width="${portrait ? 4.6 : 3.3}">
 ${portrait ? '' : limbs}<g class="fruit">${cut[type]}${eyes}</g>
 ${portrait ? '' : '<path d="M155 33l14 -6M156 44l22 -2M155 54l8 3M20 33L8 20M32 29l-4 -17" stroke-width="3"/>'}</svg>`;
};
const goods = {
  olives: `<g transform="rotate(-6 24 24)"><path d="M13 11H35V14Q40 16 40 22V39Q40 44 34 44H14Q8 44 8 39V22Q8 16 13 14Z" fill="#ffffdd"/><path d="M9 22H39V39Q39 43 34 43H14Q9 43 9 39Z" fill="#ffe473" stroke="none"/><path d="M12 5Q12 4 14 4H34Q36 4 36 6V12H12Z" fill="#ff6944"/><path d="M16 5V8M21 5V8M26 5V8M31 5V8" stroke-width="1.5"/><ellipse cx="17.5" cy="27" rx="5.6" ry="7" transform="rotate(32 17.5 27)" fill="#b3e976"/><ellipse cx="30" cy="30" rx="6" ry="7.5" transform="rotate(-26 30 30)" fill="#749b48"/><path d="M16 27L17 25M28 27L30 26" stroke-width="2" stroke="#fffacc"/></g>`,
  banana: `<path fill="#ffdf4a" d="M4 35Q31 42 34 11L31 5L37 4L40 11Q53 39 25 44Q11 46 4 35Z"/><path d="M8 36Q30 42 37 19M33 11l6-1M6 35l-1 4"/>`,
  yogurt: `<path d="M8 13L13 42Q22 45 35 42L40 13Z" fill="#fff5e3"/><path d="M10 21L11 36H37L39 21Z" fill="#ff96ad"/><path d="M6 9Q24 4 42 9V15H6Z" fill="#ff5f5e"/><path fill="#ff523a" d="M25 25Q31 21 29 29L24 34L19 28Q18 22 25 25Z"/><path d="M21 21l3 3 3-3"/>`,
  bread: `<g transform="rotate(-35 24 24)"><path d="M2 28C3 9 44 2 46 27C47 39 3 41 2 28Z" fill="#f3a351"/><path d="M16 14l-2 9M24 13l-2 9M32 13l-2 8" stroke="#ffedac" stroke-width="4"/></g>`,
  milk: `<path d="M8 14l6-7V3h19v4l6 7v29H8Z" fill="#fff9e6"/><path d="M9 15h30M14 7h19M27 15l6-8M27 15v28"/><path d="M8 21h19v16H8Z" fill="#98cbff"/><path d="M18 25q-8 9 0 9q6 0 0-9Z" fill="white" stroke-width="1.5"/>`,
  tomato: `<path fill="#ff5133" d="M23 13C4 6 0 32 12 39Q24 47 37 38C51 24 40 7 23 13Z"/><path d="M20 12L16 4L24 9L34 4L31 12L39 15L28 17L22 23L19 16L10 15Z" fill="#82dc7d"/><path d="M10 23q-2 5 1 8" stroke="#ffa595" stroke-width="3.4"/>`,
  paste: `<g transform="translate(-2 1.5) rotate(36 24 24)"><path d="M13 5H35L31 36H17Z" fill="#fff9ed"/><path d="M15 13l19 4-2 10-16-3Z" fill="#63e2c3"/><path d="M19 36h10v7H19ZM13 9h21" fill="#91bdfd"/></g>`,
  oil: `<g transform="rotate(12 24 24)"><path fill="#97be64" d="M19 7H29V16Q35 18 35 23V43H13V23Q13 18 19 16Z"/><path d="M18 3H30V10H18ZM13 24H35V37H13Z" fill="#ffeb9b"/><path d="M24 27q-8 8 0 8q7 0 0-8Z" fill="#376942"/></g>`,
  salt: `<path fill="#fffdf7" d="M14 15H34L39 41Q24 46 9 41Z"/><path fill="#8dbdfd" d="M13 16V10Q23-1 35 10V16Z"/><path d="M19 10h.2M24 8h.2M29 10h.2M16 35h.2M22 32h.2M29 36h.2" stroke-width="3"/>`,
  eggs: `<path fill="#ffdfad" d="M29 31C29 46 5 47 5 31Q6 16 17 11Q27 11 29 31Z"/><path d="M43 23C43 40 20 41 20 24Q22 6 33 5Q42 8 43 23Z" fill="#fffbef"/>`,
  bag: `<path d="M9 16H39L42 42H6Z" fill="#ffe59e"/><path d="M16 18Q17-3 27 5Q33 7 32 18M16 29l6 5 10-11"/>`,
};
globalThis.printItem = function printItem(key) {
  return (
    '<svg class="print" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="#29151c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    (goods[key] || goods.bag) +
    '</svg>'
  );
};
