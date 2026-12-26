/* ============================================================
   NEXORA · Progressive WebGL2 component renderer
   ------------------------------------------------------------
   This file is intentionally independent from the Canvas 2D viewer.  It is
   an optional backend: callers can try `component3dWebGL.create(canvas)` and
   keep the existing renderer when the browser does not expose WebGL2.

   Interface
   ---------
     window.NXLearn.component3dWebGL.create(canvas)
       -> null when WebGL2 is unavailable or cannot be initialized
       -> { resize(width, height, dpr),
            render(model, cameraState, options),
            destroy() }

   The normalized model contract is the same one used by the current 3D
   model builders:

     model.meshes[] = {
       vertices: [[x, y, z], ...],
       faces: [{ idx: [i, ...], color?, alpha? }, ...],
       color?, alpha?, explode?: [x, y, z]
     }

   `render` is deliberately defensive.  A malformed mesh or a lost context
   is skipped/fails closed instead of throwing into the application.

   Camera convention
   -----------------
   Geometry is z-up.  The camera looks from -y toward +y.  A yaw first rotates
   the x/y ground plane around z, then pitch rotates the resulting y/z pair:

     x1 = x*cos(yaw) - y*sin(yaw)
     y1 = x*sin(yaw) + y*cos(yaw)
     qy = y1*cos(pitch) - z*sin(pitch)   (depth; larger is farther)
     qz = y1*sin(pitch) + z*cos(pitch)   (screen-up component)

   Screen projection matches the 2D renderer's projection: x uses qx, screen
   y uses -qz, and a small perspective term is controlled by camera distance.
   The vertex shader performs that math in normalized device coordinates so
   CSS pixels and device pixels remain separate (`resize` owns the latter).
   ============================================================ */

