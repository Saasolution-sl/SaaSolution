const vertex = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = vec2(at.x * .5 + .5, .5 - at.y * .5); gl_Position = vec4(at, 0., 1.); }`;

// Positions are in pixels of bear.webp (2016 x 1134). What is nearer to the viewer moves further, so the head seems to turn.
const fragment = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color; uniform sampler2D photo; uniform vec2 look;
const vec2 size = vec2(2016., 1134.);
float eye(vec2 q, vec2 c) { float r = length((q - c) / vec2(24., 21.)); return exp(-r * r * r * r); }
vec2 shift(vec2 q) {
  vec2 h = (q - vec2(1010., 470.)) / vec2(480., 470.), s = (q - vec2(1010., 680.)) / vec2(170., 190.);
  float head = smoothstep(0., 1., 1. - dot(h, h)), snout = exp(-dot(s, s)), eyes = eye(q, vec2(872., 458.)) + eye(q, vec2(1144., 460.));
  return look * (vec2(66., 40.) * head + vec2(50., 34.) * snout + vec2(10., 5.) * eyes);
}
void main() {
  vec2 q = uv * size, from = q;
  for (int i = 0; i < 9; i++) from = q - shift(from);
  color = texture(photo, from / size);
}`;

/** Draws the bear's photo so that his head and eyes can turn. Returns null where the browser can't; the photo then stays as it is. */
export function createGaze(photo: HTMLImageElement) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at'), look = gl.getUniformLocation(program, 'look'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  canvas.className = 'osd-gaze'; canvas.style.visibility = 'hidden';

  let ready = false, stopped = false, x = NaN, y = NaN;
  const lost = () => { ready = false; canvas.style.visibility = 'hidden'; };
  canvas.addEventListener('webglcontextlost', lost);
  photo.decode().then(() => {
    if (stopped) return;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    ready = true;
  }).catch(() => {});
  photo.after(canvas);

  return {
    canvas,
    /** Turns the head, from -1 to 1 each way. Returns false while there is nothing to show yet. */
    turn(nx: number, ny: number) {
      if (!ready) return false;
      if (Math.abs(nx - x) + Math.abs(ny - y) < .0005) return true;
      x = nx; y = ny; gl.uniform2f(look, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
    },
    resize(width: number) {
      const w = Math.min(2016, Math.round(width * Math.min(devicePixelRatio, 2))), h = Math.round(w * .5625);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); x = NaN; }
    },
    stop() { stopped = true; canvas.removeEventListener('webglcontextlost', lost); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
