// ==UserScript==
// @name         iOS Safari Healing Frequency Shifter (v1.1 + Test Mode)
// @namespace    http://tampermonkey.net
// @version      1.1
// @description  Toggle 432 Hz, 528 Hz, 963 Hz, plus a 20% Test Drop on iOS Safari
// @match        *://*/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const MODES = [
    { label: '440 Hz (Off)', rate: 1.0, color: '#333333' },
    { label: '432 Hz',       rate: 432 / 440, color: '#2b7a78' },
    { label: '528 Hz',       rate: 444 / 440, color: '#3a7ca5' },
    { label: '963 Hz',       rate: 428.97 / 440, color: '#6b4c9a' },
    { label: 'Test (-20%)',  rate: 0.80, color: '#c0392b' }
  ];

  let currentIndex = 0;

  function forcePitchProperties(el, preserve) {
    el.preservesPitch = preserve;
    el.webkitPreservesPitch = preserve;
    el.mozPreservesPitch = preserve;
  }

  function applyFrequency() {
    const mode = MODES[currentIndex];
    const mediaElements = document.querySelectorAll('video, audio');

    mediaElements.forEach((el) => {
      if (currentIndex === 0) {
        forcePitchProperties(el, true);
        el.playbackRate = 1.0;
      } else {
        forcePitchProperties(el, false);
        if (Math.abs(el.playbackRate - mode.rate) > 0.0001) {
          el.playbackRate = mode.rate;
        }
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
      btn.textContent = MODES[currentIndex].label;
      btn.style.backgroundColor = MODES[currentIndex].color;
      applyFrequency();
    });

    document.body.appendChild(btn);
  }

  createToggleButton();
  setInterval(() => {
    createToggleButton();
    if (currentIndex !== 0) {
      applyFrequency();
    }
  }, 500);
})();