(function () {
  "use strict";

  var root = typeof window !== "undefined" ? window : null;
  if (!root) return;

  root.NXLearn = root.NXLearn || {};

  var VERTEX_SOURCE = [
    "#version 300 es",
    "precision highp float;",
    "layout(location = 0) in vec3 a_position;",
    "layout(location = 1) in vec3 a_normal;",
    "layout(location = 2) in vec4 a_color;",
    "layout(location = 3) in vec3 a_material;",
    "uniform float u_yaw;",
    "uniform float u_pitch;",
    "uniform float u_scaleX;",
    "uniform float u_scaleY;",
    "uniform float u_panX;",
    "uniform float u_panY;",
    "uniform float u_focal;",
    "uniform float u_cameraDistance;",
    "uniform float u_depthMin;",
    "uniform float u_depthMax;",
    "uniform float u_nearClip;",
    "uniform float u_farClip;",
    "out vec3 v_normal;",
    "out vec4 v_color;",
    "out vec3 v_material;",
    "out float v_eyeDepth;",
    "void main() {",
    "  float cy = cos(u_yaw);",
    "  float sy = sin(u_yaw);",
    "  float cp = cos(u_pitch);",
    "  float sp = sin(u_pitch);",
    "  float x1 = a_position.x * cy - a_position.y * sy;",
    "  float y1 = a_position.x * sy + a_position.y * cy;",
    "  float qy = y1 * cp - a_position.z * sp;",
    "  float qz = y1 * sp + a_position.z * cp;",
    "  float safeDistance = max(0.5, abs(u_cameraDistance));",
    "  float perspectiveDenom = max(0.35, u_focal + qy / safeDistance);",
    "  float persp = clamp(u_focal / perspectiveDenom, 0.35, 4.0);",
    "  float depthSpan = max(0.0001, u_depthMax - u_depthMin);",
    "  float ndcDepth = clamp(((qy - u_depthMin) / depthSpan) * 2.0 - 1.0, -1.0, 1.0);",
    "  /* WebGL clip-y points up, while the viewer's screen-y points down. */",
    "  gl_Position = vec4(x1 * u_scaleX * persp + u_panX,",
    "                     qz * u_scaleY * persp - u_panY,",
    "                     ndcDepth, 1.0);",
    "  float nx1 = a_normal.x * cy - a_normal.y * sy;",
    "  float ny1 = a_normal.x * sy + a_normal.y * cy;",
    "  v_normal = normalize(vec3(nx1, ny1 * cp - a_normal.z * sp,",
    "                            ny1 * sp + a_normal.z * cp));",
    "  v_color = a_color;",
    "  v_material = a_material;",
    "  v_eyeDepth = safeDistance + qy;",
    "}"
  ].join("\n");

  var FRAGMENT_SOURCE = [
    "#version 300 es",
    "precision highp float;",
    "in vec3 v_normal;",
    "in vec4 v_color;",
    "in vec3 v_material;",
    "in float v_eyeDepth;",
    "uniform vec3 u_lightDir;",
    "uniform vec3 u_fillDir;",
    "uniform float u_ambient;",
    "uniform float u_diffuse;",
    "uniform float u_fillStrength;",
    "uniform float u_exposure;",
    "uniform float u_nearClip;",
    "uniform float u_farClip;",
    "out vec4 outColor;",
    "vec3 srgbToLinear(vec3 value) {",
    "  return pow(max(value, vec3(0.0)), vec3(2.2));",
    "}",
    "vec3 linearToSrgb(vec3 value) {",
    "  return pow(clamp(value, 0.0, 1.0), vec3(1.0 / 2.2));",
    "}",
    "void main() {",
    "  if (v_eyeDepth < u_nearClip || v_eyeDepth > u_farClip) discard;",
    "  vec3 base = srgbToLinear(v_color.rgb);",
    "  vec3 n = normalize(v_normal);",
    "  if (!gl_FrontFacing) n = -n;",
    "  vec3 light = normalize(u_lightDir);",
    "  vec3 fill = normalize(u_fillDir);",
    "  vec3 view = vec3(0.0, -1.0, 0.0);",
    "  vec3 halfVector = normalize(light + view + vec3(0.0001));",
    "  float lambert = max(0.0, dot(n, light));",
    "  float fillLambert = max(0.0, dot(n, fill));",
    "  float roughness = clamp(v_material.x, 0.05, 1.0);",
    "  float metalness = clamp(v_material.y, 0.0, 1.0);",
    "  float emissive = max(0.0, v_material.z);",
    "  vec3 f0 = mix(vec3(0.04), base, metalness);",
    "  float specularPower = mix(8.0, 96.0, 1.0 - roughness);",
    "  float specular = pow(max(0.0, dot(n, halfVector)), specularPower);",
    "  float fresnel = pow(1.0 - max(0.0, dot(view, halfVector)), 5.0);",
    "  vec3 specularLight = f0 * specular * (0.35 + 0.65 * fresnel);",
    "  float diffuseWeight = (1.0 - metalness) * lambert;",
    "  float fillWeight = (1.0 - metalness) * fillLambert * u_fillStrength;",
    "  vec3 lit = base * (max(0.0, u_ambient) + diffuseWeight * u_diffuse + fillWeight);",
    "  lit += specularLight + base * emissive;",
    "  lit *= exp2(u_exposure);",
    "  vec3 toneMapped = vec3(1.0) - exp(-max(lit, vec3(0.0)));",
    "  outColor = vec4(linearToSrgb(toneMapped), clamp(v_color.a, 0.0, 1.0));",
    "}"
  ].join("\n");

  /* The shadow is deliberately a small, independent pass. It does not rely
     on a depth texture or framebuffer extension, so WebGL2 implementations
     that expose only the baseline API still get a soft contact cue. */
  var SHADOW_VERTEX_SOURCE = [
    "#version 300 es",
    "precision highp float;",
    "layout(location = 0) in vec3 a_position;",
    "layout(location = 1) in vec2 a_uv;",
    "uniform float u_yaw;",
    "uniform float u_pitch;",
    "uniform float u_scaleX;",
    "uniform float u_scaleY;",
    "uniform float u_panX;",
    "uniform float u_panY;",
    "uniform float u_focal;",
    "uniform float u_cameraDistance;",
    "uniform float u_depthMin;",
    "uniform float u_depthMax;",
    "out vec2 v_uv;",
    "void main() {",
    "  float cy = cos(u_yaw);",
    "  float sy = sin(u_yaw);",
    "  float cp = cos(u_pitch);",
    "  float sp = sin(u_pitch);",
    "  float x1 = a_position.x * cy - a_position.y * sy;",
    "  float y1 = a_position.x * sy + a_position.y * cy;",
    "  float qy = y1 * cp - a_position.z * sp;",
    "  float qz = y1 * sp + a_position.z * cp;",
    "  float safeDistance = max(0.5, abs(u_cameraDistance));",
    "  float perspectiveDenom = max(0.35, u_focal + qy / safeDistance);",
    "  float persp = clamp(u_focal / perspectiveDenom, 0.35, 4.0);",
    "  float depthSpan = max(0.0001, u_depthMax - u_depthMin);",
    "  float ndcDepth = clamp(((qy - u_depthMin) / depthSpan) * 2.0 - 1.0, -1.0, 1.0);",
    "  gl_Position = vec4(x1 * u_scaleX * persp + u_panX,",
    "                     qz * u_scaleY * persp - u_panY, ndcDepth, 1.0);",
    "  v_uv = a_uv;",
    "}"
  ].join("\n");

  var SHADOW_FRAGMENT_SOURCE = [
    "#version 300 es",
    "precision highp float;",
    "in vec2 v_uv;",
    "uniform float u_shadowOpacity;",
    "out vec4 outColor;",
    "void main() {",
    "  float distanceFromCentre = length(v_uv);",
    "  float fade = 1.0 - smoothstep(0.05, 1.0, distanceFromCentre);",
    "  float alpha = fade * clamp(u_shadowOpacity, 0.0, 1.0);",
    "  if (alpha < 0.001) discard;",
    "  outColor = vec4(0.0, 0.0, 0.0, alpha);",
    "}"
  ].join("\n");

  var FALLBACK = {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713,
    LINK_STATUS: 35714,
    ARRAY_BUFFER: 34962,
    DYNAMIC_DRAW: 35048,
    FLOAT: 5126,
    TRIANGLES: 4,
    TRIANGLE_FAN: 6,
    DEPTH_TEST: 2929,
    CULL_FACE: 2884,
    BACK: 1029,
    CCW: 2305,
    BLEND: 3042,
    POLYGON_OFFSET_FILL: 32823,
    SRC_ALPHA: 770,
    ONE_MINUS_SRC_ALPHA: 771,
    LEQUAL: 515,
    COLOR_BUFFER_BIT: 16384,
    DEPTH_BUFFER_BIT: 256
  };

  var DEFAULT_LIGHT = [-0.45, -0.85, 0.9];
  var DEFAULT_COLOR = "#96a0aa";
  var ZERO3 = [0, 0, 0];
  var STRIDE_BYTES = 13 * 4; /* position 3 + normal 3 + RGBA 4 + material 3 */

  function isArray(value) {
    return Array.isArray ? Array.isArray(value) : Object.prototype.toString.call(value) === "[object Array]";
  }

  function finite(value) {
    return typeof value === "number" && isFinite(value);
  }

  function integer(value) {
    return finite(value) && Math.floor(value) === value;
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function length3(x, y, z) {
    return Math.sqrt(x * x + y * y + z * z);
  }

  function sub3(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function normalize3(a) {
    var n = length3(a[0], a[1], a[2]);
    if (!n || !finite(n)) return [0, 0, 1];
    return [a[0] / n, a[1] / n, a[2] / n];
  }

  function enumValue(gl, name) {
    return gl[name] == null ? FALLBACK[name] : gl[name];
  }

  function method(gl, name) {
    return gl && typeof gl[name] === "function";
  }

  function call(gl, name, args) {
    if (!method(gl, name)) return null;
    try {
      return gl[name].apply(gl, args || []);
    } catch (error) {
      return null;
    }
  }

  function shader(gl, type, source) {
    var s;
    try {
      s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (method(gl, "getShaderParameter")) {
        var compiled = gl.getShaderParameter(s, enumValue(gl, "COMPILE_STATUS"));
        if (compiled === false || compiled === 0) {
          call(gl, "deleteShader", [s]);
          return null;
        }
      }
      return s;
    } catch (error) {
      if (s) call(gl, "deleteShader", [s]);
      return null;
    }
  }

  function programFromSources(gl, vertexSource, fragmentSource) {
    var vs = shader(gl, enumValue(gl, "VERTEX_SHADER"), vertexSource);
    var fs = shader(gl, enumValue(gl, "FRAGMENT_SHADER"), fragmentSource);
    var p;
    if (!vs || !fs) {
      if (vs) call(gl, "deleteShader", [vs]);
      if (fs) call(gl, "deleteShader", [fs]);
      return null;
    }
    try {
      p = gl.createProgram();
      if (!p) throw new Error("program unavailable");
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (method(gl, "getProgramParameter")) {
        var linked = gl.getProgramParameter(p, enumValue(gl, "LINK_STATUS"));
        if (linked === false || linked === 0) {
          call(gl, "deleteProgram", [p]);
          p = null;
        }
      }
    } catch (error2) {
      if (p) call(gl, "deleteProgram", [p]);
      p = null;
    }
    call(gl, "deleteShader", [vs]);
    call(gl, "deleteShader", [fs]);
    return p;
  }

  function program(gl) {
    return programFromSources(gl, VERTEX_SOURCE, FRAGMENT_SOURCE);
  }

  function getAttribute(gl, p, name, fallback) {
    var location = call(gl, "getAttribLocation", [p, name]);
    return typeof location === "number" && location >= 0 ? location : fallback;
  }

  function getUniform(gl, p, name) {
    return call(gl, "getUniformLocation", [p, name]);
  }

  function finiteVector3(value) {
    return value && value.length >= 3 && finite(value[0]) && finite(value[1]) && finite(value[2]);
  }

  function offsetVector(value) {
    if (finiteVector3(value)) return [value[0], value[1], value[2]];
    if (value && finite(value.x) && finite(value.y) && finite(value.z)) {
      return [value.x, value.y, value.z];
    }
    return [0, 0, 0];
  }

  function parseHex(value) {
    var text, hex, i, n;
    if (typeof value !== "string") return null;
    text = value.replace(/^\s+|\s+$/g, "");
    if (text.charAt(0) !== "#") return null;
    hex = text.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex.split("").map(function (part) { return part + part; }).join("");
    }
    if (hex.length !== 6 && hex.length !== 8 || !/^[0-9a-f]+$/i.test(hex)) return null;
    n = [];
    for (i = 0; i < hex.length; i += 2) n.push(parseInt(hex.slice(i, i + 2), 16) / 255);
    return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
  }

  function colorFor(value, cache) {
    var key = typeof value === "string" ? value : DEFAULT_COLOR;
    var parsed = cache[key];
    if (parsed) return parsed;
    parsed = parseHex(key) || [150 / 255, 160 / 255, 170 / 255, 1];
    cache[key] = parsed;
    return parsed;
  }

  function alphaFor(face, mesh, colorAlpha) {
    var value = face && finite(face.alpha) ? face.alpha : null;
    if (value == null && face && finite(face.opacity)) value = face.opacity;
    if (value == null && mesh && finite(mesh.alpha)) value = mesh.alpha;
    if (value == null && mesh && finite(mesh.opacity)) value = mesh.opacity;
    if (value == null) value = 1;
    return clamp(value, 0, 1) * clamp(colorAlpha == null ? 1 : colorAlpha, 0, 1);
  }

  function point2(point, axis) {
    if (axis === 0) return [point[1], point[2]];
    if (axis === 1) return [point[0], point[2]];
    return [point[0], point[1]];
  }

  function polygonNormal(indices, vertices) {
    var normal = [0, 0, 0];
    var i, a, b;
    for (i = 0; i < indices.length; i++) {
      a = vertices[indices[i]];
      b = vertices[indices[(i + 1) % indices.length]];
      normal[0] += (a[1] - b[1]) * (a[2] + b[2]);
      normal[1] += (a[2] - b[2]) * (a[0] + b[0]);
      normal[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return normal;
  }

  function signedArea(indices, vertices, axis) {
    var area = 0, i, a, b, pa, pb;
    for (i = 0; i < indices.length; i++) {
      a = vertices[indices[i]];
      b = vertices[indices[(i + 1) % indices.length]];
      pa = point2(a, axis);
      pb = point2(b, axis);
      area += pa[0] * pb[1] - pb[0] * pa[1];
    }
    return area * 0.5;
  }

  function cross2(a, b, c) {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  }

  function pointInTriangle(p, a, b, c, direction) {
    var ab = cross2(a, b, p) * direction;
    var bc = cross2(b, c, p) * direction;
    var ca = cross2(c, a, p) * direction;
    return ab >= -1e-8 && bc >= -1e-8 && ca >= -1e-8;
  }

  /*
   * Triangulates convex faces with the stable fan used by the model data and
   * uses a small ear-clipping pass for concave planar polygons.  The fan is
   * sufficient for current boxes/cylinders/text, while ear clipping keeps a
   * future concave board outline from producing triangles outside its face.
   */
  function triangulate(raw, vertices) {
    var indices = [], i, n, normal, axis, area, direction, convex = true;
    var projected, prev, current, next, turn, list, guard, ear, j, candidate;
    if (!raw || raw.length < 3) return [];
    for (i = 0; i < raw.length; i++) {
      if (!integer(raw[i]) || raw[i] < 0 || raw[i] >= vertices.length) return [];
      if (!indices.length || indices[indices.length - 1] !== raw[i]) indices.push(raw[i]);
    }
    if (indices.length > 2 && indices[0] === indices[indices.length - 1]) indices.pop();
    n = indices.length;
    if (n < 3) return [];
    if (n === 3) return [[indices[0], indices[1], indices[2]]];

    normal = polygonNormal(indices, vertices);
    axis = 2;
    if (Math.abs(normal[0]) > Math.abs(normal[1]) && Math.abs(normal[0]) >= Math.abs(normal[2])) axis = 0;
    else if (Math.abs(normal[1]) >= Math.abs(normal[2])) axis = 1;
    area = signedArea(indices, vertices, axis);
    if (Math.abs(area) < 1e-10) {
      var fanDegenerate = [];
      for (i = 1; i < n - 1; i++) fanDegenerate.push([indices[0], indices[i], indices[i + 1]]);
      return fanDegenerate;
    }
    direction = area < 0 ? -1 : 1;
    projected = indices.map(function (index) { return point2(vertices[index], axis); });
    for (i = 0; i < n; i++) {
      prev = projected[(i + n - 1) % n];
      current = projected[i];
      next = projected[(i + 1) % n];
      turn = cross2(prev, current, next) * direction;
      if (turn < -1e-8) { convex = false; break; }
    }
    if (convex) {
      var fan = [];
      for (i = 1; i < n - 1; i++) fan.push([indices[0], indices[i], indices[i + 1]]);
      return fan;
    }

    list = [];
    for (i = 0; i < n; i++) list.push(i);
    guard = n * n;
    var ears = [];
    while (list.length > 3 && guard-- > 0) {
      ear = false;
      for (i = 0; i < list.length; i++) {
        var before = list[(i + list.length - 1) % list.length];
        var at = list[i];
        var after = list[(i + 1) % list.length];
        var pa = projected[before], pb = projected[at], pc = projected[after];
        if (cross2(pa, pb, pc) * direction <= 1e-8) continue;
        var contains = false;
        for (j = 0; j < list.length; j++) {
          candidate = list[j];
          if (candidate === before || candidate === at || candidate === after) continue;
          if (pointInTriangle(projected[candidate], pa, pb, pc, direction)) {
            contains = true;
            break;
          }
        }
        if (contains) continue;
        ears.push([indices[before], indices[at], indices[after]]);
        list.splice(i, 1);
        ear = true;
        break;
      }
      if (!ear) break;
    }
    if (list.length === 3) ears.push([indices[list[0]], indices[list[1]], indices[list[2]]]);
    if (ears.length === n - 2) return ears;

    /* Non-planar or numerically awkward data still gets a deterministic,
       bounded result rather than making the entire model disappear. */
    var fallback = [];
    for (i = 1; i < n - 1; i++) fallback.push([indices[0], indices[i], indices[i + 1]]);
    return fallback;
  }

  function cleanFace(face) {
    if (isArray(face)) return { idx: face };
    if (!face || typeof face !== "object") return null;
    return face;
  }

  function viewPoint(point, yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var x1 = point[0] * cy - point[1] * sy;
    var y1 = point[0] * sy + point[1] * cy;
    return [x1, y1 * cp - point[2] * sp, y1 * sp + point[2] * cp];
  }

  function cameraState(value, options) {
    var state = value || {};
    var opts = options || {};
    var pan = state.pan;
    var yaw = finite(state.yaw) ? state.yaw : -34 * Math.PI / 180;
    var pitch = finite(state.pitch) ? state.pitch : 52 * Math.PI / 180;
    var zoom = finite(state.zoom) ? state.zoom : 1;
    var panX = finite(state.panX) ? state.panX : null;
    var panY = finite(state.panY) ? state.panY : null;
    var exploded = !!(state.exploded || state.explode);
    var light = opts.lightDir || opts.lightDirection || opts.light || state.lightDir || DEFAULT_LIGHT;
    if (panX == null && pan && finite(pan.x)) panX = pan.x;
    if (panY == null && pan && finite(pan.y)) panY = pan.y;
    if (panX == null && pan && pan.length > 0 && finite(pan[0])) panX = pan[0];
    if (panY == null && pan && pan.length > 1 && finite(pan[1])) panY = pan[1];
    if (opts.pan && finite(opts.pan.x)) panX = opts.pan.x;
    if (opts.pan && finite(opts.pan.y)) panY = opts.pan.y;
    if (panX == null && opts.pan && opts.pan.length > 0 && finite(opts.pan[0])) panX = opts.pan[0];
    if (panY == null && opts.pan && opts.pan.length > 1 && finite(opts.pan[1])) panY = opts.pan[1];
    if (finite(opts.panX)) panX = opts.panX;
    if (finite(opts.panY)) panY = opts.panY;
    if (typeof opts.exploded === "boolean") exploded = opts.exploded;
    if (typeof opts.explode === "boolean") exploded = opts.explode;
    if (finite(opts.explode)) exploded = opts.explode !== 0;
    if (light && finite(light.x) && finite(light.y) && finite(light.z)) light = [light.x, light.y, light.z];
    if (!finiteVector3(light)) light = DEFAULT_LIGHT;
    var normalLight = normalize3([light[0], light[1], light[2]]);
    var fillLight = normalize3([-normalLight[0] * 0.35, -normalLight[1] * 0.2, 0.85]);
    return {
      yaw: yaw,
      pitch: clamp(pitch, -Math.PI * 0.4999, Math.PI * 0.4999),
      zoom: clamp(zoom, 0.05, 20),
      panX: finite(panX) ? panX : 0,
      panY: finite(panY) ? panY : 0,
      exploded: exploded,
      explodeFactor: finite(opts.explodeFactor) ? clamp(opts.explodeFactor, -8, 8) : 1,
      light: normalLight,
      fillLight: fillLight,
      ambient: finite(opts.ambient) ? clamp(opts.ambient, 0, 2) : 0.56,
      diffuse: finite(opts.diffuse) ? clamp(opts.diffuse, 0, 2) : 0.78,
      fillStrength: finite(opts.fillStrength) ? clamp(opts.fillStrength, 0, 1) : 0.18,
      exposure: finite(opts.exposure) ? clamp(opts.exposure, -3, 3) : 0,
      shadowOpacity: opts.shadows === false ? 0 : (finite(opts.shadowOpacity) ? clamp(opts.shadowOpacity, 0, 0.65) : 0.22)
    };
  }

  function meshWindingNeedsFlip(vertices, triangles) {
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    var i, j, v, centre, positive = 0, negative = 0, a, b, c, normal, centroid, side;
    for (i = 0; i < vertices.length; i++) {
      v = vertices[i];
      for (j = 0; j < 3; j++) {
        min[j] = Math.min(min[j], v[j]);
        max[j] = Math.max(max[j], v[j]);
      }
    }
    centre = [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5];
    for (i = 0; i < triangles.length; i++) {
      a = vertices[triangles[i][0]];
      b = vertices[triangles[i][1]];
      c = vertices[triangles[i][2]];
      normal = cross3(sub3(b, a), sub3(c, a));
      centroid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      side = dot3(normal, sub3(centroid, centre));
      if (side > 1e-7) positive++;
      else if (side < -1e-7) negative++;
    }
    return negative > positive;
  }

  function meshColor(mesh) {
    return mesh && (mesh.color || mesh.hex || mesh.fill) || DEFAULT_COLOR;
  }

  function faceColor(face, mesh) {
    return face && (face.color || face.hex || face.fill) || meshColor(mesh);
  }

  function materialValue(face, mesh, source, name) {
    if (source && finite(source[name])) return source[name];
    if (face && finite(face[name])) return face[name];
    if (mesh && finite(mesh[name])) return mesh[name];
    return null;
  }

  /* Materials are intentionally inferred rather than added to the model
     contract. The model builders already carry useful physical vocabulary in
     mesh.role and colour; explicit numeric fields remain an opt-in override. */
  function materialFor(face, mesh, parsed) {
    var source = face && face.material && typeof face.material === "object"
      ? face.material
      : (mesh && mesh.material && typeof mesh.material === "object" ? mesh.material : null);
    var role = String((face && face.role) || (source && source.role) || (mesh && mesh.role) || "").toLowerCase();
    var roughness = 0.68;
    var metalness = 0.04;
    var emissive = 0;
    var detail = false;
    var explicitEmissive;
    var peak = Math.max(parsed[0], parsed[1], parsed[2]);
    var floor = Math.min(parsed[0], parsed[1], parsed[2]);

    if (/silk|print|ink|mark|text/.test(role)) {
      roughness = 0.9;
      detail = true;
    }
    if (/metal|contact|lead|solder|copper|gold|ring|barrel|shell|frame|anvil|pad|plated|terminal/.test(role)) {
      roughness = 0.3;
      metalness = 0.82;
    }
    if (/pcb|fr4|board|breadboard/.test(role)) {
      roughness = 0.78;
      metalness = 0.02;
    }
    if (/plastic|abs|mould|housing|socket|insulator|button|flange/.test(role)) roughness = 0.46;
    if (/lens|epoxy|gloss/.test(role)) roughness = 0.2;
    if (/lens|glow|emissive|die|display|segment|neopixel/.test(role)) emissive = 0.28;
    /* Warm, high-chroma gold/copper colours are useful material evidence even
       on an untagged face from a small custom model. */
    if (parsed[0] > 0.55 && parsed[1] > 0.4 && parsed[2] < 0.35 && peak - floor > 0.2) {
      roughness = Math.min(roughness, 0.42);
      metalness = Math.max(metalness, 0.45);
    }
    if (/lens|glow|emissive|die|display|segment|neopixel/.test(role) && peak > 0.55) emissive = Math.max(emissive, 0.42);
    if (!detail && peak > 0.65 && peak - floor > 0.35 && (parsed[0] > parsed[1] * 1.35 || parsed[1] > parsed[2] * 1.35 || parsed[2] > parsed[0] * 1.35)) {
      emissive = Math.max(emissive, 0.08);
    }

    var explicitRoughness = materialValue(face, mesh, source, "roughness");
    var explicitMetalness = materialValue(face, mesh, source, "metalness");
    explicitEmissive = materialValue(face, mesh, source, "emissive");
    if (explicitRoughness != null) roughness = explicitRoughness;
    if (explicitMetalness != null) metalness = explicitMetalness;
    if (explicitEmissive != null) emissive = explicitEmissive;
    return {
      roughness: clamp(roughness, 0.05, 1),
      metalness: clamp(metalness, 0, 1),
      emissive: clamp(emissive, 0, 3),
      detail: detail
    };
  }

  function shouldSmoothMesh(mesh) {
    if (!mesh) return false;
    if (mesh.smooth === true) return true;
    if (mesh.smooth === false) return false;
    var role = String(mesh.role || "").toLowerCase();
    /* Round manufactured parts benefit from interpolated vertex normals; boxes,
       board slices and raised print intentionally retain crisp planar faces. */
    return /(?:^|[-_])(via|pad|lead|lens|barrel|shaft|spline|solder)(?:$|[-_])/.test(role);
  }

  function prepareModel(model) {
    var meshes = model && isArray(model.meshes) ? model.meshes : null;
    var prepared = [], all = [], colorCache = {}, meshRefs = [], meshMeta = [], i, j, mesh, vertices, v;
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    if (!meshes) return null;

    for (i = 0; i < meshes.length; i++) {
      mesh = meshes[i];
      meshRefs.push(mesh);
      meshMeta.push({
        vertices: mesh && mesh.vertices,
        faces: mesh && mesh.faces,
        vertexCount: mesh && mesh.vertices ? mesh.vertices.length : 0,
        faceCount: mesh && mesh.faces ? mesh.faces.length : 0,
        role: mesh && mesh.role,
        color: mesh && (mesh.color || mesh.hex || mesh.fill),
         material: mesh && mesh.material,
         smooth: mesh && mesh.smooth,
         explode: mesh && mesh.explode,
        cull: mesh && mesh.cull,
        doubleSided: mesh && mesh.doubleSided,
        flipWinding: mesh && mesh.flipWinding
      });
      if (!mesh || !isArray(mesh.vertices) || !isArray(mesh.faces)) continue;
      vertices = [];
      for (j = 0; j < mesh.vertices.length; j++) {
        v = mesh.vertices[j];
        if (!finiteVector3(v)) { vertices = []; break; }
        vertices.push([v[0], v[1], v[2]]);
        min[0] = Math.min(min[0], v[0]);
        min[1] = Math.min(min[1], v[1]);
        min[2] = Math.min(min[2], v[2]);
        max[0] = Math.max(max[0], v[0]);
        max[1] = Math.max(max[1], v[1]);
        max[2] = Math.max(max[2], v[2]);
      }
      if (vertices.length < 3) continue;

      var sourceTriangles = [];
      for (j = 0; j < mesh.faces.length; j++) {
        var face = cleanFace(mesh.faces[j]);
        var idx = face && (face.idx || face.indices);
        if (!idx || idx.length < 3) continue;
        var pieces = triangulate(idx, vertices);
        for (var k = 0; k < pieces.length; k++) sourceTriangles.push({ indices: pieces[k], face: face });
      }
       if (!sourceTriangles.length) continue;

      var flip = mesh.flipWinding === true || meshWindingNeedsFlip(vertices, sourceTriangles.map(function (item) {
        return item.indices;
      }));
      if (mesh.flipWinding === false) flip = false;
       var triangles = [];
       var smooth = shouldSmoothMesh(mesh);
      for (j = 0; j < sourceTriangles.length; j++) {
        var order = sourceTriangles[j].indices;
        var sourceFace = sourceTriangles[j].face;
        var reverse = flip || !!(sourceFace && (sourceFace.flipWinding === true || sourceFace.reverse === true));
        var ordered = reverse ? [order[0], order[2], order[1]] : [order[0], order[1], order[2]];
        var a = vertices[ordered[0]], b = vertices[ordered[1]], c = vertices[ordered[2]];
        var normal = cross3(sub3(b, a), sub3(c, a));
        var normalLength = length3(normal[0], normal[1], normal[2]);
        if (!normalLength || !finite(normalLength)) continue;
        var parsed = colorFor(faceColor(sourceFace, mesh), colorCache);
        var alpha = alphaFor(sourceFace, mesh, parsed[3]);
        if (alpha <= 0) continue;
        var preparedMaterial = materialFor(sourceFace, mesh, parsed);
        var preparedNormal = [normal[0] / normalLength, normal[1] / normalLength, normal[2] / normalLength];
        var preparedColor = [parsed[0], parsed[1], parsed[2], alpha];
        var preparedCull = mesh.cull === true && mesh.doubleSided !== true && (!sourceFace || sourceFace.cull !== false) && (!sourceFace || sourceFace.doubleSided !== true);
        triangles.push({
          indices: ordered,
          normal: preparedNormal,
          color: preparedColor,
           material: preparedMaterial,
           normals: null,
           cull: mesh.cull === true && mesh.doubleSided !== true && (!sourceFace || sourceFace.cull !== false) && (!sourceFace || sourceFace.doubleSided !== true),
          /* Reused by camera-only frames; only its three position references
             and depth are refreshed after the cached preparation step. */
          frame: {
            vertices: [null, null, null],
             normal: preparedNormal,
             normals: null,
             color: preparedColor,
            material: preparedMaterial,
            depth: 0,
            cull: preparedCull
          }
         });
       }
       if (!triangles.length) continue;
       if (smooth) {
         var clusters = [];
         var triangleClusters = [];
         for (j = 0; j < triangles.length; j++) {
           var clusterRefs = [];
           for (var vertexSlot = 0; vertexSlot < 3; vertexSlot++) {
             var vertexIndex = triangles[j].indices[vertexSlot];
             var candidates = clusters[vertexIndex] || (clusters[vertexIndex] = []);
             var cluster = null;
             for (var clusterIndex = 0; clusterIndex < candidates.length; clusterIndex++) {
               if (dot3(candidates[clusterIndex].normal, triangles[j].normal) >= 0.72) {
                 cluster = candidates[clusterIndex];
                 break;
               }
             }
             if (!cluster) {
               cluster = { normal: [triangles[j].normal[0], triangles[j].normal[1], triangles[j].normal[2]] };
               candidates.push(cluster);
             } else {
               cluster.normal = normalize3([
                 cluster.normal[0] + triangles[j].normal[0],
                 cluster.normal[1] + triangles[j].normal[1],
                 cluster.normal[2] + triangles[j].normal[2]
               ]);
             }
             clusterRefs.push(cluster);
           }
           triangleClusters.push(clusterRefs);
         }
         for (j = 0; j < triangles.length; j++) {
           triangles[j].normals = triangleClusters[j].map(function (clusterValue) {
             return clusterValue.normal;
           });
           triangles[j].frame.normals = triangles[j].normals;
         }
       }
       for (j = 0; j < vertices.length; j++) all.push(vertices[j]);
      prepared.push({
        mesh: mesh,
        vertices: vertices,
        triangles: triangles,
        explode: offsetVector(mesh.explode)
      });
    }

    var radius = finite(model.radius) && model.radius > 0 ? model.radius : 0;
    for (i = 0; i < all.length; i++) radius = Math.max(radius, length3(all[i][0], all[i][1], all[i][2]));
    if (!finite(radius) || radius <= 0) radius = 1;
    if (!finite(min[0]) || !finite(max[0])) {
      min = [-radius, -radius, -radius];
      max = [radius, radius, radius];
    }
    return {
      model: model,
      sourceMeshes: meshes,
      meshRefs: meshRefs,
      meshMeta: meshMeta,
      geometryVersion: model.geometryVersion,
      meshes: prepared,
      radius: radius,
      bounds: { min: min, max: max }
    };
  }

  function cacheMatches(cache, model) {
    var meshes = model && isArray(model.meshes) ? model.meshes : null;
    if (!cache || cache.model !== model || !meshes || cache.sourceMeshes !== meshes || cache.geometryVersion !== model.geometryVersion || cache.meshRefs.length !== meshes.length) return false;
    for (var i = 0; i < meshes.length; i++) {
      if (cache.meshRefs[i] !== meshes[i]) return false;
      var mesh = meshes[i], meta = cache.meshMeta[i];
      if (!meta || meta.vertices !== (mesh && mesh.vertices) || meta.faces !== (mesh && mesh.faces) ||
          meta.vertexCount !== (mesh && mesh.vertices ? mesh.vertices.length : 0) ||
          meta.faceCount !== (mesh && mesh.faces ? mesh.faces.length : 0) ||
          meta.role !== (mesh && mesh.role) || meta.color !== (mesh && (mesh.color || mesh.hex || mesh.fill)) ||
           meta.material !== (mesh && mesh.material) || meta.explode !== (mesh && mesh.explode) ||
           meta.smooth !== (mesh && mesh.smooth) ||
           meta.cull !== (mesh && mesh.cull) || meta.doubleSided !== (mesh && mesh.doubleSided) ||
          meta.flipWinding !== (mesh && mesh.flipWinding)) return false;
    }
    return true;
  }

  function safePerspective(qy, cameraDistance, focal) {
    var safeDistance = Math.max(0.5, Math.abs(cameraDistance));
    var denominator = Math.max(0.35, focal + qy / safeDistance);
    return clamp(focal / denominator, 0.35, 4);
  }

  function screenSpan(a, b, c, scale, cameraDistance) {
    var pa = [a[0] * scale * safePerspective(a[1], cameraDistance, 1.28), a[2] * scale * safePerspective(a[1], cameraDistance, 1.28)];
    var pb = [b[0] * scale * safePerspective(b[1], cameraDistance, 1.28), b[2] * scale * safePerspective(b[1], cameraDistance, 1.28)];
    var pc = [c[0] * scale * safePerspective(c[1], cameraDistance, 1.28), c[2] * scale * safePerspective(c[1], cameraDistance, 1.28)];
    var ab = Math.sqrt(Math.pow(pa[0] - pb[0], 2) + Math.pow(pa[1] - pb[1], 2));
    var bc = Math.sqrt(Math.pow(pb[0] - pc[0], 2) + Math.pow(pb[1] - pc[1], 2));
    var ca = Math.sqrt(Math.pow(pc[0] - pa[0], 2) + Math.pow(pc[1] - pa[1], 2));
    return Math.max(ab, bc, ca);
  }

  function collect(model, camera, width, height, options, preparedModel) {
    var prepared = preparedModel || prepareModel(model);
    var optionsValue = options || {};
    var i, j, item, tri, indices, a, b, c, qa, qb, qc, world, off;
    var allWorld = [], allViewPoints = [], opaque = [], transparent = [];
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    if (!prepared) return null;

    for (i = 0; i < prepared.meshes.length; i++) {
      item = prepared.meshes[i];
      off = camera.exploded ? item.explode : ZERO3;
      var frameFactor = camera.exploded ? camera.explodeFactor : 0;
      if (item.frameVertices && item.frameExploded === camera.exploded && item.frameExplodeFactor === frameFactor) {
        world = item.frameVertices;
      } else {
        world = camera.exploded ? [] : item.vertices;
        if (camera.exploded) {
          for (j = 0; j < item.vertices.length; j++) {
            var source = item.vertices[j];
            world.push([source[0] + off[0] * camera.explodeFactor, source[1] + off[1] * camera.explodeFactor, source[2] + off[2] * camera.explodeFactor]);
          }
        }
        item.frameVertices = world;
        item.frameExploded = camera.exploded;
        item.frameExplodeFactor = frameFactor;
      }
      for (j = 0; j < world.length; j++) {
        allWorld.push(world[j]);
        min[0] = Math.min(min[0], world[j][0]);
        min[1] = Math.min(min[1], world[j][1]);
        min[2] = Math.min(min[2], world[j][2]);
        max[0] = Math.max(max[0], world[j][0]);
        max[1] = Math.max(max[1], world[j][1]);
        max[2] = Math.max(max[2], world[j][2]);
      }
      if (!item.frameViewPoints || item.frameViewWorld !== world || item.frameYaw !== camera.yaw || item.framePitch !== camera.pitch) {
        item.frameViewPoints = [];
        for (j = 0; j < world.length; j++) item.frameViewPoints.push(viewPoint(world[j], camera.yaw, camera.pitch));
        item.frameViewWorld = world;
        item.frameYaw = camera.yaw;
        item.framePitch = camera.pitch;
      }
      for (j = 0; j < item.frameViewPoints.length; j++) allViewPoints.push(item.frameViewPoints[j]);
    }
    if (!allWorld.length) {
      return { opaque: [], transparent: [], radius: 1, depthMin: -1, depthMax: 1, nearClip: 0.1, farClip: 2, scale: 0, scaleX: 0, scaleY: 0, panX: 0, panY: 0, cameraDistance: 1, shadow: null };
    }

    var radius = finite(model.radius) && model.radius > 0 ? model.radius : 0;
    var minDepth = Infinity, maxDepth = -Infinity;
    for (i = 0; i < allWorld.length; i++) {
      radius = Math.max(radius, length3(allWorld[i][0], allWorld[i][1], allWorld[i][2]));
    }
    for (i = 0; i < allViewPoints.length; i++) {
      minDepth = Math.min(minDepth, allViewPoints[i][1]);
      maxDepth = Math.max(maxDepth, allViewPoints[i][1]);
    }
    radius = finite(radius) && radius > 0 ? Math.max(1, radius) : 1;
    if (!finite(minDepth) || !finite(maxDepth)) { minDepth = -radius; maxDepth = radius; }
    var depthPad = Math.max(0.05, radius * 0.02);
    minDepth -= depthPad;
    maxDepth += depthPad;
    if (maxDepth - minDepth < 0.001) { minDepth -= 0.5; maxDepth += 0.5; }

    var safeZoom = clamp(finite(camera.zoom) ? camera.zoom : 1, 0.1, 8);
    var cameraDistance = Math.max(1, radius * 2.75 + 0.25, radius * 4.6 / safeZoom);
    var pxScale = Math.min(Math.max(1, width), Math.max(1, height)) * 0.46 / radius;
    if (width < 560) pxScale *= 0.86;
    var zoomRoot = Math.pow(safeZoom, 1 / 3);
    var zoomBoost = clamp(zoomRoot, 0.7, 1.6);
    var scale = clamp(pxScale * safeZoom * zoomBoost, 0.0001, 100000);
    var scaleX = 2 * scale / Math.max(1, width);
    var scaleY = 2 * scale / Math.max(1, height);
    var panX = 2 * clamp(finite(camera.panX) ? camera.panX : 0, -Math.max(1, width) * 4, Math.max(1, width) * 4) / Math.max(1, width);
    var panY = 2 * clamp(finite(camera.panY) ? camera.panY : 0, -Math.max(1, height) * 4, Math.max(1, height) * 4) / Math.max(1, height);
    var nearClip = Math.max(0.05, cameraDistance + minDepth - depthPad);
    var farClip = Math.max(nearClip + 0.5, cameraDistance + maxDepth + depthPad);

    for (i = 0; i < prepared.meshes.length; i++) {
      item = prepared.meshes[i];
      world = item.frameVertices;
      for (j = 0; j < item.triangles.length; j++) {
        tri = item.triangles[j];
        indices = tri.indices;
        a = world[indices[0]];
        b = world[indices[1]];
        c = world[indices[2]];
        qa = item.frameViewPoints[indices[0]];
        qb = item.frameViewPoints[indices[1]];
        qc = item.frameViewPoints[indices[2]];
        /* Sub-pixel print is intentionally dropped only for tagged detail;
           structural geometry and emissive indicators remain untouched. */
        if (tri.material.detail && optionsValue.lod !== false && screenSpan(qa, qb, qc, scale, cameraDistance) < (Math.min(width, height) < 480 ? 0.5 : 0.72)) continue;
        var drawTriangle = tri.frame;
        drawTriangle.vertices[0] = a;
        drawTriangle.vertices[1] = b;
        drawTriangle.vertices[2] = c;
        drawTriangle.depth = (qa[1] + qb[1] + qc[1]) / 3;
        if (tri.color[3] < 1) transparent.push(drawTriangle);
        else opaque.push(drawTriangle);
      }
    }
    transparent.sort(function (left, right) { return right.depth - left.depth; });

    var shadow = null;
    if (camera.shadowOpacity > 0 && finite(min[0]) && finite(max[0])) {
      var heightAboveGround = Math.max(0, max[2] - min[2]);
      shadow = {
        center: [
          (min[0] + max[0]) * 0.5 - camera.light[0] * heightAboveGround * 0.16,
          (min[1] + max[1]) * 0.5 - camera.light[1] * heightAboveGround * 0.16,
          min[2] + Math.max(0.012, radius * 0.001)
        ],
        radiusX: Math.max(0.5, (max[0] - min[0]) * 0.56),
        radiusY: Math.max(0.5, (max[1] - min[1]) * 0.56),
        opacity: camera.shadowOpacity
      };
    }
    return {
      opaque: opaque,
      transparent: transparent,
      radius: radius,
      depthMin: minDepth,
      depthMax: maxDepth,
      nearClip: nearClip,
      farClip: farClip,
      scale: scale,
      scaleX: scaleX,
      scaleY: scaleY,
      panX: panX,
      panY: panY,
      cameraDistance: cameraDistance,
      shadow: shadow
    };
  }

  function appendTriangles(target, triangles) {
    var i, j, tri, point;
    for (i = 0; i < triangles.length; i++) {
      tri = triangles[i];
      for (j = 0; j < 3; j++) {
        point = tri.vertices[j];
        var normal = tri.normals && tri.normals[j] ? tri.normals[j] : tri.normal;
        target.push(point[0], point[1], point[2]);
        target.push(normal[0], normal[1], normal[2]);
        target.push(tri.color[0], tri.color[1], tri.color[2], tri.color[3]);
        target.push(tri.material.roughness, tri.material.metalness, tri.material.emissive);
      }
    }
  }

  function uploadAndDraw(gl, buffer, attributes, data, mode) {
    if (!data.length) return;
    var typed;
    try {
      typed = new Float32Array(data);
      gl.bindBuffer(enumValue(gl, "ARRAY_BUFFER"), buffer);
      gl.bufferData(enumValue(gl, "ARRAY_BUFFER"), typed, enumValue(gl, "DYNAMIC_DRAW"));
      if (attributes.position >= 0) {
        gl.enableVertexAttribArray(attributes.position);
        gl.vertexAttribPointer(attributes.position, 3, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 0);
      }
      if (attributes.normal >= 0) {
        gl.enableVertexAttribArray(attributes.normal);
        gl.vertexAttribPointer(attributes.normal, 3, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 12);
      }
      if (attributes.color >= 0) {
        gl.enableVertexAttribArray(attributes.color);
        gl.vertexAttribPointer(attributes.color, 4, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 24);
      }
      if (attributes.material >= 0) {
        gl.enableVertexAttribArray(attributes.material);
        gl.vertexAttribPointer(attributes.material, 3, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 40);
      }
      gl.drawArrays(mode, 0, data.length / 13);
    } catch (error) {
      /* A context can disappear between bufferData and drawArrays. */
    }
  }

  function sameTriangleRefs(cache, triangles) {
    if (!cache || !cache.triangles || cache.triangles.length !== triangles.length) return false;
    for (var i = 0; i < triangles.length; i++) {
      if (cache.triangles[i] !== triangles[i]) return false;
    }
    return true;
  }

  /* Camera rotation is performed in the shader, so opaque and unchanged
     transparent batches do not need to be repacked into Float32Arrays every
     frame. Explosion changes are part of the cache key because they replace
     the world-space vertex references in each frame triangle. */
  function drawCachedBatch(gl, buffer, attributes, triangles, mode, cache, prepared, geometryKey) {
    if (!triangles.length) {
      cache.triangles = [];
      cache.prepared = prepared;
      cache.geometryKey = geometryKey;
      cache.count = 0;
      return;
    }
    var reusable = cache.prepared === prepared && cache.geometryKey === geometryKey && sameTriangleRefs(cache, triangles);
    if (!reusable) {
      var data = [];
      appendTriangles(data, triangles);
      cache.triangles = triangles.slice();
      cache.prepared = prepared;
      cache.geometryKey = geometryKey;
      cache.count = data.length / 13;
      uploadAndDraw(gl, buffer, attributes, data, mode);
      return;
    }
    try {
      gl.bindBuffer(enumValue(gl, "ARRAY_BUFFER"), buffer);
      if (attributes.position >= 0) {
        gl.enableVertexAttribArray(attributes.position);
        gl.vertexAttribPointer(attributes.position, 3, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 0);
      }
      if (attributes.normal >= 0) {
        gl.enableVertexAttribArray(attributes.normal);
        gl.vertexAttribPointer(attributes.normal, 3, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 12);
      }
      if (attributes.color >= 0) {
        gl.enableVertexAttribArray(attributes.color);
        gl.vertexAttribPointer(attributes.color, 4, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 24);
      }
      if (attributes.material >= 0) {
        gl.enableVertexAttribArray(attributes.material);
        gl.vertexAttribPointer(attributes.material, 3, enumValue(gl, "FLOAT"), false, STRIDE_BYTES, 40);
      }
      gl.drawArrays(mode, 0, cache.count);
    } catch (error) {
      /* A context can disappear between frames; the next render will retry. */
    }
  }

  function shadowVertices(shadow, segments) {
    var data = [], i, angle, x, y;
    if (!shadow) return data;
    segments = segments || 24;
    data.push(shadow.center[0], shadow.center[1], shadow.center[2], 0, 0);
    for (i = 0; i <= segments; i++) {
      angle = Math.PI * 2 * i / segments;
      x = Math.cos(angle);
      y = Math.sin(angle);
      data.push(shadow.center[0] + x * shadow.radiusX, shadow.center[1] + y * shadow.radiusY, shadow.center[2], x, y);
    }
    return data;
  }

  function uploadShadowAndDraw(gl, buffer, attributes, data) {
    if (!data.length || !buffer) return;
    try {
      gl.bindBuffer(enumValue(gl, "ARRAY_BUFFER"), buffer);
      gl.bufferData(enumValue(gl, "ARRAY_BUFFER"), new Float32Array(data), enumValue(gl, "DYNAMIC_DRAW"));
      if (attributes.position >= 0) {
        gl.enableVertexAttribArray(attributes.position);
        gl.vertexAttribPointer(attributes.position, 3, enumValue(gl, "FLOAT"), false, 20, 0);
      }
      if (attributes.uv >= 0) {
        gl.enableVertexAttribArray(attributes.uv);
        gl.vertexAttribPointer(attributes.uv, 2, enumValue(gl, "FLOAT"), false, 20, 12);
      }
      gl.drawArrays(enumValue(gl, "TRIANGLE_FAN"), 0, data.length / 5);
    } catch (error) {
      /* Shadowing is optional; a lost context must not break the model pass. */
    }
  }

  function clearColor(value) {
    var parsed = parseHex(value);
    if (parsed) return parsed;
    if (isArray(value) && value.length >= 3) {
      return [clamp(Number(value[0]) || 0, 0, 1), clamp(Number(value[1]) || 0, 0, 1), clamp(Number(value[2]) || 0, 0, 1), clamp(value.length > 3 ? Number(value[3]) || 0 : 0, 0, 1)];
    }
    return [0, 0, 0, 0];
  }

  function create(canvas) {
    var gl, p, buffer, noCullBuffer, transparentBuffer, shadowP, shadowBuffer;
    if (!canvas || typeof canvas.getContext !== "function") return null;
    try {
      gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        depth: true,
        premultipliedAlpha: false
      });
    } catch (error) {
      gl = null;
    }
    if (!gl) return null;
    if (!method(gl, "createShader") || !method(gl, "shaderSource") || !method(gl, "compileShader") ||
        !method(gl, "createProgram") || !method(gl, "attachShader") || !method(gl, "linkProgram") ||
        !method(gl, "createBuffer") || !method(gl, "bindBuffer") || !method(gl, "bufferData") ||
        !method(gl, "drawArrays")) return null;

    p = program(gl);
    if (!p) return null;
    try {
      buffer = gl.createBuffer();
      noCullBuffer = gl.createBuffer();
      transparentBuffer = gl.createBuffer();
    } catch (error2) {
      buffer = null;
      noCullBuffer = null;
      transparentBuffer = null;
    }
    if (!buffer || !noCullBuffer || !transparentBuffer) {
      call(gl, "deleteProgram", [p]);
      call(gl, "deleteBuffer", [buffer]);
      call(gl, "deleteBuffer", [noCullBuffer]);
      call(gl, "deleteBuffer", [transparentBuffer]);
      return null;
    }
    /* A shadow shader is an enhancement. If a driver rejects it, retain the
       main renderer and simply omit the pass. */
    shadowP = programFromSources(gl, SHADOW_VERTEX_SOURCE, SHADOW_FRAGMENT_SOURCE);
    if (shadowP) {
      try { shadowBuffer = gl.createBuffer(); } catch (error3) { shadowBuffer = null; }
      if (!shadowBuffer) {
        call(gl, "deleteProgram", [shadowP]);
        shadowP = null;
      }
    }

    var state = {
      canvas: canvas,
      gl: gl,
      program: p,
      buffer: buffer,
      noCullBuffer: noCullBuffer,
      transparentBuffer: transparentBuffer,
      shadowProgram: shadowP,
      shadowBuffer: shadowBuffer,
      prepared: null,
      batchCaches: {
        cull: { triangles: [], prepared: null, geometryKey: null, count: 0 },
        noCull: { triangles: [], prepared: null, geometryKey: null, count: 0 },
        transparent: { triangles: [], prepared: null, geometryKey: null, count: 0 }
      },
      destroyed: false,
      broken: false,
      width: 1,
      height: 1,
      dpr: 1,
      pixelWidth: 1,
      pixelHeight: 1,
      attributes: {
        position: getAttribute(gl, p, "a_position", 0),
        normal: getAttribute(gl, p, "a_normal", 1),
        color: getAttribute(gl, p, "a_color", 2),
        material: getAttribute(gl, p, "a_material", 3)
      },
      uniforms: {
        yaw: getUniform(gl, p, "u_yaw"),
        pitch: getUniform(gl, p, "u_pitch"),
        scaleX: getUniform(gl, p, "u_scaleX"),
        scaleY: getUniform(gl, p, "u_scaleY"),
        panX: getUniform(gl, p, "u_panX"),
        panY: getUniform(gl, p, "u_panY"),
        focal: getUniform(gl, p, "u_focal"),
        cameraDistance: getUniform(gl, p, "u_cameraDistance"),
        depthMin: getUniform(gl, p, "u_depthMin"),
        depthMax: getUniform(gl, p, "u_depthMax"),
        nearClip: getUniform(gl, p, "u_nearClip"),
        farClip: getUniform(gl, p, "u_farClip"),
        lightDir: getUniform(gl, p, "u_lightDir"),
        fillDir: getUniform(gl, p, "u_fillDir"),
        ambient: getUniform(gl, p, "u_ambient"),
        diffuse: getUniform(gl, p, "u_diffuse"),
        fillStrength: getUniform(gl, p, "u_fillStrength"),
        exposure: getUniform(gl, p, "u_exposure")
      },
      shadowAttributes: shadowP ? {
        position: getAttribute(gl, shadowP, "a_position", 0),
        uv: getAttribute(gl, shadowP, "a_uv", 1)
      } : null,
      shadowUniforms: shadowP ? {
        yaw: getUniform(gl, shadowP, "u_yaw"),
        pitch: getUniform(gl, shadowP, "u_pitch"),
        scaleX: getUniform(gl, shadowP, "u_scaleX"),
        scaleY: getUniform(gl, shadowP, "u_scaleY"),
        panX: getUniform(gl, shadowP, "u_panX"),
        panY: getUniform(gl, shadowP, "u_panY"),
        focal: getUniform(gl, shadowP, "u_focal"),
        cameraDistance: getUniform(gl, shadowP, "u_cameraDistance"),
        depthMin: getUniform(gl, shadowP, "u_depthMin"),
        depthMax: getUniform(gl, shadowP, "u_depthMax"),
        shadowOpacity: getUniform(gl, shadowP, "u_shadowOpacity")
      } : null
    };

    function set1(location, value) {
      if (location == null || !method(gl, "uniform1f")) return;
      call(gl, "uniform1f", [location, value]);
    }

    function set3(location, value) {
      if (location == null || !method(gl, "uniform3f")) return;
      call(gl, "uniform3f", [location, value[0], value[1], value[2]]);
    }

    function resize(width, height, dpr) {
      var w = finite(width) && width > 0 ? width : 0;
      var h = finite(height) && height > 0 ? height : 0;
      var ratio = finite(dpr) && dpr > 0 ? dpr : 1;
      if (!w) {
        try { w = finite(canvas.clientWidth) && canvas.clientWidth > 0 ? canvas.clientWidth : canvas.width; } catch (error) { w = 1; }
      }
      if (!h) {
        try { h = finite(canvas.clientHeight) && canvas.clientHeight > 0 ? canvas.clientHeight : canvas.height; } catch (error2) { h = 1; }
      }
      w = Math.max(1, w || 1);
      h = Math.max(1, h || 1);
      ratio = clamp(ratio, 0.25, 8);
      state.width = w;
      state.height = h;
      state.dpr = ratio;
      state.pixelWidth = Math.max(1, Math.round(w * ratio));
      state.pixelHeight = Math.max(1, Math.round(h * ratio));
      try {
        canvas.width = state.pixelWidth;
        canvas.height = state.pixelHeight;
        if (method(gl, "viewport")) gl.viewport(0, 0, state.pixelWidth, state.pixelHeight);
      } catch (error3) {
        /* Resize is a best-effort enhancement; a detached canvas can reject it. */
      }
    }

    function setUniforms(data, camera) {
      set1(state.uniforms.yaw, camera.yaw);
      set1(state.uniforms.pitch, camera.pitch);
      set1(state.uniforms.scaleX, data.scaleX);
      set1(state.uniforms.scaleY, data.scaleY);
      set1(state.uniforms.panX, data.panX);
      set1(state.uniforms.panY, data.panY);
      set1(state.uniforms.focal, 1.28);
      set1(state.uniforms.cameraDistance, data.cameraDistance);
      set1(state.uniforms.depthMin, data.depthMin);
      set1(state.uniforms.depthMax, data.depthMax);
      set1(state.uniforms.nearClip, data.nearClip);
      set1(state.uniforms.farClip, data.farClip);
      set3(state.uniforms.lightDir, camera.light);
      set3(state.uniforms.fillDir, camera.fillLight);
      set1(state.uniforms.ambient, camera.ambient);
      set1(state.uniforms.diffuse, camera.diffuse);
      set1(state.uniforms.fillStrength, camera.fillStrength);
      set1(state.uniforms.exposure, camera.exposure);
    }

    function drawShadow(data, camera) {
      var uniforms = state.shadowUniforms;
      var attributes = state.shadowAttributes;
      if (!state.shadowProgram || !state.shadowBuffer || !uniforms || !attributes || !data.shadow) return;
      gl.useProgram(state.shadowProgram);
      set1(uniforms.yaw, camera.yaw);
      set1(uniforms.pitch, camera.pitch);
      set1(uniforms.scaleX, data.scaleX);
      set1(uniforms.scaleY, data.scaleY);
      set1(uniforms.panX, data.panX);
      set1(uniforms.panY, data.panY);
      set1(uniforms.focal, 1.28);
      set1(uniforms.cameraDistance, data.cameraDistance);
      set1(uniforms.depthMin, data.depthMin);
      set1(uniforms.depthMax, data.depthMax);
      set1(uniforms.shadowOpacity, data.shadow.opacity);
      uploadShadowAndDraw(gl, state.shadowBuffer, attributes, shadowVertices(data.shadow, 24));
    }

    function draw(model, cameraValue, options) {
      var camera, data, opaqueCull = [], opaqueNoCull = [], opaque, transparent;
      var opts = options || {};
      if (state.destroyed || state.broken) return false;
      try {
        if (method(gl, "enable")) gl.enable(enumValue(gl, "DEPTH_TEST"));
        if (method(gl, "depthFunc")) gl.depthFunc(enumValue(gl, "LEQUAL"));
        if (method(gl, "viewport")) gl.viewport(0, 0, state.pixelWidth, state.pixelHeight);
        var clear = clearColor(opts.clearColor || opts.background);
        if (method(gl, "clearColor")) gl.clearColor(clear[0], clear[1], clear[2], clear[3]);
        if (method(gl, "clear")) gl.clear(enumValue(gl, "COLOR_BUFFER_BIT") | enumValue(gl, "DEPTH_BUFFER_BIT"));
        if (!model || !isArray(model.meshes)) return false;
        camera = cameraState(cameraValue, opts);
        if (!cacheMatches(state.prepared, model)) {
          state.prepared = prepareModel(model);
          state.batchCaches.cull.triangles = [];
          state.batchCaches.noCull.triangles = [];
          state.batchCaches.transparent.triangles = [];
        }
        data = collect(model, camera, state.width, state.height, opts, state.prepared);
        if (!data) return false;

        /* Draw the soft, depth-independent contact cue first. The real model
           then restores depth testing and occludes it naturally. */
        if (data.shadow && state.shadowProgram) {
          if (method(gl, "disable")) {
            gl.disable(enumValue(gl, "DEPTH_TEST"));
            gl.disable(enumValue(gl, "CULL_FACE"));
          }
          if (method(gl, "enable")) gl.enable(enumValue(gl, "BLEND"));
          if (method(gl, "blendFunc")) gl.blendFunc(enumValue(gl, "SRC_ALPHA"), enumValue(gl, "ONE_MINUS_SRC_ALPHA"));
          if (method(gl, "depthMask")) gl.depthMask(false);
          drawShadow(data, camera);
          if (method(gl, "depthMask")) gl.depthMask(true);
          if (method(gl, "enable")) gl.enable(enumValue(gl, "DEPTH_TEST"));
        }

        gl.useProgram(state.program);
        setUniforms(data, camera);
        opaque = data.opaque;
        for (var i = 0; i < opaque.length; i++) {
          if (opaque[i].cull && opts.cullBackFaces !== false && model.cullBackFaces !== false) opaqueCull.push(opaque[i]);
          else opaqueNoCull.push(opaque[i]);
        }
        transparent = data.transparent;

        var geometryKey = camera.exploded ? "explode:" + camera.explodeFactor : "rest";
        if (opaqueCull.length) {
          if (method(gl, "enable")) gl.enable(enumValue(gl, "CULL_FACE"));
          if (method(gl, "cullFace")) gl.cullFace(enumValue(gl, "BACK"));
          if (method(gl, "frontFace")) gl.frontFace(enumValue(gl, "CCW"));
           if (method(gl, "disable")) gl.disable(enumValue(gl, "BLEND"));
           if (method(gl, "enable")) gl.enable(enumValue(gl, "POLYGON_OFFSET_FILL"));
           if (method(gl, "polygonOffset")) gl.polygonOffset(1, 1);
           if (method(gl, "depthMask")) gl.depthMask(true);
          drawCachedBatch(gl, state.buffer, state.attributes, opaqueCull, enumValue(gl, "TRIANGLES"), state.batchCaches.cull, state.prepared, geometryKey);
        }
        if (opaqueNoCull.length) {
           if (method(gl, "disable")) gl.disable(enumValue(gl, "CULL_FACE"));
           if (method(gl, "disable")) gl.disable(enumValue(gl, "BLEND"));
           if (method(gl, "enable")) gl.enable(enumValue(gl, "POLYGON_OFFSET_FILL"));
           if (method(gl, "polygonOffset")) gl.polygonOffset(1, 1);
           if (method(gl, "depthMask")) gl.depthMask(true);
          drawCachedBatch(gl, state.noCullBuffer, state.attributes, opaqueNoCull, enumValue(gl, "TRIANGLES"), state.batchCaches.noCull, state.prepared, geometryKey);
        }
         if (transparent.length) {
          /* Transparent meshes are intentionally double-sided by default: a
             lens or an open tube should not vanish merely because its rear
             surface is visible through the front. */
          if (opts.cullTransparent === true && opts.cullBackFaces !== false) {
            if (method(gl, "enable")) gl.enable(enumValue(gl, "CULL_FACE"));
            if (method(gl, "cullFace")) gl.cullFace(enumValue(gl, "BACK"));
           } else if (method(gl, "disable")) gl.disable(enumValue(gl, "CULL_FACE"));
           if (method(gl, "disable")) gl.disable(enumValue(gl, "POLYGON_OFFSET_FILL"));
           if (method(gl, "enable")) gl.enable(enumValue(gl, "BLEND"));
          if (method(gl, "blendFunc")) gl.blendFunc(enumValue(gl, "SRC_ALPHA"), enumValue(gl, "ONE_MINUS_SRC_ALPHA"));
          if (method(gl, "depthMask")) gl.depthMask(false);
          drawCachedBatch(gl, state.transparentBuffer, state.attributes, transparent, enumValue(gl, "TRIANGLES"), state.batchCaches.transparent, state.prepared, geometryKey);
          if (method(gl, "depthMask")) gl.depthMask(true);
        }
         if (method(gl, "disable")) gl.disable(enumValue(gl, "BLEND"));
         if (method(gl, "disable")) gl.disable(enumValue(gl, "POLYGON_OFFSET_FILL"));
        if (!opaqueCull.length && !opaqueNoCull.length && !transparent.length && method(gl, "disable")) {
          gl.disable(enumValue(gl, "CULL_FACE"));
        }
        return true;
      } catch (error) {
        /* Never turn a renderer problem into an Explore application error. */
        return false;
      }
    }

    function destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      call(gl, "deleteBuffer", [state.buffer]);
      call(gl, "deleteBuffer", [state.noCullBuffer]);
      call(gl, "deleteBuffer", [state.transparentBuffer]);
      call(gl, "deleteProgram", [state.program]);
      call(gl, "deleteBuffer", [state.shadowBuffer]);
      call(gl, "deleteProgram", [state.shadowProgram]);
      state.buffer = null;
      state.noCullBuffer = null;
      state.transparentBuffer = null;
      state.program = null;
      state.shadowBuffer = null;
      state.shadowProgram = null;
      state.prepared = null;
    }

    call(gl, "enable", [enumValue(gl, "DEPTH_TEST")]);
    call(gl, "depthFunc", [enumValue(gl, "LEQUAL")]);
    resize(0, 0, root.devicePixelRatio || 1);

    return { resize: resize, render: draw, destroy: destroy };
  }

  var api = root.NXLearn.component3dWebGL || {};
  api.create = create;
  root.NXLearn.component3dWebGL = api;
})();
