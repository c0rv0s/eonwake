const symbols = {
  fuel: 'M12 2C10 6 5 10 5 15A7 7 0 0 0 19 15C19 10 14 6 12 2ZM8 15Q8 19 12 19',
  menu: 'M4 6H20M4 12H20M4 18H20',
  close: 'M5 5L19 19M19 5L5 19',
  plus: 'M5 12H19M12 5V19',
  minus: 'M5 12H19',
  aim: 'M12 2V7M12 17V22M2 12H7M17 12H22M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12',
  undo: 'M8 4L3 9L8 14M3 9H14A6 6 0 1 1 14 21H9',
  next: 'M5 5L12 12L5 19M13 5L20 12L13 19',
  arrow: 'M4 12H20M14 6L20 12L14 18',
  down: 'M5 9L12 16L19 9',
  left: 'M15 5L8 12L15 19',
  right: 'M9 5L16 12L9 19',
  book: 'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
  flag: 'M5 22V3Q8 1 12 4T21 4V14Q17 16 12 14T5 14',
  attack: 'M4 3L7 4L19 16L16 19L4 7ZM3 20L8 15M15 8L20 3L21 7L17 11M12 18L18 12M6 12L12 18M18 18L21 21',
  steps:
    'M9 12C4 13 2 9 3 5C4 2 8 2 9 5L10 10ZM6 15L10 14L11 18Q7 20 6 15ZM15 15C12 9 16 4 20 8C22 11 20 16 18 16ZM14 18L18 19Q17 23 13 21Z',
  skull:
    'M8 21V17C3 16 2 12 3 9C5 0 19 0 21 9C22 12 21 16 16 17V21ZM12 18V21M7 11A1.5 1.5 0 1 0 10 11A1.5 1.5 0 1 0 7 11M14 11A1.5 1.5 0 1 0 17 11A1.5 1.5 0 1 0 14 11',
  shield: 'M12 2L21 5V11Q21 18 12 22Q3 18 3 11V5ZM8 11L11 14L16 9',
  spark: 'M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9Z',
  bolt: 'M14 2L4 14H11L10 22L20 10H13Z',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  peak: 'M2 20L10 4L13 10L16 7L23 20ZM7 11L10 13L13 10',
  sail: 'M2 16H22L19 21H6ZM11 2L3 13H11ZM14 5L20 13H14Z',
  tree: 'M12 2L5 11H8L3 18H21L16 11H19ZM12 18V22',
  heart: 'M12 21C-9 8 7 -2 12 7C17 -2 33 8 12 21Z',
  plane: 'M20 3Q24 5 17 11L19 20L16 21L12 14L7 18L6 21L3 18L6 13L10 10L3 6L5 3L14 7Z',
  castle: 'M3 21V6H6V10H9V3H15V10H18V6H21V21H15V15H9V21Z',
  crown: 'M3 6L8 11L12 3L16 11L21 6L19 18H5ZM6 21H18',
  gear: 'M4 7L8 3L12 5L16 3L20 7L19 12L21 16L16 21L12 19L8 21L3 16L5 12ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
  lock: 'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  check: 'M4 12L10 18L21 6',
  chip: 'M5 5H19V19H5ZM9 9H15V15H9ZM9 2V5M15 2V5M9 19V22M15 19V22M2 9H5M2 15H5M19 9H22M19 15H22',
  bot: 'M4 7H20V20H4ZM12 3V7M9 12V14M15 12V14M1 11V16M23 11V16',
  wheat:
    'M12 22V10M12 11L8 6L12 2L16 6ZM12 15L5 13L3 8L10 10M12 15L19 13L21 8L14 10M12 20L6 18L4 15M12 20L18 18L20 15',
  horse: 'M5 21L8 13L4 14L2 10L11 5L12 2L16 5L20 11L21 21ZM9 9H10',
  rocket: 'M8 16C7 9 15 3 21 3C22 9 15 17 9 17ZM9 10L5 9L2 14L8 13M15 16L15 20L10 22L11 17M3 21L6 18M15 9H16',
  flask: 'M9 3H15M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16',
  factory: 'M3 21L4 4H8L9 13L15 9V13L21 9V21ZM9 17H10M15 17H16',
  hack: 'M8 6L2 12L8 18M16 6L22 12L16 18M14 3L10 21',
  signal: 'M9 10Q12 6 15 10M5 7Q12 0 19 7M12 12L7 22M12 12L17 22M9 18H15',
  burst: 'M12 2V6M12 18V22M2 12H6M18 12H22M4 4L8 8M16 16L20 20M4 20L8 16M16 8L20 4',
  route: 'M4 6L15 17M9 2L21 14M5 3L2 8M11 6L6 11M16 11L11 16M21 16L16 21',
  portal: 'M4 21V10A8 8 0 0 1 20 10V21H16V10A4 4 0 0 0 8 10V21Z',
  fleet: 'M12 2L22 21L12 16L2 21ZM12 2V16',
  sound: 'M3 9H7L13 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
  star: 'M12 2L15 8L22 9L17 14L18 21L12 18L6 21L7 14L2 9L9 8Z',
  help: 'M9 8A3 3 0 1 1 13 11L12 13V14M12 17H12.1M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12',
}
const treasures = {
  gold: '<path fill="#bd6528" d="M3 6L12 2L21 6V18L12 23L3 18Z"/><path fill="#ffde72" d="M3 6L12 1L21 6V16L12 21L3 16Z"/><path fill="#ffb53a" d="M6 8L12 4L18 8V15L12 18L6 15Z"/><path fill="#fff4b2" d="M3 6L12 1L21 6L17 7L12 5L6 9Z"/><path fill="#fff3ab" d="M12 6L16 11L12 16L8 11Z"/>',
  research:
    '<path fill="#92eaff" d="M8 2H16V4H15V10L22 20L20 22H4L2 20L9 10V4H8Z"/><path fill="#1775bf" d="M11 5H13V11L19 19H5L11 11Z"/><path fill="#3bcdfc" d="M9 14L16 15L19 19H5Z"/><circle fill="#ffffff" cx="12" cy="16" r="1.2"/><path fill="#ffda65" d="M19 2L20 5L23 6L20 7L19 10L18 7L15 6L18 5Z"/>',
  empire:
    '<path fill="#ffc349" d="M1 5L7 10L12 2L17 10L23 5L20 18H4ZM4 19H20V22H4Z"/><path fill="#ffef97" d="M1 5L7 10L12 2L8 16L4 16ZM12 2L17 10L23 5L18 13Z"/><path fill="#e77b29" d="M12 9L15 13L12 17L9 13Z"/>',
  planet:
    '<circle fill="#4689cf" cx="12" cy="12" r="10"/><path fill="#6ae9c0" d="M3 8L5 5L10 2L14 2L16 6L12 7L13 10L9 13L11 17L8 16L6 11ZM17 11L22 10L22 13L20 18L17 20L15 15Z"/><path fill="#202d783d" d="M5 19Q20 20 18 4Q26 15 17 21Q10 24 5 19Z"/>',
  galaxy:
    '<circle cx="12" cy="12" r="8.4" fill="#c088fc"/><path fill="#8963e5" d="M4 10L17 5L20 9L5 15ZM7 19L20 13L16 19L12 20Z"/><ellipse cx="12" cy="12" rx="12.3" ry="3.1" fill="none" stroke="#ffeab2" stroke-width="1.6" transform="rotate(-28 12 12)"/>',
}
export function icon(k, size = 20) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="' +
    size +
    '" height="' +
    size +
    '">' +
    (treasures[k] ||
      '<path d="' +
        (symbols[k] || symbols.spark) +
        '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>') +
    '</svg>'
  )
}

