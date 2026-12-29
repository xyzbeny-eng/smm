import React, { useEffect, useRef, useState } from 'react';

export interface AnimeMotionBannerProps {
  src: string;
  alt: string;
  className?: string;
  objectPosition?: string;
  scenePreset?: 'wide_cover' | 'right_poster';
  intensity?: number;
  auraColor?: [number, number, number];
  accentColor?: [number, number, number];
  enablePetals?: boolean;
  onError?: () => void;
}

const VERTEX_SHADER_SRC = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Real-time Anime Aura & Motion GLSL Shader:
// - scenePreset = 0.0: wide_cover (left anime girl + moon + center chrome typography + water reflection)
// - scenePreset = 1.0: right_poster (right anime girl + left card typography)
const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 v_uv;

  uniform sampler2D u_image;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_texResolution;
  uniform vec2 u_pointer;
  uniform float u_intensity;
  uniform float u_scenePreset;
  uniform vec3 u_auraColor;
  uniform vec3 u_accentColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 2; i++) {
      v += amp * noise(p);
      p *= 2.05;
      amp *= 0.45;
    }
    return v;
  }

  vec2 getCoverUv(vec2 uv, vec2 viewRes, vec2 texRes, float focusX) {
    float viewAspect = viewRes.x / max(viewRes.y, 1.0);
    float texAspect = texRes.x / max(texRes.y, 1.0);
    vec2 scaled = uv;
    if (viewAspect > texAspect) {
      float scale = texAspect / viewAspect;
      scaled.y = uv.y * scale;
    } else {
      float scale = viewAspect / texAspect;
      float offset = (1.0 - scale) * focusX;
      scaled.x = offset + uv.x * scale;
    }
    return scaled;
  }

  vec2 getEyeLocal(vec2 uv, vec2 center, vec2 radii, float tilt) {
    vec2 d = uv - center;
    float cs = cos(tilt);
    float sn = sin(tilt);
    vec2 rot = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
    return rot / radii;
  }

  void main() {
    float isWide = 1.0 - step(0.5, u_scenePreset);
    vec2 baseUv = getCoverUv(v_uv, u_resolution, u_texResolution, isWide > 0.5 ? 0.25 : 0.72);
    float t = u_time;

    vec2 sampleUv = baseUv;
    float auraMask = 0.0;
    float charMask = 0.0;

    if (isWide > 0.5) {
      // === WIDE COVER (2048x768) ===
      // Left-side anime girl (x < 0.34), moon (0.34, 0.20), center typography stays crisp
      charMask = 1.0 - smoothstep(0.24, 0.36, baseUv.x);

      // Protect her face & hand from wave distortion
      float faceDist = length((baseUv - vec2(0.185, 0.365)) * vec2(1.4, 0.9));
      float faceProtect = smoothstep(0.08, 0.16, faceDist);

      // Gentle shoulder/cloak breathing on left character
      float breath = sin(t * 2.0);
      vec2 torsoCenter = vec2(0.15, 0.74);
      vec2 toTorso = baseUv - torsoCenter;
      float torsoWeight = exp(-dot(toTorso * vec2(3.8, 2.5), toTorso * vec2(3.8, 2.5))) * charMask;
      vec2 breathOffset = vec2(
        toTorso.x * breath * -0.006,
        breath * 0.0055 - toTorso.y * breath * 0.008
      ) * torsoWeight * u_intensity;

      // Flowing wind ripples on outer hair strands & cloak edges
      float windWave = sin(baseUv.y * 14.0 - t * 3.0 + baseUv.x * 10.0);
      float windWave2 = cos(baseUv.x * 18.0 - t * 2.4 + baseUv.y * 9.0);
      float hairEdge = charMask * faceProtect * smoothstep(0.10, 0.85, baseUv.y);
      vec2 hairOffset = vec2(windWave * 0.0052 + windWave2 * 0.002, windWave2 * 0.0024) * hairEdge * u_intensity;

      // Water reflection shimmer along bottom edge (y > 0.87)
      float waterMask = smoothstep(0.86, 0.97, baseUv.y);
      vec2 waterRipple = vec2(
        sin(baseUv.y * 75.0 - t * 4.5 + baseUv.x * 20.0) * 0.0038,
        cos(baseUv.x * 38.0 + t * 3.2) * 0.0014
      ) * waterMask * u_intensity;

      // Subtle 3D pointer parallax weighted stronger on foreground anime girl & roses
      vec2 parallax = u_pointer * vec2(0.006, 0.008) * (0.25 + 0.75 * charMask) * u_intensity;

      sampleUv = baseUv + parallax + breathOffset + hairOffset + waterRipple;
      sampleUv = clamp(sampleUv, vec2(0.0015), vec2(0.9985));

      auraMask = clamp(charMask + smoothstep(0.78, 0.96, baseUv.y) * 0.65, 0.0, 1.0);
    } else {
      // === RIGHT POSTER ===
      charMask = smoothstep(0.61, 0.72, baseUv.x);
      auraMask = clamp(charMask + smoothstep(0.76, 0.96, baseUv.y) * 0.7, 0.0, 1.0);

      float faceCoreDist = length((baseUv - vec2(0.862, 0.275)) * vec2(1.05, 0.92));
      float faceProtect = smoothstep(0.085, 0.165, faceCoreDist);

      float breath = sin(t * 2.1);
      float sway = sin(t * 1.15);

      vec2 headPivot = vec2(0.86, 0.44);
      float headMask = charMask * (1.0 - smoothstep(0.38, 0.62, baseUv.y));
      float headAngle = sway * 0.016 * u_intensity * headMask;
      vec2 relHead = baseUv - headPivot;
      vec2 rotatedHead = vec2(
        relHead.x * cos(headAngle) - relHead.y * sin(headAngle),
        relHead.x * sin(headAngle) + relHead.y * cos(headAngle)
      ) + headPivot;

      vec2 torsoCenter = vec2(0.85, 0.56);
      vec2 toTorso = baseUv - torsoCenter;
      float torsoWeight = exp(-dot(toTorso * vec2(2.6, 2.8), toTorso * vec2(2.6, 2.8))) * charMask;
      vec2 breathOffset = vec2(
        toTorso.x * breath * -0.010,
        breath * 0.008 - toTorso.y * breath * 0.012
      ) * torsoWeight * u_intensity;

      float wind1 = sin(baseUv.y * 12.5 - t * 3.3 + baseUv.x * 6.5);
      float wind2 = cos(baseUv.x * 16.0 - t * 2.6 + baseUv.y * 9.0);
      vec2 hairOffset = vec2(wind1 * 0.010 + wind2 * 0.004, wind2 * 0.004) * charMask * faceProtect * u_intensity;

      vec2 parallax = u_pointer * 0.014 * u_intensity * (0.15 + 0.85 * charMask);
      sampleUv = clamp(mix(baseUv, rotatedHead, headMask) + parallax + breathOffset + hairOffset, vec2(0.002), vec2(0.998));
    }

    vec4 tex = texture2D(u_image, sampleUv);
    vec3 color = tex.rgb;

    // Eye luminescence pulse tailored to character position
    if (isWide > 0.5) {
      vec2 eyeL = getEyeLocal(baseUv, vec2(0.156, 0.336), vec2(0.019, 0.022), -0.14);
      vec2 eyeR = getEyeLocal(baseUv, vec2(0.214, 0.362), vec2(0.017, 0.020), -0.10);
      float eyeGlow = exp(-dot(eyeL, eyeL) * 2.8) + exp(-dot(eyeR, eyeR) * 2.8);
      color += vec3(0.82, 0.38, 1.0) * eyeGlow * (0.14 + 0.12 * sin(t * 3.2)) * u_intensity;

      // Subtle moon & butterfly aura halo glow on wide cover
      vec2 moonDiff = (baseUv - vec2(0.34, 0.21)) * vec2(1.8, 0.9);
      float moonHalo = exp(-dot(moonDiff, moonDiff) * 5.5) * (0.10 + 0.06 * sin(t * 1.8));
      color += vec3(0.68, 0.35, 1.0) * moonHalo * u_intensity;
    } else {
      vec2 eyeL = getEyeLocal(baseUv, vec2(0.805, 0.234), vec2(0.032, 0.016), -0.12);
      vec2 eyeR = getEyeLocal(baseUv, vec2(0.934, 0.252), vec2(0.028, 0.015), -0.08);
      float eyeGlow = exp(-dot(eyeL, eyeL) * 3.0) + exp(-dot(eyeR, eyeR) * 3.0);
      color += vec3(0.75, 0.35, 1.0) * eyeGlow * (0.12 + 0.10 * sin(t * 3.2)) * u_intensity;
    }

    // Volumetric Rising Anime Aura Flames & Glow Highlights
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    float purpleBias = clamp((color.b + color.r * 0.65 - color.g * 1.25), 0.0, 1.0);

    vec2 auraUv1 = baseUv * vec2(3.6, 2.2) + vec2(t * 0.22, t * 0.72);
    vec2 auraUv2 = baseUv * vec2(5.4, 3.8) + vec2(-t * 0.18, t * 1.05);
    float n1 = fbm(auraUv1);
    float n2 = fbm(auraUv2);
    float auraFlame = smoothstep(0.34, 0.85, n1 * 0.65 + n2 * 0.35);

    float pulse = 0.78 + 0.28 * sin(t * 2.8);
    float auraEnergy = auraFlame * (auraMask * 0.36 + 0.08) * pulse * u_intensity;
    color += mix(u_auraColor, u_accentColor, n2 * 0.38) * auraEnergy;

    // Luminous sparkle shimmer on purple butterflies, crown, and neon strokes
    float highlightPulse = (0.10 + 0.15 * sin(t * 3.1 + baseUv.x * 7.0 + baseUv.y * 5.0)) * purpleBias * luma * u_intensity;
    color += u_auraColor * highlightPulse;

    // Smooth diagonal aura beam sweeping periodically across the banner
    float sweepPos = fract(t * 0.21) * 2.6 - 0.8;
    float sheenDist = abs((baseUv.x * 0.85 + baseUv.y * 0.35) - sweepPos);
    float sheen = smoothstep(0.14, 0.0, sheenDist) * 0.13 * (0.35 + 0.65 * auraMask) * u_intensity;
    color += mix(u_auraColor, u_accentColor, 0.5) * sheen;

    gl_FragColor = vec4(color, 1.0);
  }
