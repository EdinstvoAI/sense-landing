import {
  AUDIO_INSTRUMENT_IDS,
  AUDIO_WORKLET_PROCESSOR_NAME,
  AUDIO_WORKLET_PROCESSOR_SOURCE,
  FOUNDATION_FRAGMENT_GLSL,
  FOUNDATION_VERTEX_GLSL,
  VISUAL_BACKGROUND_IDS,
  VISUAL_MOTIF_IDS,
  VISUAL_OPTICS_IDS,
} from "./sense-engine-assets.js";

const PRESETS = {
  peony: {
    background: "deep-bloom", motif: "botanical-bloom", optics: "paper-grain", motifCount: 3, instrument: "felt-piano",
    params: { energy: 0.62, valence: 0.72, tension: 0.18, warmth: 0.85, depth: 0.55, density: 0.58, organic: 0.76, motion: 0.45, complexity: 0.60, rhythm: 0.40, variation: 0.45 },
  },
  mist: {
    background: "mist-field", motif: "optical-mist", optics: "frosted-bloom", motifCount: 1, instrument: "singing-bowl",
    params: { energy: 0.60, valence: 0.62, tension: 0.16, warmth: 0.35, depth: 0.72, density: 0.54, organic: 0.70, motion: 0.48, complexity: 0.58, rhythm: 0.38, variation: 0.45 },
  },
  glass: {
    background: "frosted-glass", motif: "infinite-glass", optics: "clean-light", motifCount: 1, instrument: "kalimba-water",
    params: { energy: 0.66, valence: 0.70, tension: 0.20, warmth: 0.28, depth: 0.65, density: 0.64, organic: 0.45, motion: 0.62, complexity: 0.68, rhythm: 0.52, variation: 0.50 },
  },
  smoke: {
    background: "silk-veil", motif: "pastel-smoke", optics: "chromatic-veil", motifCount: 1, instrument: "warm-strings",
    params: { energy: 0.64, valence: 0.66, tension: 0.22, warmth: 0.76, depth: 0.72, density: 0.64, organic: 0.80, motion: 0.56, complexity: 0.65, rhythm: 0.44, variation: 0.48 },
  },
  bouquet: {
    background: "deep-bloom", motif: "botanical-bloom", optics: "paper-grain", motifCount: 5, instrument: "rain-wind",
    params: { energy: 0.58, valence: 0.74, tension: 0.16, warmth: 0.78, depth: 0.68, density: 0.56, organic: 0.82, motion: 0.42, complexity: 0.62, rhythm: 0.36, variation: 0.52 },
  },
};

