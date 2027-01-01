import { materialOf } from './library.js';
import type { Material } from './library.js';
import { MATERIAL } from './shader.js';

const VERTEX = `#version 300 es
in vec2 at; out vec2 vUv; void main(){ vUv=at*.5+.5; gl_Position=vec4(at,0.,1.); }`;
const kinds = { plain: 0, wood: 1, marble: 2, granite: 3, terrazzo: 4, cloud: 5 } as const;

type Painter = Readonly<{
  draw: (
    material: Material,
    out: 0 | 1,
    width: number,
    height: number,
    lift?: number,
  ) => ImageBitmap | null;
}>;
/** One small canvas on the graphics card draws them all. Null where there is no WebGL 2. */
function createPainter(): Painter | null {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(4, 4);
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, MATERIAL],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const place = (name: string) => gl.getUniformLocation(program, name);
  const rgb = (name: string, hex: string) => {
    const at1 = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
    gl.uniform3f(place(name), at1(1), at1(3), at1(5));
  };
  return {
    draw({ hex, id, recipe: { base, mm, tile, flute } }, out, width, height, lift = 0) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform1i(place('uKind'), kinds[base.kind]);
      gl.uniform1i(place('uOut'), out);
      gl.uniform1f(place('uLift'), lift);
      gl.uniform2f(place('uMm'), mm[0], mm[1]);
      gl.uniform2f(place('uSize'), width, height);
      gl.uniform1f(
        place('uSeed'),
        [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 997, 7),
      );
      rgb('uHex', hex);
      const [a, b, c, p, q] =
        base.kind === 'wood'
          ? [base.deep, hex, hex, base.figure, base.stripe]
          : base.kind === 'marble'
            ? [base.vein, base.second ?? base.vein, hex, base.scale, base.amount]
            : base.kind === 'granite' || base.kind === 'terrazzo'
              ? [...base.chips, base.grain, 0]
              : base.kind === 'cloud'
                ? [base.deep, hex, hex, base.strength, base.scale]
                : [hex, hex, hex, 0, 0];
      rgb('uA', a);
      rgb('uB', b);
      rgb('uC', c);
      gl.uniform4f(place('uP'), p, q, 0, 0);
      gl.uniform4f(place('uTile'), tile?.mm[0] ?? 0, tile?.mm[1] ?? 0, tile?.joint ?? 0, 0);
      gl.uniform2f(place('uVary'), tile?.shift ?? 0, tile?.vary ?? 0);
      rgb('uGrout', tile?.grout ?? hex);
      gl.uniform3f(place('uFlute'), flute?.pitch ?? 0, flute?.depth ?? 0, flute?.slat ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas.transferToImageBitmap();
    },
  };
}

let painter: Painter | null | undefined;
/**
 * A material as a picture that repeats without a seam over `material.recipe.mm`, drawn on the graphics
 * card. `relief` gives a normal map. Null for an unknown material or without WebGL 2.
 */
export function paint(
  id: string,
  { relief = false, width = 1024, height = 1024 } = {},
): ImageBitmap | null {
  const material = materialOf(id);
  if (painter === undefined) painter = createPainter();
  return (material && painter?.draw(material, relief ? 1 : 0, width, height)) ?? null;
}
