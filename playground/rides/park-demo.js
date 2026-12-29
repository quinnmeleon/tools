'use strict';

// An original, silent scene drawn on a blank canvas. No media input is required.
const ParkDemo = (() => {
  const width = 320;
  const height = 180;
  const name = '池边的小灯';
  let pending;

  function canvas() {
    const plate = document.createElement('canvas');
    plate.width = width;
    plate.height = height;
    return plate;
  }

  function paint(plate, time) {
    const ctx = plate.getContext('2d');
    function tile(color, x, y, w, h) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    tile('#567887', 0, 0, width, height);
    tile('#9b8698', 0, 52, width, 43);
    tile('#bd8e91', 0, 83, width, 22);
    tile('#788b59', 0, 96, width, 22);
    tile('#335b59', 0, 113, width, 67);
    tile('#233f45', 0, 147, width, 33);
    tile('#f0d49b', 244, 17, 25, 15);
    tile('#f0d49b', 248, 13, 17, 23);
    for (const [x, y] of [[25,18],[53,33],[110,22],[148,15],[195,40],[270,61],[283,12]]) {
      tile('#f5dfab', x, y, 2, 2);
    }
    tile('#384f4b', 32, 40, 48, 32);
    tile('#384f4b', 52, 28, 44, 27);
    tile('#384f4b', 79, 39, 39, 18);
    tile('#5a4b52', 54, 61, 18, 57);
    tile('#7a605c', 66, 70, 5, 40);
    tile('#63734e', 34, 105, 63, 18);
    for (let i = 0; i < 9; i++) {
      const x = 13 + i * 34;
      const y = 124 + (i * 19 % 48);
      tile('#648a7c', x, y, 18, 2);
      tile('#799580', x + 5, y + 2, 8, 2);
    }

    const phase = time * Math.PI / 1.65;
    const x = Math.round(173 + 94 * Math.sin(phase));
    const y = Math.round(106 - 39 * Math.cos(phase));
    tile('#d7a17f', x - 2, y + 23, 18, 2);
    tile('#b28872', x + 6, y + 27, 14, 2);
    tile('#3d4351', x - 13, y - 4, 26, 18);
    tile('#514e52', x - 9, y - 9, 18, 26);
    tile('#d17f7c', x - 10, y - 3, 20, 16);
    tile('#f3cc84', x - 6, y, 12, 10);
    tile('#ffeeaa', x - 4, y + 1, 5, 6);
    tile('#f0b999', x - 2, y - 12, 4, 5);
  }

  function poster() {
    const plate = canvas();
    paint(plate, 0.65);
    return plate.toDataURL('image/png');
  }

  async function encode() {
    const plate = canvas();
    const recorder = Film(plate);
    for (let i = 0; i < 80; i++) {
      paint(plate, i / recorder.FPS);
      await recorder.snap(0, true);
    }
    return recorder.make(recorder.take());
  }

  async function file() {
    if (!pending) pending = encode().catch(error => { pending = null; throw error; });
    const { blob, ext } = await pending;
    if (!blob?.size) throw Error('The demo has no frames');
    return new File([blob], name + ' · 示例.' + ext, { type: blob.type });
  }

  return { file, name, poster };
})();
