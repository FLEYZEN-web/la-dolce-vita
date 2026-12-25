/**
 * GLSL for the culinary effects. Every pass works in plate space: (0,0) is the top left corner of
 * the dish photograph, (1,1) the bottom right one, y pointing down.
 */

export const VERT = `#version 300 es
in vec2 aPos;
uniform vec4 uRect;
out vec2 vUv;
out vec2 vP;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vP = uRect.xy + vec2(vUv.x, 1.0 - vUv.y) * uRect.zw;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

/**
 * Liquid film. R: height, GB: slope. A pour adds a soft capsule between two contact points; the
 * film then levels out for a moment and sets with a visible contact angle.
 * Molten cheese uses the same film, but is redrawn from live strands instead of accumulating.
 */
export const LIQUID = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vP;
out vec4 o;
uniform sampler2D uPrev;
uniform vec2 uPx;
uniform vec4 uSeg;
uniform float uRadius, uAmount, uSpread, uKeep;
uniform int uStrands;
uniform vec4 uEnds[6];
uniform vec4 uShape[6];

uniform float uDust, uDustTurn;
uniform vec4 uDustAt;
${NOISE}
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0.0, 1.0);
  return length(pa - ba * t);
}

void main() {
  float h = texture(uPrev, vUv).r;
  float l = texture(uPrev, vUv - vec2(uPx.x, 0)).r, r = texture(uPrev, vUv + vec2(uPx.x, 0)).r;
  float d = texture(uPrev, vUv - vec2(0, uPx.y)).r, u = texture(uPrev, vUv + vec2(0, uPx.y)).r;
  float ld = texture(uPrev, vUv - uPx).r, ru = texture(uPrev, vUv + uPx).r;
  float lu = texture(uPrev, vUv + vec2(-uPx.x, uPx.y)).r, rd = texture(uPrev, vUv + vec2(uPx.x, -uPx.y)).r;
  vec2 slope = vec2((r - l) * 2.0 + ru + rd - lu - ld, (d - u) * 2.0 + ld + rd - lu - ru) / 8.0;

  float lap = (l + r + d + u) * 0.2 + (ld + ru + lu + rd) * 0.05 - h;
  h += lap * uSpread;
  h *= uKeep;

  if (uAmount > 0.0) {
    float s = seg(vP, uSeg.xy, uSeg.zw) / uRadius;
    h += uAmount * exp(-s * s);
    h = h > 1.0 ? 1.0 + (h - 1.0) * 0.86 : h;
  }

  float cheese = 0.0;
  // How far the cheese has let go of the pizza: 0 where it is still part of it.
  float free = uStrands > 0 ? texture(uPrev, vUv).a : 1.0;
  float top = 0.05;
  for (int i = 0; i < uStrands; i++) {
    vec2 a = uEnds[i].xy, b = uEnds[i].zw;
    vec4 k = uShape[i];
    vec2 mid = (a + b) * 0.5 + vec2(k.x, k.y);
    float reach = 0.5 * (1.0 - k.w);
    vec2 prev = a;
    float web = 0.0;
    for (int j = 1; j <= 12; j++) {
      float t = float(j) / 12.0;
      vec2 c = mix(mix(a, mid, t), mix(mid, b, t), t);
      float m = t - 0.0417;
      if (m < reach || m > 1.0 - reach) {
        float e = abs(2.0 * m - 1.0);
        // Broad and fused where it leaves the pizza, a thread by the time it reaches the hand.
        float root = (1.0 - m) * (1.0 - m);
        float w = k.z * (0.30 + 2.3 * root * root + 0.25 * e * e * m) * (1.0 - 0.6 * k.w);
        float s = seg(vP, prev, c) / max(w, 1e-4);
        float here = exp(-s * s) * mix(0.55, 0.9, e * e);
        web = max(web, here);
        if (here > top) {
          top = here;
          free = smoothstep(0.0, 0.26, m + 0.05 * sin(float(i) * 2.4));
        }
      }
      prev = c;
    }
    cheese = cheese + web * (1.0 - 0.55 * cheese);
  }
  cheese = min(cheese, 1.15);
  h = max(h, cheese);

  if (uDust > 0.0) {
    vec2 q = vP - uDustAt.xy;
    float s = sin(uDustTurn), c = cos(uDustTurn);
    q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y) / uDustAt.zw;
    float reach = 1.0 - smoothstep(0.35, 1.0, length(q));
    // Sugar catches unevenly, in drifts.
    float drift = 0.35 + 0.95 * vnoise(vP * 34.0) * vnoise(vP * 11.0 + 5.0) * 2.0;
    float grain = hash(floor(vUv / uPx) + 0.5);
    float need = 1.0 - 0.40 * uDust * reach * drift;
    if (grain > need) h = max(h, 0.12 + 0.30 * hash(floor(vUv / uPx) + 17.0));
  }
  o = vec4(h, slope, free);
}`;

