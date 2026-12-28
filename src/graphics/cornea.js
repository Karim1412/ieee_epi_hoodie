import * as T from '../../vendor/three/three.module.min.js';
import { gl } from './webgl.js';
import { createProjection } from './software-optics.js';
import { smooth, clamp } from '../animation/easing.js';
import { images } from '../config.js';

// Photo-space pupil centre is (832,456), with a 141px aperture in a 500px iris.
// Map the virtual aperture onto that real edge, tapering the displacement to
// zero at the limbus. The moving surface normal bends the fibres slightly.
export function refract(x, y, lens, p) {
  const r = Math.sqrt(x * x + y * y);
  const depth = Math.sqrt(Math.max(0.001, 1 - 0.92 * r * r));
  const bend = 1 - smooth(lens.dilation, 0.95, r);
  const radial = 1 + ((0.282 - lens.dilation) * bend) / Math.max(r, lens.dilation);
  const twist = (1 - depth) * 0.027 * (lens.lightShift - 0.5);
  const u = (x - y * twist) * radial;
  const v = (y + x * twist) * radial;
  p.u = (832 + u * 500) / 1672;
  p.v = (456 + v * 500) / 941;
  p.light = 1 + 0.11 * bend - 0.16 * smooth(0.82, 1.4, r);
  const edge = Math.max(Math.abs(u) / 1.648, Math.abs(v) / 0.9);
  const brow = smooth(-0.1, 0.05, y + x * 0.49 + 0.065 + 0.56 * lens.enter);
  p.alpha = (1 - smooth(0.69, 1, edge)) * (brow + (1 - brow) * lens.enter);
}

export const corneaVertex = /* glsl */ `
  varying vec2 screenUV;
  void main(){
    screenUV=vec2(uv.x,1.-uv.y);
    gl_Position=vec4(position.xy,0.,1.);
  }
`;
export const corneaFragment = /* glsl */ `
  varying vec2 screenUV;
  uniform sampler2D plate;
  uniform vec2 viewport, centre;
  uniform float radius, dilation, roll, hand, reveal, phase, fringe;
  void main(){
    vec2 xy=(screenUV*viewport-centre)/radius;
    xy.x*=hand;
    float c=cos(roll), s=sin(roll);
    vec2 q=mat2(c,-s,s,c)*xy;
    float r=length(q);
    float depth=sqrt(max(.001,1.-.92*r*r));
    float bend=1.-smoothstep(dilation,.95,r);
    float radial=1.+(.282-dilation)*bend/max(r,dilation);
    vec2 spiral=vec2(-q.y,q.x);
    vec2 p=(q+spiral*(1.-depth)*.027*(phase-.5))*radial;
    vec2 tex=(vec2(832.,456.)+500.*p)/vec2(1672.,941.);
    tex.y=1.-tex.y;
    float edge=max(abs(p.x)/1.648,abs(p.y)/.90);
    float brow=smoothstep(-.1,.05,q.y+q.x*.49+.065+.56*reveal);
    float alpha=(1.-smoothstep(.69,1.,edge))*mix(brow,1.,reveal);
    vec2 motion=vec2(q.x,-q.y)*vec2(.003,.005)*fringe;
    vec3 colour=texture2D(plate,tex).rgb;
    colour.r=mix(colour.r,texture2D(plate,tex-motion).r,.63);
    colour.b=mix(colour.b,texture2D(plate,tex+motion).b,.63);
    colour*=1.+.11*bend-.16*smoothstep(.82,1.4,r);
    // Fresnel reflection of the moving softbox in the clear front surface.
    vec3 normal=normalize(vec3(q*.96,depth));
    vec3 bounce=reflect(vec3(0.,0.,-1.),normal);
    vec3 softbox=normalize(vec3(-.76+phase*.94,-.72,.62));
    float catchlight=pow(max(0.,dot(bounce,softbox)),64.);
    colour+=vec3(.54,.84,1.)*catchlight*.23*(1.-smoothstep(.4,.82,r));
    gl_FragColor=vec4(colour,alpha);
  }
`;