// Miniatures for the research constellations. Shapes use a shared 48-unit artboard.
const miniatures = {
  tesseract:
    '<g stroke-width="2" fill="none"><path stroke="#a98dff" d="M3 12L30 3L45 14V37L18 45L3 34ZM3 12L18 23L45 14M18 23V45M30 3V26L3 34M30 26L45 37"/><path stroke="#83fff1" d="M14 18L27 14L34 20V31L21 35L14 29ZM14 18L21 24L34 20M21 24V35M27 14V25L14 29M27 25L34 31"/></g>',
  forage:
    '<path fill="#93ed71" d="M19 25L6 17L3 3L18 6L25 18L32 5L46 3L43 16L29 24Z"/><path fill="#328739" d="M22 22L7 8L18 24ZM26 22L42 8L31 25Z"/><circle cx="15" cy="26" r="11" fill="#ff7971"/><circle cx="33" cy="26" r="11" fill="#dc4156"/><circle cx="24" cy="35" r="11" fill="#a3294f"/><path d="M9 23L14 20M27 23L32 20M19 34L24 31" stroke="#fff1be" stroke-width="3"/>',
  irrigation:
    '<path fill="#aade4e" d="M1 27L24 12L47 27L24 43Z"/><path fill="#31783e" d="M1 27L24 41L47 27V33L24 47L1 33Z"/><path fill="#68e5ff" d="M3 26L10 22L31 36L24 41ZM17 17L23 12L44 26L38 31Z"/><path fill="#3688e3" d="M21 2Q6 20 20 21Q35 21 21 2Z"/><path fill="#c4f7ff" d="M21 2L16 11L18 17L21 19Z"/>',
  steam:
    '<path fill="#e7f3ec" d="M5 14L3 9L11 3L19 6L26 3L39 7L36 13L22 10L16 18Z"/><path fill="#80472e" d="M2 29L42 21L46 37L5 45Z"/><path fill="#efa248" d="M5 30L13 19L42 16L42 36L5 41Z"/><path fill="#596d80" d="M9 28L7 14H19L17 27ZM3 41L45 35V41L3 47Z"/><circle cx="14" cy="34" r="9" fill="#b6e7ee"/><circle cx="14" cy="34" r="4" fill="#556c7c"/><path fill="#fff4b2" d="M26 21L37 20V28L26 29Z"/>',
  industry:
    '<path fill="#b84639" d="M6 33L8 3H15L17 33ZM21 27L23 10H30L32 27Z"/><path fill="#ffdaba" d="M8 7H15V12H8ZM23 14H30V18H23Z"/><path fill="#a2c1d4" d="M2 42V28L16 20V28L31 20V28L45 20V42Z"/><path fill="#243f6a" d="M6 32H14V39H6ZM20 32H28V39H20ZM34 32H42V39H34Z"/>',
  medicine:
    '<path fill="#cc4c47" d="M14 14V6H34V14H29V10H19V14Z"/><path fill="#dddfec" d="M2 13H46V40L42 44H6L2 40Z"/><path fill="#fff" d="M2 13H46V24L2 32Z"/><path fill="#f35547" d="M20 17H28V24H35V32H28V39H20V32H13V24H20Z"/>',
  computing:
    '<path fill="#d6ecf5" d="M2 5H46V36H2ZM19 36H29V40H38V44H10V40H19Z"/><path fill="#162d4f" d="M6 9H42V31H6Z"/><path d="M12 14L19 20L12 26M23 26H33" stroke="#69eabf" stroke-width="4" fill="none"/>',
  satellite:
    '<path fill="#39b8f5" d="M1 28L11 18L19 27L9 38ZM29 10L39 1L47 10L37 20Z"/><path d="M12 28L36 9M24 36L33 45" stroke="#c7eafe" stroke-width="4"/><path fill="#fbbb47" d="M11 18L25 5L37 18L22 31Z"/><path fill="#ffebad" d="M11 18L25 5L31 11L16 24Z"/><path fill="#c8e3f8" d="M18 42Q13 18 43 18Z"/><path d="M29 30L38 39" stroke="#fafaff" stroke-width="3"/><circle cx="38" cy="39" r="4" fill="#ff7855"/>',
  fusion:
    '<circle cx="24" cy="24" r="8" fill="#ffdd67"/><g stroke="#81f4ff" fill="none" stroke-width="2.6"><ellipse cx="24" cy="24" rx="22" ry="8"/><ellipse cx="24" cy="24" rx="22" ry="8" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="22" ry="8" transform="rotate(-60 24 24)"/></g>',
  ascend:
    '<circle cx="24" cy="24" r="15" fill="#0e1435" stroke="#f1a3ff" stroke-width="4"/><path d="M8 21Q-12 46 24 29T40 15" stroke="#fbf9ac" stroke-width="4" fill="none"/><path fill="#cbacff" d="M21 10L32 14L24 15L13 22Z"/>',
  shoals:
    '<path fill="#46dded" d="M1 5L11 13L24 5L42 10L47 16L32 24L21 21L11 17L1 25Z"/><path fill="#ffc159" d="M1 32L16 24L36 30L46 24V43L35 36L24 44L11 42Z"/><circle cx="35" cy="14" r="3" fill="#153249"/><circle cx="11" cy="33" r="3" fill="#572632"/>',
  snowfall:
    '<g fill="none" stroke="#c5f7ff" stroke-width="3" stroke-linecap="round"><path d="M24 2V46M17 6L24 12L31 6M17 42L24 36L31 42"/><path d="M5 13L43 35M5 21L14 18L13 10M43 27L34 30L35 38"/><path d="M5 35L43 13M5 27L14 30L13 38M43 21L34 18L35 10"/></g>',
  cultivation:
    '<path fill="#477937" d="M5 39L25 23L44 33L26 45Z"/><path stroke="#94502b" stroke-width="3" d="M21 39L27 8M11 37L9 16M31 37L41 17"/><path fill="#ffd252" d="M25 14L20 6L27 1L31 7ZM24 23L14 18L15 10L24 15L33 8L34 16ZM22 33L13 28L14 21L23 25L32 19L32 27ZM10 30L3 24L4 18L10 21L13 16L14 23ZM35 29L34 20L39 14L39 21L46 18L43 26Z"/>',
  forestry:
    '<path fill="#a55d2e" d="M10 24H15V42H10ZM29 20H34V44H29Z"/><path fill="#13754d" d="M12 5L1 24H5L0 34H25L19 24H23ZM32 1L19 23H24L15 37H47L40 23H44Z"/><path fill="#a4e755" d="M12 5L1 24L12 21ZM32 1L19 23L32 19ZM31 17L15 37L31 31Z"/><path fill="#46bf59" d="M32 1L44 23L32 19ZM31 17L47 37L31 31Z"/>',
  mining:
    '<path fill="#6e7286" d="M1 37L16 11L23 18L30 6L47 38L24 44Z"/><path fill="#bfc9d8" d="M1 37L16 11L12 37ZM12 37L30 6L27 39Z"/><path fill="white" d="M20 23L30 6L39 23L31 19L27 24L26 20Z"/><path fill="#ffac20" d="M5 38L14 28L23 33L16 43Z"/><path fill="#ffed7a" d="M5 38L14 28L16 36L23 33L16 43Z"/>',
  sailing:
    '<path fill="#87472a" d="M2 30L46 27L36 40L12 42Z"/><path fill="#ffc462" d="M2 30L46 27L43 31L7 35Z"/><path fill="#fff7d7" d="M21 3V26L3 27ZM25 8L42 24L25 26Z"/><path fill="#ed6235" d="M25 1L41 4L25 7Z"/><path fill="#54e5fb" d="M1 39L16 41L34 38L47 40L35 44L14 46Z"/>',
  writing:
    '<path fill="#bb6033" d="M2 7L23 11L46 7V39L24 44L2 39Z"/><path fill="#fff8dd" d="M4 5L15 4L24 9L32 4L44 5V34L33 33L24 38L16 33L4 34Z"/><path fill="#f9cc88" d="M24 9L32 4V33L24 38Z"/><path stroke="#70514c" stroke-width="2" d="M8 12L19 15M8 18L19 21M8 24L19 27M29 15L40 11M29 21L40 17M29 27L40 23"/>',
  riding:
    '<path fill="#9c4929" d="M34 3L25 9L15 7L4 28L14 33L23 25L19 44H42L39 20L32 12Z"/><path fill="#eea755" d="M26 9L17 2L17 9L4 28L14 33L25 23L29 15Z"/><path fill="#43283a" d="M29 9L38 11L46 26L37 22Z"/><circle cx="20" cy="16" r="2.8" fill="#222c42"/>',
  lore: '<path fill="#7548cc" d="M24 0L39 19L25 43L9 19Z"/><path fill="#efa7ff" d="M24 0L24 23L9 19Z"/><path fill="#c776fc" d="M24 0L39 19L24 23Z"/><path fill="#fff29a" d="M0 29L6 27L8 21L10 27L16 29L10 31L8 37L6 31ZM32 8L37 6L39 1L41 6L46 8L41 10L39 15L37 10Z"/>',
  masonry:
    '<path fill="#a3b0be" d="M5 6H13V13H20V6H28V13H35V6H43V43H5Z"/><path fill="#e8e6d9" d="M5 6H13V13H20V6H24V42H5Z"/><path fill="#433948" d="M16 44V31Q24 19 32 31V44Z"/><path stroke="#606c81" stroke-width="2" d="M5 18H43M12 18V25M33 18V25M5 25H43"/>',
  math:
    '<path d="M5 9H43M5 24H43M5 39H43" stroke="#ffe18a" stroke-width="3"/><path stroke="#b37337" stroke-width="4" d="M4 3V45M44 3V45"/>' +
    [
      [11, 9],
      [22, 9],
      [36, 9],
      [12, 24],
      [29, 24],
      [38, 24],
      [11, 39],
      [20, 39],
      [29, 39],
    ]
      .map(
        ([x, y], i) =>
          '<circle fill="' +
          ['#f06641', '#ffe071', '#4edcc8'][Math.floor(i / 3)] +
          '" cx="' +
          x +
          '" cy="' +
          y +
          '" r="5"/>',
      )
      .join(''),
  optics:
    '<path fill="#be883d" d="M22 26L12 46L18 46L25 32L32 46H38L27 25Z"/><path fill="#f6c757" d="M3 24L38 5L45 19L7 32Z"/><path fill="#926143" d="M5 28L42 12L45 19L7 32Z"/><ellipse cx="40" cy="12" rx="5" ry="9" transform="rotate(-25 40 12)" fill="#8af7ff" stroke="#ffecaf" stroke-width="3"/>',
  flight:
    '<path fill="#deeafa" d="M20 29L1 26L4 20L23 18L39 3Q47 0 44 9L31 25L30 44L24 47L19 32L10 41L12 35L6 31Z"/><path fill="#6594cb" d="M10 41L44 5L31 25L30 44L24 47L19 32Z"/><path fill="#ef6852" d="M1 26L4 20L10 19L9 27ZM23 41L31 38L30 44L24 47Z"/>',
  electric:
    '<path fill="#ff9329" d="M24 2H40L28 18H43L11 47L20 28H5Z"/><path fill="#fff489" d="M21 2H36L23 18H38L11 47L16 26H3Z"/>',
  orbit:
    '<path fill="#ff9527" d="M12 27L2 45L21 36Z"/><path fill="#ffda57" d="M14 30L7 40L18 34Z"/><path fill="#ef6441" d="M15 19L2 21L16 8L28 9L38 20L40 32L26 46L27 32Z"/><path fill="#e4f8fe" d="M9 26Q28 -1 45 3Q44 23 21 38Z"/><path fill="#8fb6df" d="M15 32L45 3Q44 23 21 38Z"/><circle fill="#158eb9" cx="29" cy="18" r="6" stroke="#445571" stroke-width="2"/>',
}
export function techArt(t) {
  const picture = miniatures[t.id]
  if (picture) return '<svg class="mini" aria-hidden="true" viewBox="0 0 48 48">' + picture + '</svg>'
  return icon(t.icon === 'sun' ? 'burst' : t.icon, 38)
}