export function mountSensePlayground(root) {
  const canvas = root.querySelector("canvas");
  const canvasWrap = root.querySelector("[data-pg-wrap]");
  if (!canvas || !canvasWrap) return () => {};

  const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
  if (!gl) {
    canvasWrap.innerHTML = '<p style="padding:24px;color:var(--muted);">WebGL2 is unavailable in this browser.</p>';
    return () => {};
  }

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, FOUNDATION_VERTEX_GLSL);
  const fs = compile(gl.FRAGMENT_SHADER, FOUNDATION_FRAGMENT_GLSL);
  if (!vs || !fs) return () => {};

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return () => {};
  }

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const u = {
    time: gl.getUniformLocation(prog, "u_time"),
    seed: gl.getUniformLocation(prog, "u_seed"),
    comp: gl.getUniformLocation(prog, "u_complexity"),
    res: gl.getUniformLocation(prog, "u_resolution"),
    sem0: gl.getUniformLocation(prog, "u_sem0"),
    sem1: gl.getUniformLocation(prog, "u_sem1"),
    sem2: gl.getUniformLocation(prog, "u_sem2"),
    layers: gl.getUniformLocation(prog, "u_layers"),
    thSurface: gl.getUniformLocation(prog, "u_themeSurface"),
    thPrimary: gl.getUniformLocation(prog, "u_themePrimary"),
    thSecondary: gl.getUniformLocation(prog, "u_themeSecondary"),
    thHighlight: gl.getUniformLocation(prog, "u_themeHighlight"),
    thShadow: gl.getUniformLocation(prog, "u_themeShadow"),
    ef0: gl.getUniformLocation(prog, "u_effects0"),
    ef1: gl.getUniformLocation(prog, "u_effects1"),
  };

  function hexToRgb(hex) {
    const clean = String(hex || "#000000").replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0");
    return [
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    ];
  }

  const state = {
    seed: 42,
    background: PRESETS.peony.background,
    motif: PRESETS.peony.motif,
    optics: PRESETS.peony.optics,
    motifCount: PRESETS.peony.motifCount,
    instrument: PRESETS.peony.instrument,
    aspect: "16:9",
    params: { ...PRESETS.peony.params },
    themeEnabled: false,
    theme: {
      surface: "#180F0C",
      primary: "#E05A2B",
      secondary: "#F2B650",
      highlight: "#FFF6E5",
      shadow: "#090403",
      grain: 0.45,
      contrast: 0.72,
    },
    effects: {
      grain: 0.45,
      bloom: 0.38,
      soften: 0.45,
      glass: 0.0,
      starlight: 0.15,
      vignette: 0.14,
      colorBlend: 0.0,
    },
  };

  let audioCtx = null;
  let workletNode = null;
  let workletUrl = null;
  let audioOn = false;
  let disposed = false;

  const audioBtn = root.querySelector("[data-pg-audio]");
  const copyBtn = root.querySelector("[data-pg-copy]");
  const countRow = root.querySelector("[data-pg-count-row]");
  const statusEl = root.querySelector("[data-pg-status]");
  const isRu = document.documentElement.lang === "ru";

  function updateStatus() {
    if (!statusEl) return;
    const countSuffix = state.motif === "botanical-bloom" ? ` ×${state.motifCount}` : "";
    statusEl.textContent = `${state.motif}${countSuffix} · ${state.instrument} · ${state.aspect}`;
  }

  function syncAudio() {
    if (!workletNode) return;
    workletNode.port.postMessage({ type: "instrument", value: state.instrument });
    workletNode.port.postMessage({ type: "params", params: state.params });
  }

  async function toggleAudio() {
    if (audioOn) {
      audioOn = false;
      workletNode?.port.postMessage({ type: "silence" });
      if (audioCtx && audioCtx.state === "running") await audioCtx.suspend().catch(() => {});
      if (audioBtn) {
        audioBtn.setAttribute("aria-pressed", "false");
        audioBtn.textContent = isRu ? "▶ Включить звук" : "▶ Play audio";
      }
      return;
    }
    try {
      if (!audioCtx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtor();
        workletUrl = URL.createObjectURL(new Blob([AUDIO_WORKLET_PROCESSOR_SOURCE], { type: "application/javascript" }));
        await audioCtx.audioWorklet.addModule(workletUrl);
        workletNode = new AudioWorkletNode(audioCtx, AUDIO_WORKLET_PROCESSOR_NAME, {
          numberOfOutputs: 1,
          outputChannelCount: [2],
          processorOptions: { seed: state.seed, initialGain: 0.78, instrument: state.instrument },
        });
        workletNode.connect(audioCtx.destination);
      }
      if (audioCtx.state !== "running") await audioCtx.resume();
      syncAudio();
      workletNode.port.postMessage({ type: "gain", value: 0.78 });
      audioOn = true;
      if (audioBtn) {
        audioBtn.setAttribute("aria-pressed", "true");
        audioBtn.textContent = isRu ? "■ Выключить звук" : "■ Mute audio";
      }
    } catch {
      if (audioBtn) audioBtn.textContent = isRu ? "AudioWorklet недоступен" : "AudioWorklet unavailable";
    }
  }

  function syncControls() {
    for (const btn of root.querySelectorAll("[data-pg-bg]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.pgBg === state.background));
    }
    for (const btn of root.querySelectorAll("[data-pg-motif]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.pgMotif === state.motif));
    }
    for (const btn of root.querySelectorAll("[data-pg-optics]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.pgOptics === state.optics));
    }
    for (const btn of root.querySelectorAll("[data-pg-inst]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.pgInst === state.instrument));
    }
    for (const btn of root.querySelectorAll("[data-pg-count]")) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.pgCount) === state.motifCount));
    }
    for (const btn of root.querySelectorAll("[data-pg-aspect]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.pgAspect === state.aspect));
    }
    for (const input of root.querySelectorAll("[data-pg-param]")) {
      const key = input.dataset.pgParam;
      const val = state.params[key];
      if (typeof val === "number") {
        input.value = String(val);
        const out = input.parentElement?.querySelector("output");
        if (out) out.textContent = val.toFixed(2);
      }
    }
    if (countRow) {
      countRow.style.opacity = state.motif === "botanical-bloom" ? "1" : "0.45";
    }
    canvasWrap.dataset.aspect = state.aspect;
    updateStatus();
    syncAudio();
  }

  function applyPreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    state.background = p.background;
    state.motif = p.motif;
    state.optics = p.optics;
    state.motifCount = p.motifCount;
    state.instrument = p.instrument;
    state.params = { ...p.params };
    for (const btn of root.querySelectorAll("[data-pg-preset]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.pgPreset === name));
    }
    syncControls();
  }

  function onClick(e) {
    const btn = e.target.closest("button");
    if (!btn || !root.contains(btn)) return;
    if (btn.dataset.pgPreset) { applyPreset(btn.dataset.pgPreset); return; }
    if (btn.dataset.pgBg) { state.background = btn.dataset.pgBg; syncControls(); return; }
    if (btn.dataset.pgMotif) { state.motif = btn.dataset.pgMotif; syncControls(); return; }
    if (btn.dataset.pgOptics) { state.optics = btn.dataset.pgOptics; syncControls(); return; }
    if (btn.dataset.pgInst) { state.instrument = btn.dataset.pgInst; syncControls(); return; }
    if (btn.dataset.pgCount) { state.motifCount = Number(btn.dataset.pgCount); syncControls(); return; }
    if (btn.dataset.pgAspect) { state.aspect = btn.dataset.pgAspect; syncControls(); return; }
    if (btn.dataset.pgThemeToggle !== undefined) {
      state.themeEnabled = btn.dataset.pgThemeToggle === "on";
      for (const b of root.querySelectorAll("[data-pg-theme-toggle]")) {
        b.setAttribute("aria-pressed", String((b.dataset.pgThemeToggle === "on") === state.themeEnabled));
      }
      const row = root.querySelector("[data-pg-theme-colors]");
      if (row) row.hidden = !state.themeEnabled;
      return;
    }
    if (btn === audioBtn) { toggleAudio(); return; }
    if (btn === copyBtn) {
      const comp = {
        background: state.background,
        motif: state.motif,
        optics: state.optics,
        instrument: state.instrument,
        motifCount: state.motifCount,
      };
      if (state.themeEnabled) {
        comp.theme = {
          version: 1,
          name: "Custom Playground Theme",
          surface: hexToRgb(state.theme.surface),
          primary: hexToRgb(state.theme.primary),
          secondary: hexToRgb(state.theme.secondary),
          highlight: hexToRgb(state.theme.highlight),
          shadow: hexToRgb(state.theme.shadow),
          grain: state.theme.grain,
          contrast: state.theme.contrast,
        };
      }
      comp.effects = { version: 1, ...state.effects };
      const sceneJson = JSON.stringify({
        version: 1,
        seed: state.seed,
        context: { version: 1, profile: "fluid", parameters: state.params },
        composition: comp,
      }, null, 2);
      navigator.clipboard?.writeText(sceneJson).then(() => {
        const prev = copyBtn.textContent;
        copyBtn.textContent = isRu ? "✓ SceneV1 скопирован" : "✓ SceneV1 copied";
        setTimeout(() => { if (!disposed) copyBtn.textContent = prev; }, 1600);
      }).catch(() => {});
    }
  }

  function onInput(e) {
    const colorInput = e.target.closest("[data-pg-theme-color]");
    if (colorInput && root.contains(colorInput)) {
      state.theme[colorInput.dataset.pgThemeColor] = colorInput.value;
      return;
    }
    const efInput = e.target.closest("[data-pg-effect]");
    if (efInput && root.contains(efInput)) {
      const k = efInput.dataset.pgEffect;
      const v = Number(efInput.value);
      if (Number.isFinite(v)) {
        state.effects[k] = v;
        const out = efInput.parentElement?.querySelector("output");
        if (out) out.textContent = v.toFixed(2);
      }
      return;
    }
    const input = e.target.closest("[data-pg-param]");
    if (!input || !root.contains(input)) return;
    const key = input.dataset.pgParam;
    const val = Number(input.value);
    if (!Number.isFinite(val)) return;
    state.params[key] = val;
    const out = input.parentElement?.querySelector("output");
    if (out) out.textContent = val.toFixed(2);
    syncAudio();
  }

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  syncControls();

  let raf = 0;
  const startMs = performance.now();

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    const p = state.params;
    gl.uniform1f(u.time, (now - startMs) * 0.001);
    gl.uniform1f(u.seed, state.seed);
    gl.uniform1f(u.comp, 2.0);
    gl.uniform2f(u.res, w, h);
    gl.uniform4f(u.sem0, p.energy, p.valence, p.tension, p.warmth);
    gl.uniform4f(u.sem1, p.depth, p.density, p.organic, p.motion);
    gl.uniform4f(u.sem2, p.complexity, p.rhythm, p.variation, 0);
    gl.uniform4f(
      u.layers,
      Math.max(0, VISUAL_BACKGROUND_IDS.indexOf(state.background)),
      Math.max(0, VISUAL_MOTIF_IDS.indexOf(state.motif)),
      Math.max(0, VISUAL_OPTICS_IDS.indexOf(state.optics)),
      state.motifCount,
    );
    if (u.thSurface) {
      if (state.themeEnabled) {
        const s = hexToRgb(state.theme.surface);
        const pr = hexToRgb(state.theme.primary);
        const sc = hexToRgb(state.theme.secondary);
        const hi = hexToRgb(state.theme.highlight);
        const sh = hexToRgb(state.theme.shadow);
        gl.uniform4f(u.thSurface, s[0], s[1], s[2], 1.0);
        gl.uniform4f(u.thPrimary, pr[0], pr[1], pr[2], state.theme.grain);
        gl.uniform4f(u.thSecondary, sc[0], sc[1], sc[2], state.theme.contrast);
        gl.uniform4f(u.thHighlight, hi[0], hi[1], hi[2], state.effects.colorBlend);
        gl.uniform4f(u.thShadow, sh[0], sh[1], sh[2], 0.0);
      } else {
        gl.uniform4f(u.thSurface, 0, 0, 0, 0);
        gl.uniform4f(u.thPrimary, 0, 0, 0, 0.35);
        gl.uniform4f(u.thSecondary, 0, 0, 0, 0.55);
        gl.uniform4f(u.thHighlight, 0, 0, 0, state.effects.colorBlend);
        gl.uniform4f(u.thShadow, 0, 0, 0, 0);
      }
    }
    if (u.ef0 && u.ef1) {
      const ef = state.effects;
      gl.uniform4f(u.ef0, ef.grain, ef.bloom, ef.soften, ef.glass);
      gl.uniform4f(u.ef1, ef.starlight, ef.vignette, 1.0, 0.0);
    }

    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }
  raf = requestAnimationFrame(frame);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    root.removeEventListener("click", onClick);
    root.removeEventListener("input", onInput);
    try {
      workletNode?.port.postMessage({ type: "silence" });
      workletNode?.disconnect();
      audioCtx?.close();
      if (workletUrl) URL.revokeObjectURL(workletUrl);
    } catch {}
    gl.deleteBuffer(vbo);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(prog);
  };
}
