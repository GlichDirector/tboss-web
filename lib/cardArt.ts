// The loyalty card's cartoon drawings, as plain SVG text so the website and the
// wallet pictures (scripts/card-art.ts) are drawn from the same source.
// Nothing typed by a person ever goes in here: only fixed drawings and numbers.

const INK = '#2B1714', OX = '#7A2E2A', IVORY = '#FFF6E6', SUN = '#F2A72E', TEAL = '#1F7A74', CORAL = '#E8694A';
const sw = `stroke="${INK}" stroke-linejoin="round" stroke-linecap="round"`;

// ---------- The camera lady ----------
export const mascot = `
<ellipse cx="80" cy="184" rx="42" ry="5" fill="${INK}" opacity=".18"/>
<g class="m-all">
  <g ${sw} stroke-width="7" fill="none"><path d="M62 150V174"/><path d="M98 150V174"/></g>
  <path d="M44 180c0-9 8-11 22-10v10z" fill="${TEAL}" ${sw} stroke-width="3.5"/><path d="M116 180c0-9-8-11-22-10v10z" fill="${TEAL}" ${sw} stroke-width="3.5"/>
  <g class="m-wave"><path d="M126 116c14 0 22-10 22-26" ${sw} stroke-width="7" fill="none"/><circle cx="148" cy="85" r="8" fill="${IVORY}" ${sw} stroke-width="3.5"/></g>
  <path d="M34 114c-20 6-20 26-2 26" ${sw} stroke-width="7" fill="none"/>
  <rect x="28" y="66" width="104" height="90" rx="20" fill="${IVORY}" ${sw} stroke-width="4"/>
  <path d="M30 88h100v42H30z" fill="${OX}"/>
  <g stroke="#E9B44C" stroke-width="2.5"><path d="M36 88v42M42 88v42M118 88v42M124 88v42"/></g>
  <path d="M28 88h104M28 130h104" ${sw} stroke-width="3.5"/>
  <rect class="m-bulb" x="104" y="72" width="18" height="10" rx="3" fill="#FFE9A8" ${sw} stroke-width="3"/>
  <circle cx="42" cy="77" r="4" fill="${CORAL}" ${sw} stroke-width="3"/>
  <circle cx="80" cy="106" r="32" fill="#E9B44C" ${sw} stroke-width="4"/>
  <circle cx="80" cy="106" r="24" fill="#fff" ${sw} stroke-width="3.5"/>
  <g class="m-eye"><circle cx="80" cy="106" r="14" fill="${TEAL}"/><circle cx="80" cy="106" r="8" fill="${INK}"/><circle cx="85" cy="100" r="4" fill="#fff"/></g>
  <clipPath id="lc-lens"><circle cx="80" cy="106" r="23"/></clipPath><g clip-path="url(#lc-lens)"><g class="m-lid"><rect x="54" y="78" width="52" height="56" fill="#E9B44C"/><path d="M64 106q16 13 32 0" ${sw} stroke-width="4" fill="none"/></g></g>
  <circle cx="42" cy="142" r="5.5" fill="${CORAL}" opacity=".65"/><circle cx="118" cy="142" r="5.5" fill="${CORAL}" opacity=".65"/>
  <path d="M70 140q10 10 20 0" ${sw} stroke-width="3.5" fill="none"/>
  <g class="m-gele">
    <path d="M36 70C10 46 24 14 54 20 58 0 98-4 106 16c30-8 44 30 18 54z" fill="${SUN}" ${sw} stroke-width="4"/>
    <path d="M50 64C36 46 40 30 54 20M66 60C56 38 66 18 82 6M92 60c4-18 8-32 14-44M110 64c12-12 16-24 14-38" ${sw} stroke-width="2.6" fill="none" opacity=".75"/>
    <path d="M32 70c8-20 30-24 48-14 18-10 40-6 48 14-30-10-66-10-96 0z" fill="${TEAL}" ${sw} stroke-width="4"/>
    <path d="M72 56q8-8 16 0-2 9-8 9t-8-9z" fill="${CORAL}" ${sw} stroke-width="3"/>
  </g>
</g>`;

