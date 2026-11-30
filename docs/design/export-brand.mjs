import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { join } from 'node:path';

const root = 'docs/design';
const master = await readFile(join(root, 'assets/logos/threshold.svg'), 'utf8');
const key = master.slice(master.indexOf('<g '), master.lastIndexOf('</svg>'));
const tokens = JSON.parse(await readFile(join(root, 'tokens.json'), 'utf8'));
const font = await readFile('src/components/doors/assets/fraunces-latin.woff2');
const fontStyle =
  '<style>@font-face{font-family:Sign;src:url(data:font/woff2;base64,' +
  font.toString('base64') +
  ')}text{font-family:Sign,Georgia,serif}</style>';
const svg = (width, height, art) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="' +
  width +
  '" height="' +
  height +
  '" viewBox="0 0 ' +
  width +
  ' ' +
  height +
  '">' +
  art +
  '</svg>';
function symbol(color) {
  return key.replace('#21483e', color);
}
const compactKey = symbol('#ebc878');
const stamp = svg(
  80,
  80,
  '<rect x="1" y="1" width="78" height="78" rx="18" fill="#21483e"/>' + compactKey,
);
await writeFile(join(root, 'assets/logos/threshold-small.svg'), stamp);
await writeFile('public/favicon.svg', stamp);
await writeFile('public/brand/threshold.svg', master);
await writeFile('public/brand/room-key.svg', master); // Keep the original download URL working.
for (const [name, color] of [
  ['spruce', '#21483e'],
  ['cream', '#fffaee'],
]) {
  const art =
    symbol(color) +
    '<g fill="' +
    color +
    '"><text x="82" y="38" font-size="32" font-weight="600">Hassan’s</text><text x="82" y="64" font-size="25">Digital Space</text></g>';
  await writeFile(
    join(root, 'assets/logos/lockup-' + name + '.svg'),
    svg(244, 80, fontStyle + art),
  );
}

