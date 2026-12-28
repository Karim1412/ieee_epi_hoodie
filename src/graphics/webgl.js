import * as T from '../../vendor/three/three.module.min.js';
// A null renderer signals that this browser needs the software path.
export function gl(canvas, antialias = true) {
  try {
    const context = canvas.getContext('webgl2', {
      alpha: true,
      antialias,
      depth: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      premultipliedAlpha: true,
    });
    if (!context) return null;
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, context, antialias });
    renderer.setClearColor(0, 0);
    return renderer;
  } catch {
    return null;
  }
}