// ---------- Ten little portraits, one per stamp ----------
type Who = { bg: string; skin: string; cloth: string; back?: string; front?: string; face?: string };
const line = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
const people: Who[] = [
  { bg: '#F7B7A3', skin: '#8A5233', cloth: '#1F7A74', front: `<path d="M12 17C5 8 12 1 21 4c5-5 14-3 15 2 7 1 6 9 1 12-7-5-18-5-25-1z" fill="#D9457B" ${line}/><path d="M17 14c0-5 2-8 5-9M29 14c0-4 2-6 5-8" ${line} fill="none" opacity=".7"/>` },
  { bg: '#A9D3C4', skin: '#6E3F28', cloth: '#F2A72E', front: `<path d="M13 15C12 5 18 3 25 4c9-3 14 2 12 7-1 2-3 2-3 4z" fill="#7A2E2A" ${line}/><path d="M16 12h17" stroke="#E9B44C" stroke-width="2"/>` },
  { bg: '#FBE08A', skin: '#7C472C', cloth: '#E8694A', back: `<circle cx="24" cy="17" r="15.5" fill="${INK}"/>`, front: `<path d="M13 15c5-6 17-6 22 0" stroke="#E8694A" stroke-width="3.4" fill="none"/>` },
  { bg: '#C9C2EC', skin: '#9A6040', cloth: '#fff', front: `<path d="M16 12c2-4 6-5 8-5M24 8q5-5 4-1" ${line} fill="none"/>`, face: `<circle cx="24" cy="28" r="3.2" fill="#E8694A" ${line}/>` },
  { bg: '#F5C27A', skin: '#5F3422', cloth: '#F4EBDD', front: `<path d="M13 22c0 18 22 18 22 0-3 6-19 6-22 0z" fill="#F4F0EA" ${line}/><path d="M18 14l4 1M30 14l-4 1" stroke="#F4F0EA" stroke-width="2.2"/><path d="M21 26q3 2 6 0" ${line} fill="none"/>` },
  { bg: '#9CCBE0', skin: '#84502F', cloth: '#D9457B', back: `<path d="M12 18C8 2 40 2 36 18l3 22H9z" fill="${INK}"/>`, front: `<path d="M13 17c3-9 19-9 22 0-4-4-18-4-22 0z" fill="${INK}"/><g fill="#F2A72E"><circle cx="10.500" cy="35" r="2"/><circle cx="37.500" cy="35" r="2"/><circle cx="11" cy="29" r="2"/><circle cx="37" cy="29" r="2"/></g>` },
  { bg: '#F3A9BE', skin: '#8A5233', cloth: '#fff', back: `<path d="M11 14C10 0 38 0 37 14l5 32H6z" fill="#fff" opacity=".9"/>`, front: `<path d="M13 15c4-8 18-8 22 0-6-3-16-3-22 0z" fill="${INK}"/><g fill="#F2A72E"><circle cx="17" cy="9" r="2"/><circle cx="24" cy="7" r="2.500"/><circle cx="31" cy="9" r="2"/></g>` },
  { bg: '#B9D98F', skin: '#6E3F28', cloth: '#26324F', front: `<path d="M24 1l17 7-17 7L7 8z" fill="#26324F" ${line}/><path d="M14 12v4q10 5 20 0v-4" fill="#26324F" ${line}/><path d="M39 9v9" stroke="#F2A72E" stroke-width="2"/>` },
  { bg: '#F6C6A0', skin: '#9A6040', cloth: '#1F7A74', front: `<path d="M9 15c3-3 4-12 15-12s12 9 15 12c-9-3-21-3-30 0z" fill="#E8694A" ${line}/>`, face: `<path d="M15 19h8v4q-4 4-8 0zM25 19h8v4q-4 4-8 0z" fill="${INK}"/><path d="M22 20h4" ${line}/>` },
  { bg: '#E8694A', skin: '#5F3422', cloth: '#7A2E2A', front: `<path d="M13 16L11 4l7 5 6-7 6 7 7-5-2 12z" fill="#F2A72E" ${line}/><circle cx="24" cy="11" r="2" fill="#D9457B"/>`, face: `<path d="M12 37q12 9 24 0" stroke="#E8694A" stroke-width="3.500" stroke-dasharray="1 4.500" stroke-linecap="round" fill="none"/>` },
];
function portrait(i: number) {
  const p = people[i % people.length];
  return `<rect width="48" height="46" fill="${p.bg}"/>${p.back || ''}
<path d="M3 48c0-13 9-16 21-16s21 3 21 16z" fill="${p.cloth}" ${line}/><path d="M20 29h8v6q-4 4-8 0z" fill="${p.skin}"/>
<ellipse cx="24" cy="21" rx="11" ry="12.500" fill="${p.skin}" ${line}/>
<circle cx="19.500" cy="21" r="1.700" fill="${INK}"/><circle cx="28.500" cy="21" r="1.700" fill="${INK}"/><circle cx="16.500" cy="25" r="2" fill="${CORAL}" opacity=".55"/><circle cx="31.500" cy="25" r="2" fill="${CORAL}" opacity=".55"/>
<path d="M20 26q4 4 8 0" ${line} fill="none"/>${p.front || ''}${p.face || ''}`;
}

