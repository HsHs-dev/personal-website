import { STAGE } from './stage';

/** What is behind the hall's wall, in chalk: the small programs that keep what visitors leave, and the one database they share. The wires end at its boxes (WIRES in takeApart.ts). */
export function backstage() {
  const canvas = document.createElement('canvas');
  canvas.width = STAGE.width; canvas.height = STAGE.height;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const HAND = '44px Sriracha', PRINT = "500 28px 'Bricolage Grotesque Variable'", CHALK = '#f3e6c8', DUST = '#d8d0b6', GUEST = '#ffd27a', LETTER = '#9fe3c4';
  c.fillStyle = 'rgb(24 34 31 / .86)'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.textAlign = 'center';
  const write = (words: string, x: number, y: number, font: string, colour: string) => { c.font = font; c.fillStyle = colour; c.fillText(words, x, y); };
  const box = (y: number, name: string, does: string, colour: string) => { c.strokeStyle = colour; c.beginPath(); c.roundRect(510, y, 430, 170, 16); c.stroke(); write(name, 725, y + 79, HAND, CHALK); write(does, 725, y + 125, PRINT, DUST); };
  box(170, 'Guest book program', 'checks a page, then keeps it', GUEST);
  box(450, 'Letterbox program', 'keeps a letter, emails me', LETTER);
  // The database, a drum, with its tables.
  c.strokeStyle = CHALK; c.beginPath();
  c.ellipse(210, 230, 160, 40, 0, 0, Math.PI * 2); c.moveTo(50, 230); c.lineTo(50, 580); c.ellipse(210, 580, 160, 40, 0, Math.PI, 0, true); c.lineTo(370, 230); c.stroke();
  write('One database', 210, 334, HAND, CHALK);
  ['pages', 'stamps', 'bells', 'messages'].forEach((table, i) => write(table, 210, 390 + i * 44, PRINT, DUST));
  const arrow = (x0: number, y0: number, x1: number, y1: number, colour: string) => {
    const angle = Math.atan2(y1 - y0, x1 - x0);
    c.strokeStyle = colour; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
    for (const turn of [-0.45, 0.45]) { c.moveTo(x1, y1); c.lineTo(x1 - 24 * Math.cos(angle + turn), y1 - 24 * Math.sin(angle + turn)); }
    c.stroke();
  };
  arrow(500, 262, 386, 330, GUEST); arrow(500, 528, 386, 480, LETTER);
  return canvas;
}
