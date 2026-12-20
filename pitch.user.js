// ==UserScript==
// @name         iOS Safari Healing Frequency Shifter (v3.0 Smart Hybrid)
// @namespace    http://tampermonkey.net
// @version      3.0
// @description  Pitch shifts 432Hz, 528Hz, 963Hz on iOS Safari with CORS fallback
// @match        *://*/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const MODES = [
    { label: '440 Hz (v3.0)', ratio: 1.0,          color: '#333333' },
    { label: '432 Hz',        ratio: 432 / 440,    color: '#2b7a78' }, // -31.8 cents
    { label: '528 Hz',        ratio: 444 / 440,    color: '#3a7ca5' }, // +15.7 cents
    { label: '963 Hz',        ratio: 428.97 / 440, color: '#6b4c9a' }, // -43.9 cents
    { label: 'Test (-20%)',   ratio: 0.80,         color: '#c0392b' }
  ];

  let currentIndex = 0;
  let audioCtx = null;
  let webAudioBlocked = false;
  const hookedElements = new WeakMap();

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  // Fixed granular pitch shifter (keeps tempo at 100% when CORS allows Web Audio)
  function createPitchShifterNode(ctx) {
    const bufferSize = 2048;
    const processor = ctx.createScriptProcessor(bufferSize, 2, 2);
    const ringSize = 16384;
    const ringL = new Float32Array(ringSize);
    const ringR = new Float32Array(ringSize);
    let writePos = 0;
    let phase = 0;
    const grainSize = 2048;

    processor.pitchRatio = 1.0;

    processor.onaudioprocess = function (e) {
      const inputL = e.inputBuffer.getChannelData(0);
      const inputR = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : inputL;
      const outputL = e.outputBuffer.getChannelData(0);
      const outputR = e.outputBuffer.getChannelData(1);
      const ratio = processor.pitchRatio;

      if (Math.abs(ratio - 1.0) < 0.0001) {
        outputL.set(inputL);
        outputR.set(inputR);
        return;
      }

      // Proper phase advance: (1.0 - ratio) with forward read offset
      const step = (1.0 - ratio) / grainSize;

      for (let i = 0; i < bufferSize; i++) {
        ringL[writePos] = inputL[i];
        ringR[writePos] = inputR[i];

        const phaseA = phase;
        const phaseB = (phase + 0.5) % 1.0;

        // Read delay grows from 0 -> grainSize as phase goes 0 -> 1
        const delayA = phaseA * grainSize;
        const delayB = phaseB * grainSize;

        const gainA = 1.0 - Math.abs(2.0 * phaseA - 1.0);
        const gainB = 1.0 - Math.abs(2.0 * phaseB - 1.0);

        const readA = (writePos - delayA + ringSize * 2) % ringSize;
        const readB = (writePos - delayB + ringSize * 2) % ringSize;

        const idxA0 = Math.floor(readA);
        const idxA1 = (idxA0 + 1) % ringSize;
        const fracA = readA - idxA0;

        const idxB0 = Math.floor(readB);
        const idxB1 = (idxB0 + 1) % ringSize;
        const fracB = readB - idxB0;

        const sampleAL = ringL[idxA0] + fracA * (ringL[idxA1] - ringL[idxA0]);
        const sampleAR = ringR[idxA0] + fracA * (ringR[idxA1] - ringR[idxA0]);

        const sampleBL = ringL[idxB0] + fracB * (ringL[idxB1] - ringL[idxB0]);
        const sampleBR = ringR[idxB0] + fracB * (ringR[idxB1] - ringR[idxB0]);

        outputL[i] = sampleAL * gainA + sampleBL * gainB;
        outputR[i] = sampleAR * gainA + sampleBR * gainB;

        writePos = (writePos + 1) % ringSize;
        phase = (phase + step + 1.0) % 1.0;
      }
    };

    return processor;
  }

  function hookMediaElement(el) {
    if (hookedElements.has(el)) {
      return hookedElements.get(el);
    }
    try {
      el.crossOrigin = 'anonymous';
      const ctx = getAudioContext();
      const source = ctx.createMediaElementSource(el);
      const shifter = createPitchShifterNode(ctx);
      source.connect(shifter);
      shifter.connect(ctx.destination);
      const nodeData = { source, shifter };
      hookedElements.set(el, nodeData);
      return nodeData;
    } catch (err) {
      webAudioBlocked = true;
      return null;
    }
  }

  function applyFrequency() {
    const mode = MODES[currentIndex];
    const mediaElements = document.querySelectorAll('video, audio');

    if (currentIndex !== 0) {
      getAudioContext();
    }

    mediaElements.forEach((el) => {
      const hooked = hookMediaElement(el);

      if (hooked && hooked.shifter && !webAudioBlocked) {
        // Pure pitch shift at 100% speed
        el.playbackRate = 1.0;
        hooked.shifter.pitchRatio = mode.ratio;
      } else {
        // Fallback when site blocks Web Audio CORS
        el.preservesPitch = false;
        el.webkitPreservesPitch = false;
        el.playbackRate = mode.ratio;
      }
    });
  }

  function createToggleButton() {
    if (document.getElementById('hz-toggle-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'hz-toggle-btn';
    btn.textContent = MODES[0].label;

    Object.assign(btn.style, {
      position: 'fixed',
      bottom: '80px',
      right: '14px',
      zIndex: '2147483647',
      padding: '10px 14px',
      fontSize: '13px',
      fontWeight: '600',
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
      color: '#ffffff',
      backgroundColor: MODES[0].color,
      border: '1px solid rgba(255,255,255,0.25)',
      borderRadius: '20px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
      opacity: '0.9',
      cursor: 'pointer',
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent'
    });

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      currentIndex = (currentIndex + 1) % MODES.length;
      applyFrequency();
      const suffix = webAudioBlocked && currentIndex !== 0 ? ' [Rate]' : '';
      btn.textContent = MODES[currentIndex].label + suffix;
      btn.style.backgroundColor = MODES[currentIndex].color;
    });

    document.body.appendChild(btn);
  }

  createToggleButton();
  setInterval(() => {
    createToggleButton();
    if (currentIndex !== 0) {
      applyFrequency();
    }
  }, 1000);
})();