// One print on the line, in a 60 × 78 box. The peg is at the top.
export function print(i: number, on: boolean) {
  const body = on
    ? `<rect x="3" y="9" width="54" height="64" rx="4" fill="#fff" ${sw} stroke-width="3"/><svg x="6" y="12.500" width="48" height="46">${portrait(i)}</svg><path d="M6 59h48" ${sw} stroke-width="2"/><path d="M25 66l4 4 7-7" stroke="${OX}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<rect x="3" y="9" width="54" height="64" rx="4" fill="${IVORY}" ${sw} stroke-width="3" stroke-dasharray="6 5"/><text x="30" y="50" text-anchor="middle" font-family="Manrope, sans-serif" font-weight="700" font-size="24" fill="${OX}">${i + 1}</text>`;
  return `${body}<rect x="26" y="1" width="8" height="17" rx="2.500" fill="${SUN}" ${sw} stroke-width="2.500"/>`;
}

// ---------- Ibadan's roofs and hills, 400 × 170, sitting on the bottom edge ----------
const house = (x: number, y: number, w: number, h: number, roof: string, wall: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}" ${sw} stroke-width="2.500"/><path d="M${x - 6} ${y}l${w * 0.28 + 6}-${w * 0.36}h${w * 0.44}l${w * 0.28 + 6} ${w * 0.36}z" fill="${roof}" ${sw} stroke-width="2.500"/><rect x="${x + w * 0.2}" y="${y + 8}" width="${w * 0.2}" height="9" fill="${INK}" opacity=".75"/><rect x="${x + w * 0.6}" y="${y + 8}" width="${w * 0.2}" height="9" fill="${INK}" opacity=".75"/>`;
const palm = (x: number, y: number) =>
  `<path d="M${x} ${y}q4-24-2-46" ${sw} stroke-width="5" fill="none"/><g fill="#2F6B4F" ${sw} stroke-width="2"><path d="M${x - 2} ${y - 46}q-20-12-26 8 14-8 26-8z"/><path d="M${x - 2} ${y - 46}q20-12 26 8-14-8-26-8z"/><path d="M${x - 2} ${y - 46}q-14-24-26-12 16 0 26 12z"/><path d="M${x - 2} ${y - 46}q14-24 26-12-16 0-26 12z"/></g>`;
