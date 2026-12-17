// Redraws the wallet pictures after lib/cardArt.ts changes: npm run card-art
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { walletArt } from '../lib/cardArt.ts';

const dir = 'public/wallet/art';
mkdirSync(dir, { recursive: true });
const opts = { palette: true, colours: 96, effort: 10, dither: 0 };
for (let size = 3; size <= 10; size++) {
  for (let on = 0; on <= size; on++) {
    const strip = Buffer.from(walletArt(on, size, 144));
    await sharp(strip).png(opts).toFile(`${dir}/strip-${size}-${on}@3x.png`);
    await sharp(strip).resize(750).png(opts).toFile(`${dir}/strip-${size}-${on}@2x.png`);
    await sharp(Buffer.from(walletArt(on, size, 122))).png(opts).toFile(`${dir}/hero-${size}-${on}.png`);
  }
}