/** Steam as an advected density field: buoyancy, curl noise and the guest's own hand. */
export const STEAM = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vP;
out vec4 o;
uniform sampler2D uPrev;
uniform vec4 uRect;
uniform vec3 uSource;
uniform vec4 uHand;
uniform float uTime, uDt, uRate, uPuff;
${NOISE}
float psi(vec2 p) {
  return vnoise(p * 3.1 + vec2(3.7, uTime * 0.23)) * 0.52
       + vnoise(p * 7.3 + vec2(uTime * 0.11, uTime * 0.46)) * 0.17
       + vnoise(p * 15.0 + vec2(-uTime * 0.2, uTime * 0.8)) * 0.045;
}
void main() {
  float e = 0.012;
  vec2 curl = vec2(psi(vP + vec2(0, e)) - psi(vP - vec2(0, e)),
                   psi(vP - vec2(e, 0)) - psi(vP + vec2(e, 0))) / (2.0 * e);
  float rise = clamp((uSource.y + 0.10 - vP.y) * 2.2, 0.0, 1.0);
  vec2 vel = vec2(0.0, -0.105 - 0.075 * rise) * (1.0 + uPuff * 0.7) + curl * (0.034 + 0.052 * rise);
  vec2 toHand = vP - uHand.xy;
  vel += uHand.zw * exp(-dot(toHand, toHand) / 0.014);

  vec2 from = vP - vel * uDt;
  vec2 uv = vec2((from.x - uRect.x) / uRect.z, 1.0 - (from.y - uRect.y) / uRect.w);
  float dens = texture(uPrev, uv).r;

  vec2 q = (vP - uSource.xy) / vec2(uSource.z, uSource.z * 0.62);
  float spot = vnoise(vP * 8.5 + vec2(uTime * 0.13, -uTime * 0.31));
  float emit = exp(-dot(q, q) * 1.9) * smoothstep(0.44, 0.86, spot);
  float height = clamp((uSource.y - vP.y) / 0.85, 0.0, 1.0);
  dens *= exp(-uDt * (0.42 + 1.25 * height * height));
  dens += emit * uDt * uRate * (1.0 + 2.4 * uPuff);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.10), vUv) * smoothstep(vec2(0.0), vec2(0.10), 1.0 - vUv);
  o = vec4(dens * mix(0.90, 1.0, edge.x * edge.y), 0, 0, 1);
}`;

/** Final image. Only the pixels an effect touches are drawn; the photograph stays an <img> below. */
export const COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vP;
out vec4 o;
uniform sampler2D uDish, uLiquid, uSteam;
uniform vec2 uLight;
uniform float uTime;
uniform bool uHasLiquid, uHasSteam, uHasDrink, uHasCheese;
uniform vec3 uTint, uAlbedo;
uniform float uBody, uGloss;
uniform vec4 uStream;
uniform float uStreamW, uPixel;
uniform vec4 uGlass;
uniform vec4 uDrink;
uniform float uFalling, uDustTurn;
uniform vec4 uDustAt;
${NOISE}
vec3 toLin(vec3 c) { return c * c * (0.305306 * c + 0.694694); }
vec3 toSrgb(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

float box(vec2 p, vec2 c, vec2 b, float a, float soft) {
  float s = sin(a), k = cos(a);
  p -= c;
  p = vec2(k * p.x + s * p.y, -s * p.x + k * p.y);
  vec2 d = abs(p) - b;
  return 1.0 - smoothstep(-soft, soft, max(d.x, d.y));
}

/** The studio as a liquid sees it: a window softbox and a strip light. */
float studio(vec3 n) {
  vec2 r = 2.0 * n.z * n.xy;
  vec2 l = uLight * 0.22;
  float window = box(r, vec2(-0.46, -0.58) + l, vec2(0.21, 0.13), 0.55, 0.05);
  window *= 1.0 - 0.55 * box(r, vec2(-0.46, -0.58) + l, vec2(0.012, 0.2), 0.55, 0.012);
  float strip = box(r, vec2(0.66, 0.30) + l, vec2(0.045, 0.34), 0.35, 0.05);
  return window + 0.42 * strip;
}

vec3 dish(vec2 p) { vec4 t = texture(uDish, p); return toLin(t.rgb); }

vec4 over(vec4 under, vec4 top) { return top + under * (1.0 - top.a); }

vec4 film(vec2 p, float h, vec2 slope, float relief) {
  float cover = smoothstep(0.085, 0.17, h);
  vec3 n = normalize(vec3(-slope * relief, 1.0));
  float thick = max(h - 0.085, 0.0);
  vec3 through = dish(p + n.xy * (0.012 + 0.022 * thick));
  vec3 clear = through * exp(-(1.0 - uTint) * (0.5 + thick * 3.4));
  vec2 toLight = normalize(vec2(-0.62, -0.78) + uLight * 0.3);
  float lit = dot(n.xy, toLight);
  clear += uTint * uTint * max(-lit, 0.0) * 0.34 * (1.0 - uBody);
  vec3 solid = uAlbedo * (0.50 + 0.34 * n.z + 0.62 * lit) + uAlbedo * uAlbedo * 0.10;
  vec3 c = mix(clear, solid, uBody * (1.0 - exp(-thick * 9.0)));
  float fres = 0.05 + 0.95 * pow(1.0 - n.z, 4.0);
  c += studio(n) * (uGloss * 0.62 + fres * 0.5);
  c += vec3(0.75, 0.72, 0.68) * fres * 0.10;
  return vec4(toSrgb(c), 1.0) * cover;
}

float bubbles(vec2 p, out vec2 lens, out float rim) {
  lens = vec2(0.0);
  rim = 0.0;
  float hit = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float cols = 30.0 + f * 17.0;
    float speed = 0.055 + f * 0.022;
    vec2 g = vec2(p.x * cols, p.y * cols * 0.34);
    float col = floor(g.x);
    float seed = hash(vec2(col, f * 7.1 + 3.0));
    if (seed < 0.42) continue;
    float y = g.y + uTime * speed * cols * 0.34 * (0.7 + seed * 0.6) + seed * 19.0;
    float row = floor(y);
    float s2 = hash(vec2(col + 11.0, row + f * 5.0));
    if (s2 < 0.36) continue;
    vec2 c = vec2(0.5 + 0.22 * sin(uTime * (1.6 + seed) + row * 2.1), 0.5);
    vec2 q = (vec2(fract(g.x), fract(y)) - c) / vec2(cols, cols * 0.34);
    float grow = 1.0 - 0.55 * smoothstep(uGlass.y - uGlass.w, uGlass.y + uGlass.w, p.y);
    float rad = (0.0017 + 0.0030 * s2 * s2) * grow;
    float r = length(q) / rad;
    if (r < 1.15) {
      float a = 1.0 - smoothstep(0.9, 1.1, r);
      if (a > hit) { hit = a; lens = -q * 5.0; rim = smoothstep(0.55, 0.98, r) * (0.55 - 0.75 * q.y / rad); 
        rim += 1.3 * (1.0 - smoothstep(0.10, 0.30, length(q / rad - vec2(-0.32, -0.38)))); }
    }
  }
  return hit;
}

void main() {
  o = vec4(0.0);

  if (uHasDrink) {
    vec2 q = (vP - uGlass.xy) / uGlass.zw;
    float m = 1.0 - smoothstep(0.62, 1.0, pow(pow(abs(q.x), 3.0) + pow(abs(q.y), 3.0), 0.3333));
    if (m > 0.0) {
      float t = uTime;
      vec2 w = vec2(vnoise(vP * 9.0 + vec2(0.0, t * 0.32)), vnoise(vP * 9.0 + vec2(17.0, -t * 0.27))) - 0.5;
      w += 0.45 * (vec2(vnoise(vP * 21.0 + vec2(t * 0.5, 4.0)), vnoise(vP * 21.0 + vec2(9.0, t * 0.46))) - 0.5);
      vec2 shift = w * (0.011 * uDrink.y + 0.030 * uDrink.x);
      float ang = uDrink.x * 0.55 * exp(-dot(q, q) * 1.8) * sin(t * 2.6);
      vec2 rel = vP - uGlass.xy;
      shift += (mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * rel - rel) * vec2(1.0, 0.35);
      vec2 lens; float rim;
      float b = uDrink.z > 0.0 ? bubbles(vP, lens, rim) * step(0.0, uDrink.z) : 0.0;
      vec3 c = dish(vP + (shift + (b > 0.0 ? lens : vec2(0.0))) * m);
      float web = vnoise(vP * vec2(17.0, 25.0) + w * 3.4 + vec2(0.0, t * 0.22));
      float ca = pow(1.0 - abs(2.0 * web - 1.0), 7.0);
      c += c * ca * (0.85 + 1.6 * uDrink.x) * uDrink.w;
      c += b * max(rim, 0.0) * (0.16 + 0.9 * c) * uDrink.z;
      o = vec4(toSrgb(c), 1.0) * m;
    }
  }

  if (uHasLiquid) {
    vec2 uv = vec2(vP.x, 1.0 - vP.y);
    float inside = step(0.0, vP.y) * step(vP.y, 1.0) * step(0.0, vP.x) * step(vP.x, 1.0);
    float sh = texture(uLiquid, uv + vec2(-0.0065, 0.0085)).r * inside;
    o = over(o, vec4(0.0, 0.0, 0.0, 0.42 * smoothstep(0.08, 0.5, sh) * (uHasCheese ? smoothstep(0.1, 0.4, vP.y) * texture(uLiquid, uv).a : 1.0)));
    vec4 f = texture(uLiquid, uv) * inside;
    // Above the plate the threads run out of the light.
    float lit = uHasCheese ? smoothstep(0.02, 0.30, vP.y) * f.a : 1.0;
    if (f.r > 0.08) o = over(o, film(vP, f.r, f.gb, 9.0) * lit);
  }

  if (uStreamW > 0.0) {
    vec2 a = uStream.xy, b = uStream.zw;
    vec2 pa = vP - a, ba = b - a;
    float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float wob = sin(t * 17.0 - uTime * 21.0) * 0.0009 * (1.0 - t);
    float w = uStreamW * mix(1.0, 1.7, t * t);
    float x = (pa.x * ba.y - pa.y * ba.x) / length(ba) + wob;
    float u = x / w;
    float along = dot(pa, ba) / dot(ba, ba);
    if (abs(u) < 1.0 && along > 0.0 && along < 1.0) {
      vec2 side = normalize(vec2(ba.y, -ba.x));
      vec3 n = vec3(side * u, sqrt(1.0 - u * u));
      vec3 c = mix(dish(vP + n.xy * 0.012) * exp(-(1.0 - uTint) * 1.9) + uTint * uTint * 0.16,
                   uAlbedo * (0.45 + 0.55 * n.z), uBody * 0.92);
      // The stream is only a few pixels wide, so its highlight is filtered to the pixel size.
      float px = uPixel / w;
      float glint = smoothstep(0.30 + px, 0.10, abs(u + 0.36)) * 0.30 / (0.30 + px * 0.8);
      c += glint * mix(0.62, 0.13, uBody) * (0.35 + uGloss * 0.5);
      float al = (1.0 - smoothstep(1.0 - px, 1.0, abs(u))) * (1.0 - smoothstep(0.45, 1.0, t)) * smoothstep(0.0, 0.015, along);
      o = over(o, vec4(toSrgb(c), 1.0) * al);
    }
  }

  if (uFalling > 0.0) {
    float s = 0.0;
    for (int i = 0; i < 3; i++) {
      float f = 90.0 + float(i) * 47.0;
      vec2 g = vec2(vP.x * f + 0.4 * sin(uTime * 2.0 + vP.y * 9.0), vP.y * f * 0.42 - uTime * (15.0 + 5.0 * float(i)));
      vec2 id = floor(g);
      vec2 q = fract(g) - vec2(0.3 + 0.4 * hash(id + 3.0), 0.5);
      s += step(0.80, hash(id + float(i) * 13.0)) * (1.0 - smoothstep(0.06, 0.24, length(q * vec2(1.0, 0.55))));
    }
    float lane = 1.0 - smoothstep(0.55, 1.0, abs(vP.x - uDustAt.x) / uDustAt.z);
    float drop = smoothstep(-0.32, 0.02, vP.y) * (1.0 - smoothstep(uDustAt.y - 0.02, uDustAt.y + uDustAt.w, vP.y));
    o = over(o, vec4(0.95, 0.93, 0.89, 1.0) * clamp(s * lane * drop * 0.6 * uFalling, 0.0, 0.8));
  }

  if (uHasSteam) {
    float s = texture(uSteam, vUv).r;
    float a = 1.0 - exp(-s * 2.5);
    a = a * a * (1.55 - 0.55 * a);
    a += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 190.0 * step(0.004, a);
    o = over(o, vec4(0.965, 0.940, 0.905, 1.0) * clamp(a, 0.0, 0.62));
  }
}`;