`;

interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  wobblePhase: number;
  alpha: number;
  kind: 'petal' | 'spark';
  hue: 'violet' | 'cyan' | 'sakura';
}

export const AnimeMotionBanner: React.FC<AnimeMotionBannerProps> = ({
  src,
  alt,
  className = '',
  objectPosition = 'center center',
  scenePreset = 'wide_cover',
  intensity = 1.0,
  auraColor = [0.68, 0.33, 0.98],
  accentColor = [0.13, 0.83, 0.93],
  enablePetals = true,
  onError,
}) => {
  const isAnimatedGif = /\.gif($|\?)/i.test(src) || src.startsWith('data:image/gif');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gifMotionRef = useRef<HTMLDivElement | null>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerCurrentRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isInViewportRef = useRef<boolean>(true);
  const resumeCallbacksRef = useRef<Set<() => void>>(new Set());

  const [webglReady, setWebglReady] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  // Pause both WebGL and particle animation loops automatically when scrolled out of view or tab is hidden
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') return;

    const triggerResume = () => {
      if (isInViewportRef.current && !(typeof document !== 'undefined' && document.hidden)) {
        resumeCallbacksRef.current.forEach((cb) => cb());
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isInViewportRef.current = Boolean(entry && entry.isIntersecting);
        if (isInViewportRef.current) triggerResume();
      },
      { threshold: 0.01 }
    );
    observer.observe(container);

    const handleVisibility = () => triggerResume();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Drifting Glowing Violet Butterflies/Petals & Anime Aura Sparks Overlay (pre-rendered sprites, zero shadowBlur per frame)
  useEffect(() => {
    if (!enablePetals || imageFailed) return;
    const pCanvas = particleCanvasRef.current;
    const container = containerRef.current;
    if (!pCanvas || !container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = pCanvas.getContext('2d');
    if (!ctx) return;

    const syncParticleSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (pCanvas.width !== w || pCanvas.height !== h) {
        pCanvas.width = w;
        pCanvas.height = h;
      }
    };

    syncParticleSize();
    const ro = new ResizeObserver(syncParticleSize);
    ro.observe(container);

    const buildSprite = (kind: 'petal' | 'spark', rgb: string): HTMLCanvasElement => {
      const size = kind === 'spark' ? 24 : 32;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      if (!octx) return off;
      const c = size / 2;
      const grad = octx.createRadialGradient(c, c, 0, c, c, c);
      grad.addColorStop(0, `rgba(255,255,255,0.95)`);
      grad.addColorStop(0.28, `rgba(${rgb},0.85)`);
      grad.addColorStop(0.65, `rgba(${rgb},0.22)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(c, c, c, 0, Math.PI * 2);
      octx.fill();

      if (kind === 'petal') {
        octx.fillStyle = `rgba(${rgb},0.92)`;
        octx.beginPath();
        octx.moveTo(c, c - 7);
        octx.bezierCurveTo(c + 7, c - 4, c + 7, c + 5, c, c + 7);
        octx.bezierCurveTo(c - 7, c + 5, c - 7, c - 4, c, c - 7);
        octx.fill();
      }
      return off;
    };

    const sprites: Record<'petal' | 'spark', Record<'violet' | 'cyan' | 'sakura', HTMLCanvasElement>> = {
      spark: {
        violet: buildSprite('spark', '192, 132, 252'),
        cyan: buildSprite('spark', '34, 211, 238'),
        sakura: buildSprite('spark', '232, 121, 249'),
      },
      petal: {
        violet: buildSprite('petal', '192, 132, 252'),
        cyan: buildSprite('petal', '34, 211, 238'),
        sakura: buildSprite('petal', '232, 121, 249'),
      },
    };

    const createParticle = (w: number, h: number, randomY: boolean): PetalParticle => {
      const isSpark = Math.random() < 0.52;
      const hues: ('violet' | 'cyan' | 'sakura')[] = ['violet', 'sakura', 'cyan'];
      return {
        x: Math.random() * w * 1.1,
        y: randomY ? Math.random() * h : isSpark ? h + 14 : -14,
        vx: isSpark ? (Math.random() - 0.5) * 0.45 : -0.55 - Math.random() * 0.9,
        vy: isSpark ? -0.45 - Math.random() * 0.85 : 0.4 + Math.random() * 0.72,
        size: isSpark ? 2.0 + Math.random() * 2.5 : 4.2 + Math.random() * 5.0,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.045,
        wobblePhase: Math.random() * Math.PI * 2,
        alpha: 0.42 + Math.random() * 0.5,
        kind: isSpark ? 'spark' : 'petal',
        hue: hues[Math.floor(Math.random() * hues.length)],
      };
    };

    const particles: PetalParticle[] = Array.from({ length: 18 }, () =>
      createParticle(pCanvas.width || 900, pCanvas.height || 340, true)
    );

    let disposed = false;
    let rafId = 0;
    let lastNow = performance.now();

    const drawParticles = (now: number) => {
      rafId = 0;
      if (disposed || !isInViewportRef.current || (typeof document !== 'undefined' && document.hidden)) {
        return;
      }

      const dt = Math.min(2.5, (now - lastNow) / 16.67);
      lastNow = now;

      const w = pCanvas.width;
      const h = pCanvas.height;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.wobblePhase += 0.045 * dt;
        p.angle += p.spin * dt;
        p.x += (p.vx + Math.sin(p.wobblePhase) * 0.42) * dt;
        p.y += p.vy * dt;

        if (p.kind === 'petal' && (p.y > h + 20 || p.x < -20)) {
          particles[i] = createParticle(w, h, false);
          continue;
        }
        if (p.kind === 'spark' && p.y < -20) {
          particles[i] = createParticle(w, h, false);
          continue;
        }

        const sprite = sprites[p.kind][p.hue];
        const drawSize = p.kind === 'spark' ? p.size * 4.2 : p.size * 3.1;
        ctx.globalAlpha = p.alpha;
        if (p.kind === 'spark') {
          ctx.drawImage(sprite, p.x - drawSize * 0.5, p.y - drawSize * 0.5, drawSize, drawSize);
        } else {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          const flutter = 0.6 + 0.4 * Math.abs(Math.sin(p.wobblePhase * 1.3));
          ctx.scale(1, flutter);
          ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(drawParticles);
    };

    const resumeParticles = () => {
      if (!disposed && !rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(drawParticles);
      }
    };

    resumeCallbacksRef.current.add(resumeParticles);
    if (isInViewportRef.current) {
      rafId = requestAnimationFrame(drawParticles);
    }

    return () => {
      disposed = true;
      resumeCallbacksRef.current.delete(resumeParticles);
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [enablePetals, imageFailed]);

  // Smooth GPU Parallax Loop for native Animated GIFs
  useEffect(() => {
    if (!isAnimatedGif) return;
    setImageFailed(false);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (typeof document === 'undefined' || !document.hidden) {
        const ptr = pointerCurrentRef.current;
        const tgt = pointerTargetRef.current;
        ptr.x += (tgt.x - ptr.x) * 0.08;
        ptr.y += (tgt.y - ptr.y) * 0.08;

        if (gifMotionRef.current) {
          const t = (now - startTime) * 0.001;
          const driftX = Math.sin(t * 0.9) * 2.5 * intensity;
          const driftY = Math.cos(t * 1.2) * 2.0 * intensity;
          const px = -ptr.x * 7 * intensity + driftX;
          const py = -ptr.y * 5 * intensity + driftY;
          const breatheScale = 1.035 + Math.sin(t * 1.6) * 0.008 * intensity;
          gifMotionRef.current.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(${breatheScale.toFixed(4)})`;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAnimatedGif, intensity, src]);

  // WebGL Shader Engine for cover artwork
  useEffect(() => {
    if (isAnimatedGif) return;

    setWebglReady(false);
    setImageLoaded(false);
    setImageFailed(false);

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });

    if (!gl) return;

    const compileShader = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.useProgram(program);

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uImageLoc = gl.getUniformLocation(program, 'u_image');
    const uTimeLoc = gl.getUniformLocation(program, 'u_time');
    const uResLoc = gl.getUniformLocation(program, 'u_resolution');
    const uTexResLoc = gl.getUniformLocation(program, 'u_texResolution');
    const uPointerLoc = gl.getUniformLocation(program, 'u_pointer');
    const uIntensityLoc = gl.getUniformLocation(program, 'u_intensity');
    const uPresetLoc = gl.getUniformLocation(program, 'u_scenePreset');
    const uAuraLoc = gl.getUniformLocation(program, 'u_auraColor');
    const uAccentLoc = gl.getUniformLocation(program, 'u_accentColor');

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let disposed = false;
    let rafId = 0;
    let texWidth = 2048;
    let texHeight = 768;
    let textureReady = false;

    const syncSize = () => {
      if (!container || !canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const rect = container.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    const imgEl = sourceImgRef.current;
    const startTime = performance.now();

    const drawCurrentFrame = (now: number) => {
      const ptr = pointerCurrentRef.current;
      const tgt = pointerTargetRef.current;
      ptr.x += (tgt.x - ptr.x) * 0.08;
      ptr.y += (tgt.y - ptr.y) * 0.08;

      const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001;

      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uImageLoc, 0);
      gl.uniform1f(uTimeLoc, elapsed);
      gl.uniform2f(uResLoc, canvas.width, canvas.height);
      gl.uniform2f(uTexResLoc, texWidth, texHeight);
      gl.uniform2f(uPointerLoc, ptr.x, ptr.y);
      gl.uniform1f(uIntensityLoc, prefersReducedMotion ? 0 : intensity);
      gl.uniform1f(uPresetLoc, scenePreset === 'wide_cover' ? 0.0 : 1.0);
      gl.uniform3f(uAuraLoc, auraColor[0], auraColor[1], auraColor[2]);
      gl.uniform3f(uAccentLoc, accentColor[0], accentColor[1], accentColor[2]);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed || !textureReady) return;
      if (!isInViewportRef.current || (typeof document !== 'undefined' && document.hidden)) {
        return;
      }

      drawCurrentFrame(now);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const resumeWebgl = () => {
      if (!disposed && textureReady && !prefersReducedMotion && !rafId) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    resumeCallbacksRef.current.add(resumeWebgl);

    const uploadLoadedImage = (loadedImg: HTMLImageElement) => {
      if (disposed) return;
      try {
        texWidth = loadedImg.naturalWidth || 2048;
        texHeight = loadedImg.naturalHeight || 768;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, loadedImg);
        textureReady = true;
        setImageLoaded(true);
        setWebglReady(true);
        syncSize();
        drawCurrentFrame(performance.now());
        if (!prefersReducedMotion && isInViewportRef.current && !rafId) {
          rafId = requestAnimationFrame(renderFrame);
        }
      } catch {
        setImageLoaded(true);
        setWebglReady(false);
      }
    };

    const handleImgLoad = () => {
      if (imgEl) uploadLoadedImage(imgEl);
    };

    const handleImgError = () => {
      if (disposed) return;
      setImageFailed(true);
      if (onErrorRef.current) onErrorRef.current();
    };

    if (imgEl) {
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        uploadLoadedImage(imgEl);
      } else {
        imgEl.addEventListener('load', handleImgLoad);
        imgEl.addEventListener('error', handleImgError);
      }
    }

    return () => {
      disposed = true;
      resumeCallbacksRef.current.delete(resumeWebgl);
      if (rafId) cancelAnimationFrame(rafId);
      if (imgEl) {
        imgEl.removeEventListener('load', handleImgLoad);
        imgEl.removeEventListener('error', handleImgError);
      }
      resizeObserver.disconnect();
      if (texture) gl.deleteTexture(texture);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [
    isAnimatedGif,
    src,
    intensity,
    scenePreset,
    auraColor[0],
    auraColor[1],
    auraColor[2],
    accentColor[0],
    accentColor[1],
    accentColor[2],
  ]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerTargetRef.current = { x: nx, y: ny };
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative w-full h-full overflow-hidden ${className}`}
    >
      {isAnimatedGif ? (
        !imageFailed && (
          <div ref={gifMotionRef} className="absolute inset-0 w-full h-full will-change-transform">
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onLoad={() => setImageLoaded(true)}
              onError={() => {
                setImageFailed(true);
                if (onError) onError();
              }}
              style={{ objectPosition }}
              className="w-full h-full object-cover select-none"
            />
          </div>
        )
      ) : (
        <>
          {!imageFailed && (
            <img
              ref={sourceImgRef}
              src={src}
              alt={alt}
              decoding="async"
              crossOrigin={
                typeof window !== 'undefined' &&
                src.startsWith('http') &&
                !src.startsWith(window.location.origin)
                  ? 'anonymous'
                  : undefined
              }
              referrerPolicy="no-referrer"
              onLoad={() => setImageLoaded(true)}
              onError={() => {
                setImageFailed(true);
                if (onErrorRef.current) onErrorRef.current();
              }}
              style={{ objectPosition }}
              className={`w-full h-full object-cover ${
                webglReady && imageLoaded ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            />
          )}

          <canvas
            ref={canvasRef}
            aria-label={alt}
            className={`absolute inset-0 w-full h-full block transition-opacity duration-300 ${
              webglReady && imageLoaded && !imageFailed
                ? 'opacity-100'
                : 'opacity-0 pointer-events-none'
            }`}
          />
        </>
      )}

      {/* Drifting Glowing Anime Petals & Rising Aura Sparks */}
      {enablePetals && !imageFailed && (
        <canvas
          ref={particleCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        />
      )}

      {/* Volumetric Violet-Cyan-Sakura Anime Aura Overlay (compositor-safe, zero color-dodge readback) */}
      {!imageFailed && (
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              scenePreset === 'wide_cover'
                ? 'radial-gradient(circle at 22% 45%, rgba(192,132,252,0.28) 0%, rgba(168,85,247,0.12) 28%, rgba(34,211,238,0.08) 52%, transparent 78%)'
                : 'radial-gradient(circle at 82% 40%, rgba(192,132,252,0.26) 0%, rgba(34,211,238,0.12) 36%, transparent 68%)',
          }}
        />
      )}
    </div>
  );
};
