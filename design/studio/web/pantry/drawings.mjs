// Candidate illustrations only. Preserve the paper between the ink and the
// edge. A title, quantity and any reference photo live outside the drawing.
function draw(body, angle = 0) {
  const shape = body.trim().replaceAll(/\n\s*/g, '');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" ' +
    'fill="none" stroke="#29151c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    (angle === 0 ? shape : `<g transform="rotate(${angle} 24 24)">${shape}</g>`) + '</svg>';
}

export const pantry = {
  shampoo: draw(`
    <path d="M15 12h13c0 3 6 5 6 11l-1 16q0 5-5 5H15q-5 0-5-5L9 23c0-6 6-8 6-11Z" fill="#c6a9ff"/>
    <path d="M14 13V8h15v5Zm0-5q0-3 15-4v4Z" fill="#ff8daf"/>
    <path d="M9 24q9-6 25 0l-.6 12H9.8Z" fill="#8ce5dc"/>
    <path d="M14 28q3-3 7 0t8 0M15 32q3-2 6 0t7 0" stroke-width="2"/>
    <circle cx="36" cy="18" r="5" fill="#fffdf3"/>
    <circle cx="41" cy="9" r="2.6" fill="#97e5f3" stroke-width="2"/>
  `, -6),
  soap: draw(`
    <path d="M6 22 17 15c3-2 7-2 11-1l10 4q6 2 6 7v5q0 3-5 6l-9 5q-5 3-10 1L8 37q-4-2-4-6v-5q0-2 2-4Z" fill="#ff82a4"/>
    <path d="m6 22 11-7c3-2 7-2 11-1l10 4c6 2 7 6 1 9l-10 6c-3 2-6 2-11 0L7 29q-6-3-1-7Z" fill="#ffbbca"/>
    <path d="m14 23 5-3q3-2 7-1" stroke-width="2"/>
    <circle cx="36" cy="12" r="6" fill="#e1faff"/>
    <circle cx="23" cy="6" r="3" fill="#97e5f3"/>
  `),
  paper: draw(`
    <path d="M5 13v22c0 11 31 11 31 0V13Z" fill="#d2ebff"/>
    <path d="M17 20v17q6 6 25 4c-9-6-2-22-5-28Z" fill="#fffdf5"/>
    <path d="m20 30 3 1m5 1h2m5-1 2-1" stroke-width="2"/>
    <ellipse cx="21" cy="13" rx="16" ry="8" fill="#fffdf5"/>
    <ellipse cx="21" cy="13" rx="6" ry="3" fill="#e9b880" stroke-width="2"/>
  `),
  detergent: draw(`
    <path fill="#ff9059" fill-rule="evenodd" d="M11 10h14c14-1 16 4 15 16l2 12q1 6-6 6H11q-5 0-5-5c0-15 2-21 5-24Zm16 6q6-1 7 3v7q0 3-3 3l-5-9q-2-4 1-4Z"/>
    <path d="M10 11V7q0-2 3-2h10q2 0 2 2v4Z" fill="#8fc8ff"/>
    <path d="M8 24q17-6 19 8l2 7H6Z" fill="#a5e8ff"/>
    <path d="M12 32q2-4 5-1t5 0M14 36l1 0" stroke-width="2"/>
  `, 3),
  vitamins: draw(`
    <path d="M14 13h20q0 3 3 5t3 7v14q0 5-6 5H14q-6 0-6-5V25q0-5 3-7t3-5Z" fill="#f3a342"/>
    <path d="M11 13V7q0-3 3-3h20q3 0 3 3v6Z" fill="#fff6e3"/>
    <path d="M17 5v4m7-4v4m7-4v4" stroke-width="2"/>
    <path d="M8 23h32v15H8Z" fill="#fff6e3"/>
    <g transform="rotate(-32 24 30)">
      <rect x="15" y="26" width="18" height="8" rx="4" fill="#8adcd7" stroke-width="2"/>
      <path d="M24 26h5a4 4 0 0 1 0 8h-5Z" fill="#ff806e" stroke-width="2"/>
    </g>
  `, 6),
  coffee: draw(`
    <path d="M11 5h27l-2 7 4 26-4 5H7l5-31Z" fill="#a76342"/>
    <path d="M12 11h24l-4 27 4 5H7l5-31Z" fill="#ffbe74"/>
    <path d="M10 6h28v6H10Z" fill="#ff7566"/>
    <ellipse cx="22" cy="26" rx="8" ry="11" transform="rotate(32 22 26)" fill="#89462c"/>
    <path d="M27 18c-9 2-3 11-10 16" stroke="#ffeeae"/>
  `, -5),
  rice: draw(`
    <path d="M7 25q-2-9 5-10 2-6 7-5 4-5 9-1 6-1 8 6 8 1 5 10Z" fill="#fffdf3"/>
    <path d="m13 19 2-1m6-4 1 2m4 3 2-2m4 2h2" stroke-width="2"/>
    <path d="m17 37-1 6h16l-1-6Z" fill="#ff827f"/>
    <path d="M4 23h40Q42 40 24 40 6 40 4 23Z" fill="#91bdfd"/>
    <path d="m10 30 29 0" stroke="#fff9ed"/>
  `),
  butter: draw(`
    <path d="m4 28 20-12 20 7-4 6 4 4-15 10-23-6 2-5Z" fill="#a3e6dc"/>
    <path d="M9 29 10 16 24 8l16 5v12L27 35Z" fill="#ffcc55"/>
    <path d="m10 16 14-8 16 5-13 9Z" fill="#fff290"/>
    <path d="M27 22v13L9 29l1-13Z" fill="#ffe473"/>
    <path d="M4 28q6 2 15 9l-3 3-10-3 2-5Z" fill="#e1fff6"/>
  `, -9),
  oats: draw(`
    <path d="M10 10v30q13 8 28 0V10Z" fill="#ffeeba"/>
    <path d="M10 32q14 6 28 0v8q-13 8-28 0Z" fill="#ff8175"/>
    <path d="M24 37V22m0 9q-8 0-7-8 8 0 7 8Zm0-3q8 0 7-8-7 0-7 8Zm0-5q-5-5 0-9 5 4 0 9Z" fill="#fcb047" stroke-width="2"/>
    <path d="M9 6q14-5 30 0v6H9Z" fill="#ff8175"/>
    <ellipse cx="9" cy="38" rx="5" ry="3" transform="rotate(32 9 38)" fill="#ffdf87" stroke-width="2"/>
    <ellipse cx="17" cy="40" rx="5.5" ry="3.3" transform="rotate(-20 17 40)" fill="#ffdf87" stroke-width="2"/>
  `, 6),
  pepper: draw(`
    <path d="M22 9V4h6v5Z" fill="#fff3cd"/>
    <path d="M19 21q-5-2-5-7 0-7 11-7t11 7q0 5-6 7Z" fill="#bd7746"/>
    <path d="M20 20q4 9-5 16l-2 6h24l-2-6q-8-7-5-16Z" fill="#bd7746"/>
    <path d="M17 18h16v5H17Zm-2 18h20l2 6H13Z" fill="#ffd47f"/>
    <path d="M20 13q1-2 4-2" stroke="#ffeeba"/>
    <circle cx="9" cy="33" r="3.2" fill="#a76b53" stroke-width="2"/>
    <circle cx="12" cy="41" r="3.3" fill="#a76b53" stroke-width="2"/>
  `, 8),
  apple: draw(`
    <path d="M23 15C9 7 2 19 6 31c3 9 10 15 16 11 2-1 4-1 7 0 8 3 19-17 11-27-4-5-11-3-17 0Z" fill="#ff675c"/>
    <path d="M24 18q-1-8-7-12" stroke-width="3"/>
    <path d="M23 13Q23 3 37 4 35 14 23 13Z" fill="#ace66f"/>
    <path d="M12 25q0-5 4-5" stroke="#ffedbd" stroke-width="3.5"/>
  `, -4),
  carrots: draw(`
    <path d="M27 17c-10-10 0-19 4-7Q40-2 37 12q14-5 3 6l-7 4Z" fill="#ace66f"/>
    <path d="M22 16q5-6 12 1t1 11c-8 5-16 9-27 14q-5 2-3-3 7-13 17-23Z" fill="#ff8f42"/>
    <path d="m20 19 5 4m-1 12-3-4m-10 0 3 2"/>
  `),
};