function softwareLens(canvas, source) {
  const surface = createProjection(canvas, source, 1230);
  return {
    software: true,
    resize: surface.resize,
    render(lens, w, h) {
      const c = Math.cos(lens.roll),
        s = Math.sin(lens.roll);
      surface.draw((u, v, p) => {
        const a = ((u * w - lens.cx) * lens.sign) / lens.radius,
          b = (v * h - lens.cy) / lens.radius;
        refract(a * c + b * s, b * c - a * s, lens, p);
      });
    },
  };
}
function makeLens(canvas, source) {
  const renderer = gl(canvas, false);
  if (!renderer) return softwareLens(canvas, source);
  const texture = new T.Texture(source);
  texture.needsUpdate = true;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const scene = new T.Scene();
  const u = {
    plate: { value: texture },
    viewport: { value: new T.Vector2() },
    centre: { value: new T.Vector2() },
    radius: { value: 1 },
    dilation: { value: 0.28 },
    roll: { value: 0 },
    hand: { value: 1 },
    reveal: { value: 0 },
    phase: { value: 0 },
    fringe: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: corneaVertex,
    fragmentShader: corneaFragment,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  scene.add(plane);
  return {
    resize(w, h) {
      const ratio = Math.min(devicePixelRatio || 1, 1.55, 2112 / Math.max(w, h));
      renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
      u.viewport.value.set(w, h);
    },
    render(lens) {
      u.centre.value.set(lens.cx, lens.cy);
      u.radius.value = lens.radius;
      u.dilation.value = lens.dilation;
      u.roll.value = lens.roll;
      u.hand.value = lens.sign;
      u.reveal.value = lens.enter;
      u.phase.value = lens.lightShift;
      u.fringe.value = lens.fringe;
      renderer.render(scene, camera);
    },
  };
}

// A separate specular layer moves across the dome at a different speed from the
// pigment. Sample the same mountain seen behind the eagle, including on CPU.
function makeReflection(image) {
  const stamp = document.createElement('canvas');
  stamp.width = 640;
  stamp.height = 300;
  const c = stamp.getContext('2d');
  const w = image.naturalWidth,
    h = image.naturalHeight;
  for (let i = 0; i < 320; i++) {
    const u = ((i + 0.5) / 320) * 2 - 1;
    const start = 0.5 + Math.asin(u) * 0.29;
    const bend = 66 * u * u;
    c.drawImage(
      image,
      start * w,
      0.15 * h,
      Math.max(2, w / 280),
      0.63 * h,
      i * 2,
      bend,
      2,
      300 - bend,
    );
  }
  c.globalCompositeOperation = 'destination-in';
  c.translate(320, 150);
  c.scale(320, 150);
  const fade = c.createRadialGradient(0, 0, 0.27, 0, 0, 0.998);
  fade.addColorStop(0, 'white');
  fade.addColorStop(1, 'transparent');
  c.fillStyle = fade;
  c.fillRect(-1, -1, 2, 2);
  return stamp;
}

function specular(ctx, lens, t, reflection) {
  const { cx, cy, radius: r, sign, roll, lightShift: shift, dilation } = lens;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r * sign, r);
  ctx.rotate(roll);
  ctx.globalCompositeOperation = 'screen';
  const angle = shift - 0.5;
  if (reflection) {
    ctx.globalAlpha = 0.27 * lens.enter * (1 - smooth(2.03, 2.79, t));
    ctx.drawImage(reflection, -0.62 + angle * 0.21, -0.42 + angle * 0.09, 1.21, 0.62);
  }
  const glint = (x, y, size, intensity) => {
    ctx.globalAlpha = clamp(intensity);
    const glow = ctx.createRadialGradient(x, y, 0.0001, x, y, size);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.085, '#c0efffc4');
    glow.addColorStop(0.28, '#66ccff65');
    glow.addColorStop(1, '#459aff00');
    ctx.fillStyle = glow;
    ctx.fillRect(x - size, y - size, 2 * size, 2 * size);
  };
  const sweep = smooth(0.95, 1.77, t) * (1 - smooth(1.85, 2.54, t));
  glint(-0.31 + angle * 0.18, -0.448 + angle * 0.14, 0.21, 0.6 * sweep);
  glint(-0.211 + angle * 0.24, -0.325 + angle * 0.13, 0.045, 0.72 * sweep);
  glint(0.44 - angle * 0.24, 0.355 - angle * 0.09, 0.145, 0.26 * sweep);
  const rush = smooth(2.16, 2.93, t) * (1 - smooth(3.11, 3.6, t));
  if (rush > 0) {
    // Faint depth streaks radiate from the rim at staggered distances.
    ctx.globalAlpha = 0.31 * rush;
    ctx.strokeStyle = '#aceaff';
    ctx.lineWidth = 0.0009;
    ctx.beginPath();
    for (let i = 0; i < 174; i++) {
      const a = i * 2.39996 + 0.011 * t;
      const z = (i * 0.618034 + t * 0.71) % 1;
      const d = dilation + 0.003 + z * z * 0.278;
      ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      ctx.lineTo(Math.cos(a + 0.002) * (d + 0.041 * z), Math.sin(a + 0.002) * (d + 0.041 * z));
    }
    ctx.stroke();
    const rim = ctx.createRadialGradient(0, 0, dilation * 0.87, 0, 0, dilation * 1.17);
    rim.addColorStop(0, '#75d9ff00');
    rim.addColorStop(0.43, '#9cddff');
    rim.addColorStop(0.52, 'white');
    rim.addColorStop(1, '#77bdff00');
    ctx.globalAlpha = 0.23 * rush;
    ctx.fillStyle = rim;
    ctx.fillRect(-0.5, -0.5, 1, 1);
  }
  ctx.restore();
}

export function createCornea(canvas, highlights, source) {
  const ridge = new Image();
  let reflection,
    scene,
    w,
    h,
    compact = false;
  ridge.src = images.ridge;
  ridge
    .decode()
    .then(() => {
      reflection = makeReflection(ridge);
    })
    .catch(() => {});
  const ctx = highlights.getContext('2d');
  function resize(width, height) {
    w = width;
    h = height;
    if (!scene) return;
    scene.resize(w, h, compact ? 760 : undefined);
    const ratio = Math.min(1.35, devicePixelRatio || 1, 1600 / Math.max(w, h));
    highlights.width = Math.round(w * ratio);
    highlights.height = Math.round(h * ratio);
    ctx.setTransform(highlights.width / w, 0, 0, highlights.height / h, 0, 0);
  }
  function prepare() {
    if (!scene && source.naturalWidth) {
      scene = makeLens(canvas, source);
      resize(w, h);
    }
  }
  function draw(lens, t, constrained = false) {
    prepare();
    if (!scene) return;
    if (scene.software && compact !== constrained) {
      compact = constrained;
      scene.resize(w, h, compact ? 760 : undefined);
    }
    scene.render(lens, w, h);
    ctx.clearRect(0, 0, w, h);
    specular(ctx, lens, t, reflection);
  }
  return { resize, draw, prepare };
}
