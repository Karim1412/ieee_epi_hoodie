// Inverse texture projection for machines without WebGL. The expensive optical
// equations run on a small lattice. Bilinear interpolation fills the pixels
// between samples, avoiding both cracks in the mesh and whole-frame readback.
export function createProjection(canvas, source, budget) {
  const sw = source.naturalWidth,
    sh = source.naturalHeight;
  const pixels = document.createElement('canvas');
  pixels.width = sw;
  pixels.height = sh;
  const reader = pixels.getContext('2d');
  reader.drawImage(source, 0, 0);
  const input = reader.getImageData(0, 0, sw, sh).data;
  pixels.width = pixels.height = 1;
  const ctx = canvas.getContext('2d');
  let width, height, output, points, stride;
  const spacing = 6;
  function resize(w, h, limit = budget) {
    const density = Math.min(devicePixelRatio || 1, Math.min(limit, budget) / Math.max(w, h, 1));
    width = canvas.width = Math.max(1, Math.round(w * density));
    height = canvas.height = Math.max(1, Math.round(h * density));
    output = ctx.createImageData(width, height);
    stride = (Math.ceil(width / spacing) + 1) * 4;
    points = new Float32Array(stride * (Math.ceil(height / spacing) + 1));
  }
  const sample = { u: 0, v: 0, light: 1, alpha: 1 };
  function draw(project) {
    const dest = output.data;
    let p = 0;
    for (let j = 0; j <= Math.ceil(height / spacing); j++) {
      for (let i = 0; i <= Math.ceil(width / spacing); i++) {
        project((i * spacing + 0.5) / width, (j * spacing + 0.5) / height, sample);
        points[p++] = sample.u * sw - 0.5;
        points[p++] = sample.v * sh - 0.5;
        points[p++] = sample.light;
        points[p++] = sample.alpha;
      }
    }
    const row = new Float32Array(stride);
    for (let y = 0, m = 0; y < height; y++) {
      const a = ((y / spacing) | 0) * stride;
      const fy = (y % spacing) / spacing;
      for (let j = 0; j < stride; j++)
        row[j] = points[a + j] + fy * (points[a + j + stride] - points[a + j]);
      for (let x = 0, k = 0; x < width; x += spacing, k += 4) {
        let u = row[k],
          v = row[k + 1],
          brightness = row[k + 2],
          opacity = row[k + 3];
        const end = Math.min(width, x + spacing);
        if (opacity <= 0 && row[k + 7] <= 0) {
          for (let xx = x; xx < end; xx++, m += 4) dest[m + 3] = 0;
          continue;
        }
        const du = (row[k + 4] - u) / spacing,
          dv = (row[k + 5] - v) / spacing;
        const dl = (row[k + 6] - brightness) / spacing,
          da = (row[k + 7] - opacity) / spacing;
        for (
          let xx = x;
          xx < end;
          xx++, m += 4, u += du, v += dv, brightness += dl, opacity += da
        ) {
          if (u < 0 || v < 0 || u >= sw - 1 || v >= sh - 1) {
            dest[m + 3] = 0;
            continue;
          }
          const i = ((v | 0) * sw + (u | 0)) * 4;
          const b = i + sw * 4;
          const dx = u - (u | 0),
            dy = v - (v | 0);
          const bl = (1 - dx) * dy,
            br = dx * dy,
            tl = 1 - dx - bl,
            tr = dx - br;
          for (let ch = 0; ch < 4; ch++) {
            const value =
              input[i + ch] * tl +
              input[i + 4 + ch] * tr +
              input[b + ch] * bl +
              input[b + 4 + ch] * br;
            dest[m + ch] = value * (ch === 3 ? opacity : brightness);
          }
        }
      }
    }
    ctx.putImageData(output, 0, 0);
  }
  return { resize, draw };
}