export const town = `
<path d="M0 78q50-46 110-22t120-16 170 26v104H0z" fill="#8FB58A"/>
<path d="M0 104q70-34 150-10t250-12v88H0z" fill="#5E9270"/>
${house(22, 78, 46, 34, '#B4502F', '#F3DDB8')}${house(120, 72, 54, 36, '#9A3F2A', '#E9C9A8')}${house(318, 70, 50, 36, '#B4502F', '#F3DDB8')}${palm(94, 108)}${palm(292, 104)}
${house(62, 94, 50, 36, '#C9683D', '#FBEBCF')}${house(190, 84, 60, 42, '#C9683D', '#FBEBCF')}${house(258, 96, 46, 32, '#9A3F2A', '#F3DDB8')}${house(356, 92, 50, 36, '#9A3F2A', '#FBEBCF')}
<path d="M0 128q100-16 200-4t200-4v50H0z" fill="#F0B65B" ${sw} stroke-width="3"/>`;
export const sun = `<g class="c-rays" stroke="${SUN}" stroke-width="5" stroke-linecap="round"><path d="M40 4v9M40 67v9M4 40h9M67 40h9M14.500 14.500l6.500 6.500M59 59l6.500 6.500M14.500 65.500l6.500-6.500M59 21l6.500-6.500"/></g><circle cx="40" cy="40" r="20" fill="${SUN}" ${sw} stroke-width="3"/>`;
export const cloud = `<path d="M14 34c-14 0-14-17 0-17C16 3 36 2 40 13c12-5 22 4 18 12 8 1 7 9 0 9z" fill="#fff" ${sw} stroke-width="3"/>`;

// ---------- Still picture for phone wallets ----------
// Apple's strip is 375 × 144 and Google's banner is 375 × 122.
export function walletArt(filled: number, size: number, h: 144 | 122) {
  const rows = size > 5 ? 2 : 1;
  const perRow = Math.ceil(size / rows);
  const s = rows === 1 ? (h === 144 ? 0.86 : 0.84) : h === 144 ? 0.79 : 0.68;
  const left = 14, width = 252;
  const step = Math.min(width / perRow, 60);
  const pw = Math.min(s, (step - 3) / 60);
  const prints = Array.from({ length: size }, (_, i) => {
    const r = Math.floor(i / perRow), c = i % perRow;
    const y = rows === 1 ? h * 0.17 : 3 + r * (h / 2 - 2);
    const x = left + (width - step * perRow) / 2 + c * step + (step - 60 * pw) / 2;
    const dip = Math.sin(((c + 0.5) / perRow) * Math.PI) * (rows === 1 ? 8 : 3);
    return `<g transform="translate(${x.toFixed(1)} ${(y + dip).toFixed(1)}) rotate(${[-4, 3, -2, 4, -3][i % 5]} ${(30 * pw).toFixed(1)} 4) scale(${pw.toFixed(3)})">${print(i, i < filled)}</g>`;
  }).join('');
  const lines = Array.from({ length: rows }, (_, r) => {
    const y = (rows === 1 ? h * 0.17 : 3 + r * (h / 2 - 2)) + 4;
    return `<path d="M-4 ${y - 4}Q${left + width / 2} ${y + (rows === 1 ? 18 : 8)} 282 ${y - 2}T380 ${y - 8}" ${sw} stroke-width="2" fill="none"/>`;
  }).join('');
  const m = h / 196;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 375 ${h}" width="1125" height="${h * 3}">
<rect width="375" height="${h}" fill="#FCD9A0"/><g transform="translate(318 -8) scale(.7)">${sun}</g><g transform="translate(120 ${h * 0.3}) scale(.6)">${cloud}</g>
<g transform="translate(-4 ${h - 152}) scale(.96)">${town}</g>${lines}${prints}
<g transform="translate(${370 - 160 * m} ${h - 190 * m}) scale(${m.toFixed(3)})">${mascot.replace(/<clipPath.*<\/g><\/g>/, '')}</g></svg>`;
}