// The print is built from three cut-paper hills, a rising sun and four arched doors.
const hillside = `<defs><clipPath id="print"><rect width="440" height="360" rx="158" ry="158"/></clipPath>
<pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><path d="M0 0v9" stroke="#f4efdf" stroke-width="1" opacity=".46"/></pattern></defs>
<g clip-path="url(#print)"><rect width="440" height="360" fill="#cadccf"/><circle cx="280" cy="91" r="45" fill="#edc571"/>
<path d="M-30 196Q78 68 177 147T476 110V360H0Z" fill="#7e9d88"/><path d="M-20 187Q116 113 244 192T475 119V360H0Z" fill="#49735f"/>
<path d="M-30 225Q182 107 463 226V360H0Z" fill="#23483d"/><path d="M-30 225Q182 107 463 226V360H0Z" fill="url(#hatch)"/>
<path d="M235 231q-48 31-18 54t-27 75h78q34-48-8-71t-10-58z" fill="#d8bd85"/>
<g stroke="#203931" stroke-width="4"><path d="M53 226v-53a22 22 0 0 1 44 0v53z" fill="#ecd9b5"/><path d="M125 218v-64h45v64z" fill="#ad6948"/><path d="M210 237v-67a27 27 0 0 1 54 0v67z" fill="#ebc878"/><path d="M328 238v-53a23 23 0 0 1 46 0v53z" fill="#a7c7b4"/></g>
<path d="M221 236v-61a15 15 0 0 1 30 0v61z" fill="#315543"/><g fill="#e7cf96"><circle cx="244" cy="202" r="3"/><circle cx="90" cy="199" r="3"/><circle cx="161" cy="184" r="3"/><circle cx="366" cy="207" r="3"/></g>
<g fill="none" stroke="#315543" stroke-width="3" stroke-linecap="round"><path d="m93 87 9 3 8-5m13-11 8 3 7-5m200 49 7 2 6-4"/></g></g>`;
await writeFile(join(root, 'assets/logos/door-print.svg'), svg(440, 360, hillside));
function card(w, h) {
  const wide = w / h > 1.35,
    scale = wide ? Math.min(w / 1200, h / 570) : w / 850;
  const cx = wide ? 60 : 58,
    cy = wide ? Math.round(h / scale / 2) - 100 : 70;
  const printX = wide ? w / scale - 462 : 185,
    printY = wide ? h / scale / 2 - 180 : Math.max(cy + 290, (h / scale) * 0.52 - 60);
  return svg(
    w,
    h,
    fontStyle +
      `<rect width="100%" height="100%" fill="#f5f0e2"/><rect x="15" y="15" width="${w - 30}" height="${h - 30}" rx="6" fill="none" stroke="#9aa897"/><g transform="scale(${scale})"><g transform="translate(${cx} ${cy - 50}) scale(.72)">${symbol('#21483e')}</g><g fill="#203931"><text x="${cx}" y="${cy + 110}" font-size="93" font-weight="600">Hassan’s</text><text x="${cx}" y="${cy + 208}" font-size="91" letter-spacing="-4">Digital Space</text></g><g transform="translate(${printX} ${printY})">${hillside}</g></g>`,
  );
}
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
async function raster(art, path, width, height) {
  await page.setViewportSize({ width, height });
  await page.setContent(
    '<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + art,
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path });
}
try {
  for (const n of [16, 32, 192, 512, 180, 400]) {
    await raster(
      stamp,
      n === 180
        ? 'public/apple-touch-icon.png'
        : n === 400
          ? join(root, 'assets/social/avatar.png')
          : 'public/favicon-' + n + '.png',
      n,
      n,
    );
  }
  const iconSizes = [16, 32, 48];
  const images = [];
  for (const size of iconSizes) {
    await page.setViewportSize({width:size,height:size});
    await page.setContent('<style>*{margin:0}svg{width:100vw;height:100vh}</style>'+stamp);
    images.push(await page.screenshot());
  }
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(images.length,4);
  let offset = header.length;
  images.forEach((image,i) => {
    const entry = 6 + i * 16;
    header[entry] = header[entry+1] = iconSizes[i];
    header.writeUInt16LE(1,entry+4);
    header.writeUInt16LE(32,entry+6);
    header.writeUInt32LE(image.length,entry+8);
    header.writeUInt32LE(offset,entry+12);
    offset += image.length;
  });
  await writeFile('public/favicon.ico',Buffer.concat([header,...images]));
  for (const [name, w, h] of [
    ['link-card', 1200, 630],
    ['profile-banner', 1500, 500],
    ['square', 1080, 1080],
    ['story', 1080, 1920],
  ]) {
    const art = card(w, h);
    await writeFile(join(root, 'assets/social/' + name + '.svg'), art);
    await raster(art, join(root, 'assets/social/' + name + '.png'), w, h);
  }
  await writeFile(
    'public/brand/link-card.png',
    await readFile(join(root, 'assets/social/link-card.png')),
  );
  const swatches = Object.entries(tokens.colors)
    .map(([name, color], i) => {
      const x = 56 + (i % 6) * 180,
        y = 540 + Math.floor(i / 6) * 110;
      return `<path d="M${x} ${y + 5}q55-7 154-4l-4 33q-81 6-152 0z" fill="${color}" stroke="#89988a"/><text x="${x}" y="${y + 62}" font-size="19">${name}</text><text x="${x}" y="${y + 84}" font-size="14">${color}</text>`;
    })
    .join('');
  const board = svg(
    1200,
    825,
    fontStyle +
      '<rect width="1200" height="825" fill="#f5f0e2"/>' +
      card(1200, 500) +
      '<g fill="#203931">' +
      swatches +
      '</g>',
  );
  await mkdir(join(root, 'proofs'), { recursive: true });
  await raster(board, join(root, 'proofs/identity-board.png'), 1200, 825);
} finally {
  await browser.close();
}
