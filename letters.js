const letters = (() => {
  const cols = 8,
    rows = 32,
    width = 256,
    height = 64;

  function atlas(entries, type, extras = []) {
    const canvas = document.createElement("canvas");
    canvas.width = cols * width;
    canvas.height = rows * height;
    const pen = canvas.getContext("2d", { willReadFrequently: true });
    pen.fillStyle = pen.strokeStyle = "#fff";
    pen.textAlign = "left";
    pen.lineWidth = 2.6;
    pen.lineJoin = "round";
    pen.font = type(52);
    const aspects = [];
    [...entries.map((entry) => entry[2]), ...extras].forEach((text, i) => {
      const m = pen.measureText(text);
      const left = m.actualBoundingBoxLeft,
        right = m.actualBoundingBoxRight;
      const up = m.actualBoundingBoxAscent,
        down = m.actualBoundingBoxDescent;
      pen.save();
      pen.translate(((i % cols) + 0.5) * width, (Math.floor(i / cols) + 0.5) * height);
      const across = (width - 24) / (left + right);
      const tall = Math.min(1.35, (height - 13) / (up + down));
      aspects.push((width / height) * (tall / across));
      pen.scale(across, tall);
      pen.strokeText(text, (left - right) / 2, (up - down) / 2);
      pen.fillText(text, (left - right) / 2, (up - down) / 2);
      pen.restore();
    });
    return { canvas, cols, rows, count: entries.length, aspects };
  }
  return { atlas };
})();
