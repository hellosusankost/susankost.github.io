(() => {
  'use strict';

  const SOURCES = ['CAM 1', 'CAM 2', 'CAM 3', 'CPU', 'GFX', 'M1', 'M2', 'ME1', 'BLK', 'BARS'];
  const KEY_MODES = ['SELF', 'LUMA', 'CHR'];
  const DSK_COUNT = 4;
  const DEFAULT_SOURCE_INDEX = 8;
  const DEFAULT_DVE_SIZE = 100;
  const NUDGE_STEP = 3;
  const DISSOLVE_DURATION = 1000;
  const DSK_AUTO_DURATION = 400;
  const PHONE_WIDTH = 500;
  const DESKTOP_WIDTH = 1400;
  const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xdawpdkp';
  const SOURCE_IMAGE_STYLE = 'width:100%;height:100%;object-fit:cover;border-radius:2px;';
  const OVERLAY_IMAGE_STYLE = 'width:100%;height:100%;object-fit:cover;';
  const FULLSCREEN_LABEL = '⛶ FULLSCREEN';
  const EXIT_FULLSCREEN_LABEL = '⛶ EXIT FULL';

  const SOURCE_IMAGES = Object.freeze({
    'CAM 1': 'assets/cam-1.png',
    'CAM 2': 'assets/cam-2.png',
    'CAM 3': 'assets/cam-3.png',
    CPU: 'assets/cpu.png',
    GFX: 'assets/gfx.png',
    M1: 'assets/m1.png',
    M2: 'assets/m2.png',
    BLK: 'assets/blk.png',
    BARS: 'assets/bars.png',
  });

  const SOURCE_IMAGES_ALPHA = Object.freeze({
    M1: 'assets/m1.alpha.png',
    M2: 'assets/m2.alpha.png',
  });

  let layoutTimer = null;
  function scheduleLayout() {
    if (layoutTimer) cancelAnimationFrame(layoutTimer);
    layoutTimer = requestAnimationFrame(() => {
      layoutTimer = null;
      applyLayout();
    });
  }

  const $ = (id) => document.getElementById(id);
  const setPressed = (element, pressed) => element && element.setAttribute('aria-pressed', String(pressed));
  const showWhen = (element, shouldShow) => {
    if (element) element.hidden = !shouldShow;
  };
  const getSourceName = (index) => SOURCES[index] || 'BLK';
  const currentDsk = () => state.dskState[state.activeDSK];

  const createDefaultDskState = () => ({
    sourceIndex: DEFAULT_SOURCE_INDEX,
    active: false,
    keyMode: 0,
    dveEnabled: false,
    dveX: 50,
    dveY: 50,
    dveSize: DEFAULT_DVE_SIZE,
    chrColor: 'green',
    transitioning: false,
  });

  const state = {
    pgmIndex: DEFAULT_SOURCE_INDEX,
    pvwIndex: DEFAULT_SOURCE_INDEX,
    transitioning: false,
    activeKeyMode: 0,
    activeDveEnabled: false,
    activeDSK: 0,
    dskState: Array.from({ length: DSK_COUNT }, createDefaultDskState),
    quizMode: false,
    quizName: '',
    quizQuestions: [],
    quizCurrent: 0,
    quizScore: 0,
    quizResults: [],
    quizStartTime: 0,
    quizTimerInterval: null,
  };

  const dom = {
    wrapper: $('wrapper'),
    panel: $('panel'),
    deviceBadge: $('device-badge'),
    welcomeOverlay: $('welcome-overlay'),
    welcomeDialog: $('welcome-dialog'),
    modeFreeplayButton: $('mode-freeplay'),
    modeQuizButton: $('mode-quiz'),
    fullscreenButton: $('fullscreen-btn'),
    quizBar: $('quiz-bar'),
    quizPrompt: $('quiz-prompt'),
    quizQuestionNum: $('quiz-question-num'),
    quizScoreDisplay: $('quiz-score-display'),
    quizTimer: $('quiz-timer'),
    quizStartButton: $('quiz-start-btn'),
    quizCheckButton: $('quiz-check-btn'),
    quizSkipButton: $('quiz-skip-btn'),
    quizNameOverlay: $('quiz-name-overlay'),
    quizNameDialog: $('quiz-name-dialog'),
    quizNameInput: $('quiz-name-input'),
    quizResultsOverlay: $('quiz-results-overlay'),
    quizResultsDialog: $('quiz-results-dialog'),
    quizResultsName: $('quiz-results-name'),
    quizResultsScore: $('quiz-results-score'),
    quizResultsTime: $('quiz-results-time'),
    quizResultsCode: $('quiz-results-code'),
    quizResultsBreakdown: $('quiz-results-breakdown'),
    keyTypeButtons: KEY_MODES.map((_, index) => $(`key-type-${index}`)),
    dveToggleButton: $('dve-toggle'),
    chrControls: $('chr-controls'),
    chrGreenButton: $('chr-green-btn'),
    chrBlueButton: $('chr-blue-btn'),
    dveControls: $('dve-controls'),
    dveCoordLabel: $('dve-coord-label'),
    dveSizeSlider: $('dve-size-slider'),
    dveSizeLabel: $('dve-size-label'),
    mvGrid: $('mv-grid'),
    mvPgmName: $('mv-pgm-name'),
    mvPvwName: $('mv-pvw-name'),
    mvPgmDissolve: $('mv-pgm-dissolve'),
    pgmRow: $('pgm-row'),
    pvwRow: $('pvw-row'),
    dskSourceRow: $('dsk-source-row'),
    dskSelectButtons: Array.from({ length: DSK_COUNT }, (_, index) => $(`dsk-sel-${index + 1}`)),
    dskInfoEls: Array.from({ length: DSK_COUNT }, (_, index) => $(`dsk-info-${index + 1}`)),
    dskCutButtons: Array.from({ length: DSK_COUNT }, (_, index) => $(`dsk-cut-${index + 1}`)),
    dskAutoButtons: Array.from({ length: DSK_COUNT }, (_, index) => $(`dsk-auto-${index + 1}`)),
    dskOverlayEls: Array.from({ length: DSK_COUNT }, (_, index) => $(`dsk-overlay-${index + 1}`)),
  };

  function sourceMarkup(sourceName, size = 14) {
    const image = SOURCE_IMAGES[sourceName];
    if (image) {
      return `<img src="${image}" style="${SOURCE_IMAGE_STYLE}" alt="${sourceName}">`;
    }
    return `<span style="font-size:${size}px;color:#555;">${sourceName}</span>`;
  }

  function renderSourceDisplay(element, sourceName) {
    const image = SOURCE_IMAGES[sourceName];
    if (image) {
      element.innerHTML = `<img src="${image}" style="${SOURCE_IMAGE_STYLE}" alt="${sourceName}">`;
    } else {
      element.textContent = sourceName;
    }
  }

  function formatElapsed(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
  }

  function getElapsedQuizSeconds() {
    return Math.max(0, Math.floor((Date.now() - state.quizStartTime) / 1000));
  }

  function quizCodeFrom(timeString) {
    return btoa(`${state.quizName}|${state.quizScore}|${timeString}|${new Date().toISOString()}`)
      .slice(0, 12)
      .toUpperCase();
  }

  function buildQuizBreakdownText() {
    return state.quizResults
      .map((result, index) => {
        const icon = result.result === 'CORRECT' ? '[CORRECT]' : result.result === 'SKIPPED' ? '[SKIPPED]' : '[INCORRECT]';
        return `${index + 1}. ${icon} ${result.prompt} (${result.category})`;
      })
      .join('\n');
  }

  function buildQuizBreakdownMarkup() {
    return state.quizResults
      .map((result, index) => {
        const icon = result.result === 'CORRECT' ? '✓' : result.result === 'SKIPPED' ? '—' : '✗';
        const statusClass = result.result === 'CORRECT'
          ? 'quiz-breakdown-correct'
          : result.result === 'SKIPPED'
            ? 'quiz-breakdown-skipped'
            : 'quiz-breakdown-incorrect';
        return `<div class="quiz-breakdown-item ${statusClass}">${index + 1}. ${icon} ${result.prompt} (${result.category})</div>`;
      })
      .join('');
  }

  function getQuizSummary() {
    const timeString = formatElapsed(getElapsedQuizSeconds());
    return {
      timeString,
      code: quizCodeFrom(timeString),
      breakdownText: buildQuizBreakdownText(),
      breakdownMarkup: buildQuizBreakdownMarkup(),
    };
  }

  function buildSourceButton({ id, label, ariaLabel, onClick }) {
    const button = document.createElement('button');
    button.className = 'src-btn';
    button.id = id;
    button.textContent = label;
    button.setAttribute('aria-label', ariaLabel);
    setPressed(button, false);
    button.addEventListener('click', onClick);
    return button;
  }

  function buildDynamicRows() {
    dom.mvGrid.innerHTML = '';
    SOURCES.forEach((sourceName, index) => {
      const cell = document.createElement('div');
      cell.className = 'mv-cell';
      cell.id = `mv-cell-${index}`;
      cell.setAttribute('aria-label', `${sourceName} source monitor`);
      cell.innerHTML = `
        <div class="mv-cell-content">${sourceMarkup(sourceName, 14)}</div>
        <div class="mv-cell-label" aria-hidden="true">${sourceName}</div>
      `;
      dom.mvGrid.appendChild(cell);
    });

    [
      { row: dom.pgmRow, prefix: 'pgm-btn', ariaPrefix: 'Set Program to', onClick: selectPgm },
      { row: dom.pvwRow, prefix: 'pvw-btn', ariaPrefix: 'Set Preview to', onClick: selectPvw },
      { row: dom.dskSourceRow, prefix: 'dsk-src-btn', ariaPrefix: 'Set key source to', onClick: selectDSKSource },
    ].forEach(({ row, prefix, ariaPrefix, onClick }) => {
      row.innerHTML = '';
      SOURCES.forEach((sourceName, index) => {
        row.appendChild(buildSourceButton({
          id: `${prefix}-${index}`,
          label: sourceName,
          ariaLabel: `${ariaPrefix} ${sourceName}`,
          onClick: () => onClick(index),
        }));
      });
    });
  }

  function updateRowStates(prefix, activeIndex, activeClass) {
    SOURCES.forEach((_, index) => {
      const button = $(`${prefix}-${index}`);
      if (!button) return;
      button.className = `src-btn${index === activeIndex ? ` ${activeClass}` : ''}`;
      setPressed(button, index === activeIndex);
    });
  }

  function updateMainBusUI() {
    updateRowStates('pgm-btn', state.pgmIndex, 'pgm-active');
    updateRowStates('pvw-btn', state.pvwIndex, 'pvw-active');

    renderSourceDisplay(dom.mvPgmName, getSourceName(state.pgmIndex));
    renderSourceDisplay(dom.mvPvwName, getSourceName(state.pvwIndex));

    SOURCES.forEach((_, index) => {
      const cell = $(`mv-cell-${index}`);
      if (!cell) return;
      cell.className = 'mv-cell';
      if (index === state.pgmIndex) cell.classList.add('is-pgm');
      if (index === state.pvwIndex) cell.classList.add('is-pvw');
    });
  }

  function selectPgm(index) {
    if (state.transitioning) return;
    state.pgmIndex = index;
    updateMainBusUI();
  }

  function selectPvw(index) {
    if (state.transitioning) return;
    state.pvwIndex = index;
    updateMainBusUI();
  }

  function swapProgramAndPreview() {
    const nextProgram = state.pvwIndex;
    state.pvwIndex = state.pgmIndex;
    state.pgmIndex = nextProgram;
  }

  function doCut() {
    if (state.transitioning) return;
    swapProgramAndPreview();
    updateMainBusUI();
  }

  function doDissolve() {
    if (state.transitioning) return;

    state.transitioning = true;
    const autoButton = $('btn-auto');
    const incomingSource = getSourceName(state.pvwIndex);

    autoButton.classList.add('transitioning');
    if (SOURCE_IMAGES[incomingSource]) {
      dom.mvPgmDissolve.innerHTML = `<img src="${SOURCE_IMAGES[incomingSource]}" style="${SOURCE_IMAGE_STYLE}" alt="${incomingSource}">`;
    } else {
      dom.mvPgmDissolve.textContent = incomingSource;
    }
    dom.mvPgmDissolve.style.opacity = 0;
    dom.mvPgmDissolve.style.background = '#000';

    const startTime = performance.now();
    const animate = (now) => {
      const progress = Math.min((now - startTime) / DISSOLVE_DURATION, 1);
      dom.mvPgmDissolve.style.opacity = progress;

      if (progress < 1) {
        requestAnimationFrame(animate);
        return;
      }

      swapProgramAndPreview();
      state.transitioning = false;
      autoButton.classList.remove('transitioning');
      dom.mvPgmDissolve.style.opacity = 0;
      dom.mvPgmDissolve.innerHTML = '';
      updateMainBusUI();
    };

    requestAnimationFrame(animate);
  }

  function refreshKeyTypeButtons() {
    dom.keyTypeButtons.forEach((button, index) => {
      button.className = `src-btn${index === state.activeKeyMode ? ' key-type-active' : ''}`;
      setPressed(button, index === state.activeKeyMode);
    });

    dom.dveToggleButton.className = `src-btn${state.activeDveEnabled ? ' dve-toggle-active' : ''}`;
    setPressed(dom.dveToggleButton, state.activeDveEnabled);
  }

  function updateCHRControlsVisibility() {
    const isChroma = KEY_MODES[state.activeKeyMode] === 'CHR';
    dom.chrControls.className = `dsk-group${isChroma ? ' chr-visible' : ''}`;

    if (!isChroma) return;

    const dsk = currentDsk();
    dom.chrGreenButton.className = `dsk-btn${dsk.chrColor === 'green' ? ' chr-green-active' : ''}`;
    dom.chrBlueButton.className = `dsk-btn${dsk.chrColor === 'blue' ? ' chr-blue-active' : ''}`;
    setPressed(dom.chrGreenButton, dsk.chrColor === 'green');
    setPressed(dom.chrBlueButton, dsk.chrColor === 'blue');
  }

  function updateDVEControlsVisibility() {
    dom.dveControls.className = `dsk-group${state.activeDveEnabled ? ' dve-visible' : ''}`;

    if (!state.activeDveEnabled) return;

    const dsk = currentDsk();
    dom.dveSizeSlider.value = dsk.dveSize;
    dom.dveSizeSlider.setAttribute('aria-valuenow', String(dsk.dveSize));
    dom.dveSizeLabel.textContent = `${dsk.dveSize}%`;
    dom.dveCoordLabel.textContent = `X:${dsk.dveX} Y:${dsk.dveY}`;
  }

  function selectKeyMode(index) {
    if (state.activeKeyMode === index) {
      state.activeKeyMode = -1;
      currentDsk().keyMode = -1;
    } else {
      state.activeKeyMode = index;
      currentDsk().keyMode = index;
    }
    refreshKeyTypeButtons();
    updateCHRControlsVisibility();
    updateDSKUI();
    updateDSKOverlays();
    scheduleLayout();
  }

  function toggleDVE() {
    state.activeDveEnabled = !state.activeDveEnabled;
    currentDsk().dveEnabled = state.activeDveEnabled;
    refreshKeyTypeButtons();
    updateDVEControlsVisibility();
    updateCHRControlsVisibility();
    updateDSKUI();
    updateDSKOverlays();
    scheduleLayout();
  }

  function setChrColor(color) {
    currentDsk().chrColor = color;
    updateCHRControlsVisibility();
    updateDSKOverlays();
  }

  function updateDVECoordLabel() {
    const dsk = currentDsk();
    dom.dveCoordLabel.textContent = `X:${dsk.dveX} Y:${dsk.dveY}`;
  }

  function nudgeDVE(direction) {
    const dsk = currentDsk();

    if (direction === 'up') dsk.dveY = Math.max(0, dsk.dveY - NUDGE_STEP);
    if (direction === 'down') dsk.dveY = Math.min(100, dsk.dveY + NUDGE_STEP);
    if (direction === 'left') dsk.dveX = Math.max(0, dsk.dveX - NUDGE_STEP);
    if (direction === 'right') dsk.dveX = Math.min(100, dsk.dveX + NUDGE_STEP);
    if (direction === 'center') {
      dsk.dveX = 50;
      dsk.dveY = 50;
    }

    updateDVECoordLabel();
    updateDSKOverlays();
  }

  function resetDVE() {
    const dsk = currentDsk();
    dsk.dveX = 50;
    dsk.dveY = 50;
    dsk.dveSize = DEFAULT_DVE_SIZE;
    dom.dveSizeSlider.value = DEFAULT_DVE_SIZE;
    dom.dveSizeSlider.setAttribute('aria-valuenow', String(DEFAULT_DVE_SIZE));
    dom.dveSizeLabel.textContent = `${DEFAULT_DVE_SIZE}%`;
    updateDVECoordLabel();
    updateDSKOverlays();
  }

  function setDVESize(value) {
    const size = parseInt(value, 10);
    currentDsk().dveSize = size;
    dom.dveSizeSlider.setAttribute('aria-valuenow', String(size));
    dom.dveSizeLabel.textContent = `${size}%`;
    updateDSKOverlays();
  }

  function selectDSK(index) {
    state.activeDSK = index;
    state.activeKeyMode = state.dskState[index].keyMode;
    state.activeDveEnabled = state.dskState[index].dveEnabled;
    refreshKeyTypeButtons();
    updateDVEControlsVisibility();
    updateCHRControlsVisibility();
    updateDSKUI();
    scheduleLayout();
  }

  function selectDSKSource(sourceIndex) {
    currentDsk().sourceIndex = sourceIndex;
    updateDSKUI();
    updateDSKOverlays();
  }

  function dskCutChannel(index) {
    state.dskState[index].active = !state.dskState[index].active;
    updateDSKUI();
    updateDSKOverlays();
  }

  function dskAutoChannel(index) {
    const dsk = state.dskState[index];
    if (dsk.transitioning) return;

    dsk.transitioning = true;
    const targetOpacity = dsk.active ? 0 : 1;
    const startOpacity = dsk.active ? 1 : 0;
    const overlay = dom.dskOverlayEls[index];
    const autoButton = dom.dskAutoButtons[index];

    if (autoButton) autoButton.classList.add('dsk-transitioning');

    if (!dsk.active) {
      dsk.active = true;
      updateDSKOverlays();
      dsk.active = false;
      overlay.style.opacity = 0;
    }

    const startTime = performance.now();
    const animate = (now) => {
      const progress = Math.min((now - startTime) / DSK_AUTO_DURATION, 1);
      overlay.style.opacity = startOpacity + (targetOpacity - startOpacity) * progress;

      if (progress < 1) {
        requestAnimationFrame(animate);
        return;
      }

      dsk.active = !dsk.active;
      dsk.transitioning = false;
      if (autoButton) autoButton.classList.remove('dsk-transitioning');
      updateDSKUI();
      updateDSKOverlays();
    };

    requestAnimationFrame(animate);
  }

  function dveWrapperStart(dsk) {
    return `<div style="position:absolute;width:${dsk.dveSize}%;aspect-ratio:16/9;left:${dsk.dveX}%;top:${dsk.dveY}%;transform:translate(-50%,-50%);overflow:hidden;">`;
  }

  function applyLumaKey(data) {
    for (let p = 0; p < data.length; p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const luma = (0.299 * r) + (0.587 * g) + (0.114 * b);

      if (luma < 15) data[p + 3] = 0;
      else if (luma < 40) data[p + 3] = Math.round(((luma - 15) / 25) * 255);
    }
  }

  function applyChromaKey(data, color) {
    for (let p = 0; p < data.length; p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      if (color === 'green') {
        if (g > 80 && g > r * 1.4 && g > b * 1.4) {
          data[p + 3] = 0;
        } else if (g > 60 && g > r * 1.2 && g > b * 1.2) {
          const greenDominance = (g - Math.max(r, b)) / 255;
          data[p + 3] = Math.max(0, Math.round(255 - (greenDominance * 800)));
        }
      }

      if (color === 'blue') {
        if (b > 80 && b > r * 1.4 && b > g * 1.4) {
          data[p + 3] = 0;
        } else if (b > 60 && b > r * 1.2 && b > g * 1.1) {
          const blueDominance = (b - Math.max(r, g)) / 255;
          data[p + 3] = Math.max(0, Math.round(255 - (blueDominance * 800)));
        }
      }
    }
  }

  function drawProcessedOverlay(canvasId, imageSrc, processor) {
    const canvas = $(canvasId);
    if (!canvas) return;

    const context = canvas.getContext('2d');
    const image = new Image();
    image.onload = () => {
      if (!document.body.contains(canvas)) return;
      canvas.width = image.width;
      canvas.height = image.height;
      context.drawImage(image, 0, 0);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      processor(imageData.data);
      context.putImageData(imageData, 0, 0);
    };
    image.src = imageSrc;
  }

  function updateDSKOverlays() {
    state.dskState.forEach((dsk, index) => {
      const overlay = dom.dskOverlayEls[index];
      const sourceName = getSourceName(dsk.sourceIndex);
      const imageSrc = SOURCE_IMAGES[sourceName];

      if (!dsk.active || !imageSrc) {
        overlay.style.opacity = 0;
        overlay.innerHTML = '';
        return;
      }

      const keyMode = KEY_MODES[dsk.keyMode];
      const useDVE = dsk.dveEnabled;
      const wrapStart = useDVE ? dveWrapperStart(dsk) : '';
      const wrapEnd = useDVE ? '</div>' : '';

      if (!keyMode) {
        overlay.style.opacity = 0;
        overlay.innerHTML = '';
        return;
      }

      if (keyMode === 'SELF') {
        const image = SOURCE_IMAGES_ALPHA[sourceName] || imageSrc;
        overlay.innerHTML = `${wrapStart}<img src="${image}" style="${OVERLAY_IMAGE_STYLE}" alt="${sourceName}">${wrapEnd}`;
        overlay.style.opacity = 1;
        return;
      }

      if (keyMode === 'LUMA') {
        const canvasId = `luma-canvas-${index}`;
        overlay.innerHTML = `${wrapStart}<canvas id="${canvasId}" style="width:100%;height:100%;"></canvas>${wrapEnd}`;
        overlay.style.opacity = 1;
        drawProcessedOverlay(canvasId, imageSrc, applyLumaKey);
        return;
      }

      if (keyMode === 'CHR') {
        const canvasId = `chr-canvas-${index}`;
        overlay.innerHTML = `${wrapStart}<canvas id="${canvasId}" style="width:100%;height:100%;"></canvas>${wrapEnd}`;
        overlay.style.opacity = 1;
        drawProcessedOverlay(canvasId, imageSrc, (data) => applyChromaKey(data, dsk.chrColor));
      }
    });
  }

  function updateDSKUI() {
    dom.dskSelectButtons.forEach((button, index) => {
      button.className = `dsk-btn${index === state.activeDSK ? ' dsk-sel-active' : ''}`;
      setPressed(button, index === state.activeDSK);
    });

    updateRowStates('dsk-src-btn', currentDsk().sourceIndex, 'dsk-src-active');

    state.dskState.forEach((dsk, index) => {
      const sourceName = getSourceName(dsk.sourceIndex);
      const modeName = KEY_MODES[dsk.keyMode] || 'OFF';
      const dveSuffix = dsk.dveEnabled ? '+DVE' : '';
      const info = dom.dskInfoEls[index];
      const cutButton = dom.dskCutButtons[index];

      info.innerHTML = `<span class="dsk-info-source">${sourceName}</span><span class="dsk-info-mode">${modeName}${dveSuffix}</span>`;
      info.className = `dsk-info${dsk.active ? ' dsk-info-active' : ''}`;

      cutButton.className = `dsk-btn${dsk.active ? ' dsk-key-on' : ''}`;
      setPressed(cutButton, dsk.active);
    });
  }

  function requestFullscreen(target) {
    const request = target.requestFullscreen || target.webkitRequestFullscreen || target.mozRequestFullScreen || target.msRequestFullscreen;
    if (!request) return Promise.resolve();
    try {
      const result = request.call(target);
      return result && typeof result.catch === 'function' ? result.catch(() => {}) : Promise.resolve();
    } catch {
      return Promise.resolve();
    }
  }

  function exitFullscreen() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
    if (!exit) return Promise.resolve();
    try {
      const result = exit.call(document);
      return result && typeof result.catch === 'function' ? result.catch(() => {}) : Promise.resolve();
    } catch {
      return Promise.resolve();
    }
  }

  function updateFullscreenButton() {
    dom.fullscreenButton.textContent = document.fullscreenElement || document.webkitFullscreenElement ? EXIT_FULLSCREEN_LABEL : FULLSCREEN_LABEL;
    scheduleLayout();
  }

  function enterFullscreenAndStart() {
    requestFullscreen(document.documentElement);
    dismissWelcome();
  }

  function dismissWelcome() {
    dom.welcomeOverlay.classList.remove('welcome-show');
    dom.modeFreeplayButton.focus();
    scheduleLayout();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) exitFullscreen();
    else requestFullscreen(document.documentElement);
  }

  function detectDevice() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    const portrait = height > width;
    const ua = navigator.userAgent.toLowerCase();
    const isMobile = /iphone|ipod|android.*mobile|windows phone/i.test(ua);
    const isTablet = /ipad|android(?!.*mobile)/i.test(ua) || (touch && Math.min(width, height) >= 600);

    let device = 'desktop';
    if (isMobile || (touch && Math.min(width, height) < 600)) device = 'phone';
    else if (isTablet) device = 'tablet';

    return { device, portrait, width, height };
  }

  function applyLayout() {
    const info = detectDevice();

    dom.wrapper.className = '';
    dom.panel.className = '';
    dom.wrapper.classList.add(`layout-${info.device}`);
    if (info.portrait) dom.wrapper.classList.add('portrait');

    if (dom.deviceBadge) {
      dom.deviceBadge.textContent = `${info.device.toUpperCase()}${info.portrait ? ' · Portrait' : ' · Landscape'} · ${info.width}×${info.height}`;
    }

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Temporarily hide optional DSK sub-panels so they don't inflate the
    // measured height. This keeps the scale factor stable when DVE / CHR
    // controls are toggled open.
    const dveVis = dom.dveControls.classList.contains('dve-visible');
    const chrVis = dom.chrControls.classList.contains('chr-visible');
    if (dveVis) dom.dveControls.style.display = 'none';
    if (chrVis) dom.chrControls.style.display = 'none';
    dom.panel.style.maxHeight = 'none';

    if (info.device === 'phone') {
      dom.wrapper.style.width = `${PHONE_WIDTH}px`;
      dom.wrapper.style.minWidth = `${PHONE_WIDTH}px`;
      dom.wrapper.style.transformOrigin = 'top center';
      dom.wrapper.style.transform = 'none';
      document.body.style.padding = '0';

      const baseHeight = dom.wrapper.scrollHeight;
      if (dveVis) dom.dveControls.style.display = '';
      if (chrVis) dom.chrControls.style.display = '';

      const scale = Math.min(viewportWidth / PHONE_WIDTH, viewportHeight / baseHeight);
      dom.wrapper.style.transform = `scale(${scale})`;
      document.body.style.height = `${Math.round(baseHeight * scale)}px`;
      document.body.style.overflow = 'hidden';

      const panelTop = dom.panel.offsetTop;
      const available = (viewportHeight / scale) - panelTop - 6;
      if (available > 80) dom.panel.style.maxHeight = `${Math.round(available)}px`;
      return;
    }

    dom.wrapper.style.width = `${DESKTOP_WIDTH}px`;
    dom.wrapper.style.minWidth = `${DESKTOP_WIDTH}px`;
    dom.wrapper.style.transformOrigin = 'top center';
    dom.wrapper.style.transform = 'none';
    document.body.style.padding = '0';
    document.body.style.overflow = 'hidden';

    const baseHeight = dom.wrapper.scrollHeight;
    if (dveVis) dom.dveControls.style.display = '';
    if (chrVis) dom.chrControls.style.display = '';

    const scale = Math.min(viewportWidth / DESKTOP_WIDTH, viewportHeight / baseHeight, 1);
    dom.wrapper.style.transform = `scale(${scale})`;
    document.body.style.height = `${Math.round(baseHeight * scale)}px`;

    // Constrain panel height so DSK section scrolls instead of the
    // entire interface shrinking when DVE / CHR controls are visible.
    const panelTop = dom.panel.offsetTop;
    const available = (viewportHeight / scale) - panelTop - 6;
    if (available > 80) dom.panel.style.maxHeight = `${Math.round(available)}px`;
  }

  function setQuizButtonVisibility({ start = false, check = false, skip = false } = {}) {
    showWhen(dom.quizStartButton, start);
    showWhen(dom.quizCheckButton, check);
    showWhen(dom.quizSkipButton, skip);
  }

  function resetSingleDsk(dsk) {
    Object.assign(dsk, createDefaultDskState());
  }

  function resetSwitcherState() {
    state.pgmIndex = DEFAULT_SOURCE_INDEX;
    state.pvwIndex = DEFAULT_SOURCE_INDEX;
    state.dskState.forEach(resetSingleDsk);
    state.activeDSK = 0;
    state.activeKeyMode = 0;
    state.activeDveEnabled = false;

    refreshKeyTypeButtons();
    updateMainBusUI();
    updateDSKUI();
    updateDSKOverlays();
    updateDVEControlsVisibility();
    updateCHRControlsVisibility();
  }

  function resetQuiz() {
    state.quizQuestions = [];
    state.quizCurrent = 0;
    state.quizScore = 0;
    state.quizResults = [];
    dom.quizQuestionNum.textContent = '1/10';
    dom.quizScoreDisplay.textContent = 'Score: 0';
    dom.quizTimer.textContent = '0:00';
    dom.quizPrompt.textContent = 'Press START to begin the quiz';
    dom.quizPrompt.style.color = '#f5a623';
    setQuizButtonVisibility({ start: true, check: false, skip: false });
  }

  const QUIZ_POOL = {
    basic: [
      { prompt: 'Select CAM 1 on Preview', check: () => state.pvwIndex === 0 },
      { prompt: 'Select CAM 2 on Preview', check: () => state.pvwIndex === 1 },
      { prompt: 'Select CAM 3 on Preview', check: () => state.pvwIndex === 2 },
      { prompt: 'Select CPU on Preview', check: () => state.pvwIndex === 3 },
      { prompt: 'Select GFX on Preview', check: () => state.pvwIndex === 4 },
      { prompt: 'Put CAM 1 on Program', check: () => state.pgmIndex === 0 },
      { prompt: 'Put CAM 2 on Program', check: () => state.pgmIndex === 1 },
      { prompt: 'Put CAM 3 on Program', check: () => state.pgmIndex === 2 },
      { prompt: 'Select BARS on Preview', check: () => state.pvwIndex === 9 },
      { prompt: 'Put GFX on Program', check: () => state.pgmIndex === 4 },
    ],
    dsk: [
      { prompt: 'Assign M1 to DSK 1', check: () => state.dskState[0].sourceIndex === 5 },
      { prompt: 'Assign M2 to DSK 2', check: () => state.dskState[1].sourceIndex === 6 },
      { prompt: 'Assign GFX to DSK 3', check: () => state.dskState[2].sourceIndex === 4 },
      { prompt: 'Assign M1 to DSK 2', check: () => state.dskState[1].sourceIndex === 5 },
      { prompt: 'Assign CAM 1 to DSK 4', check: () => state.dskState[3].sourceIndex === 0 },
      { prompt: 'Turn on DSK 1 (CUT)', check: () => state.dskState[0].active === true },
      { prompt: 'Turn on DSK 2 (CUT)', check: () => state.dskState[1].active === true },
      { prompt: 'Turn off DSK 1', check: () => state.dskState[0].active === false },
      { prompt: 'Turn on DSK 3', check: () => state.dskState[2].active === true },
      { prompt: 'Turn off all DSKs', check: () => state.dskState.every((dsk) => !dsk.active) },
    ],
    keytype: [
      { prompt: 'Set DSK 1 to LUMA key', check: () => state.dskState[0].keyMode === 1 },
      { prompt: 'Set DSK 2 to CHR key', check: () => state.dskState[1].keyMode === 2 },
      { prompt: 'Set DSK 1 to SELF key', check: () => state.dskState[0].keyMode === 0 },
      { prompt: 'Set DSK 3 to LUMA key', check: () => state.dskState[2].keyMode === 1 },
      { prompt: 'Set DSK 2 to SELF key', check: () => state.dskState[1].keyMode === 0 },
      { prompt: 'Set DSK 4 to CHR key', check: () => state.dskState[3].keyMode === 2 },
      { prompt: 'Enable DVE on DSK 1', check: () => state.dskState[0].dveEnabled === true },
      { prompt: 'Enable DVE on DSK 2', check: () => state.dskState[1].dveEnabled === true },
      { prompt: 'Disable DVE on DSK 1', check: () => state.dskState[0].dveEnabled === false },
      {
        prompt: 'Set CHR to Blue on DSK 1',
        check: () => {
          selectDSK(0);
          return state.dskState[0].chrColor === 'blue' && state.dskState[0].keyMode === 2;
        },
      },
    ],
    dve: [
      { prompt: 'Set DSK 1 DVE size to 50% or larger', check: () => state.dskState[0].dveEnabled && state.dskState[0].dveSize >= 50 },
      { prompt: 'Set DSK 1 DVE size to 30% or smaller', check: () => state.dskState[0].dveEnabled && state.dskState[0].dveSize <= 30 },
      { prompt: 'Reset DSK 1 DVE to center at 100%', check: () => state.dskState[0].dveEnabled && state.dskState[0].dveSize === 100 && state.dskState[0].dveX === 50 && state.dskState[0].dveY === 50 },
      { prompt: 'Move DSK 1 DVE to the left side (X under 25%)', check: () => state.dskState[0].dveEnabled && state.dskState[0].dveX < 25 },
      { prompt: 'Move DSK 1 DVE to the right side (X over 75%)', check: () => state.dskState[0].dveEnabled && state.dskState[0].dveX > 75 },
    ],
    combined: [
      { prompt: 'Put CAM 1 on Preview and CUT to Program', check: () => state.pgmIndex === 0 },
      { prompt: 'Select CAM 2 on Preview, then dissolve to Program', check: () => state.pgmIndex === 1 },
      { prompt: 'Assign M1 to DSK 1, set LUMA key, and turn it on', check: () => state.dskState[0].sourceIndex === 5 && state.dskState[0].keyMode === 1 && state.dskState[0].active },
      { prompt: 'Assign M2 to DSK 2, set SELF key, and CUT it on', check: () => state.dskState[1].sourceIndex === 6 && state.dskState[1].keyMode === 0 && state.dskState[1].active },
      { prompt: 'Put CAM 3 on Program with GFX on DSK 1 using SELF key', check: () => state.pgmIndex === 2 && state.dskState[0].sourceIndex === 4 && state.dskState[0].keyMode === 0 && state.dskState[0].active },
      { prompt: 'Enable DVE on DSK 1 with CAM 2 as source', check: () => state.dskState[0].dveEnabled && state.dskState[0].sourceIndex === 1 },
      { prompt: 'Turn off all DSKs and put BLK on Program', check: () => state.pgmIndex === 8 && state.dskState.every((dsk) => !dsk.active) },
      { prompt: 'Set DSK 1 to M1 with LUMA key + DVE enabled', check: () => state.dskState[0].sourceIndex === 5 && state.dskState[0].keyMode === 1 && state.dskState[0].dveEnabled },
    ],
  };

  function setMode(mode) {
    state.quizMode = mode === 'quiz';

    dom.modeFreeplayButton.className = `mode-btn${!state.quizMode ? ' mode-active' : ''}`;
    dom.modeQuizButton.className = `mode-btn${state.quizMode ? ' mode-active' : ''}`;
    setPressed(dom.modeFreeplayButton, !state.quizMode);
    setPressed(dom.modeQuizButton, state.quizMode);

    if (state.quizMode) {
      dom.quizBar.classList.add('quiz-visible');
      resetSwitcherState();
      dom.quizNameOverlay.classList.add('show');
      scheduleLayout();
      setTimeout(() => dom.quizNameInput.focus(), 50);
      return;
    }

    dom.quizBar.classList.remove('quiz-visible');
    dom.quizNameOverlay.classList.remove('show');
    dom.quizResultsOverlay.classList.remove('show');
    stopQuizTimer();
    resetQuiz();
    scheduleLayout();
    setTimeout(() => dom.modeFreeplayButton.focus(), 50);
  }

  function submitQuizName() {
    const name = dom.quizNameInput.value.trim();
    if (!name) {
      dom.quizNameInput.classList.add('input-error');
      return;
    }

    dom.quizNameInput.classList.remove('input-error');
    state.quizName = name;
    dom.quizNameOverlay.classList.remove('show');
    dom.quizPrompt.textContent = 'Press START to begin the quiz';
    dom.quizPrompt.style.color = '#f5a623';
    setQuizButtonVisibility({ start: true, check: false, skip: false });
  }

  function buildQuizQuestions() {
    const pool = Object.entries(QUIZ_POOL).flatMap(([category, questions]) => (
      questions.map((question) => ({ ...question, category }))
    ));

    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const selected = [];
    const categoryCounts = {};

    pool.forEach((question) => {
      if (selected.length >= 10) return;
      const count = categoryCounts[question.category] || 0;
      if (count < 3) {
        selected.push(question);
        categoryCounts[question.category] = count + 1;
      }
    });

    if (selected.length < 10) {
      pool.forEach((question) => {
        if (selected.length >= 10) return;
        if (!selected.includes(question)) selected.push(question);
      });
    }

    return selected.slice(0, 10);
  }

  function startQuiz() {
    resetSwitcherState();
    state.quizQuestions = buildQuizQuestions();
    state.quizCurrent = 0;
    state.quizScore = 0;
    state.quizResults = [];
    state.quizStartTime = Date.now();

    setQuizButtonVisibility({ start: false, check: true, skip: true });
    startQuizTimer();
    showQuestion();
  }

  function showQuestion() {
    if (state.quizCurrent >= state.quizQuestions.length) {
      endQuiz();
      return;
    }

    const question = state.quizQuestions[state.quizCurrent];
    dom.quizQuestionNum.textContent = `${state.quizCurrent + 1}/10`;
    dom.quizScoreDisplay.textContent = `Score: ${state.quizScore}`;
    dom.quizPrompt.textContent = question.prompt;
    dom.quizPrompt.style.color = '#f5a623';
  }

  function checkAnswer() {
    if (state.quizCurrent >= state.quizQuestions.length) return;

    const question = state.quizQuestions[state.quizCurrent];
    const correct = question.check();

    if (correct) {
      state.quizScore += 1;
      state.quizResults.push({ prompt: question.prompt, category: question.category, result: 'CORRECT' });
      dom.panel.classList.add('quiz-correct');
      dom.quizPrompt.textContent = '✓ CORRECT!';
      dom.quizPrompt.style.color = '#00cc00';
    } else {
      state.quizResults.push({ prompt: question.prompt, category: question.category, result: 'INCORRECT' });
      dom.panel.classList.add('quiz-wrong');
      dom.quizPrompt.textContent = '✗ INCORRECT';
      dom.quizPrompt.style.color = '#ff4444';
    }

    dom.quizScoreDisplay.textContent = `Score: ${state.quizScore}`;

    setTimeout(() => {
      dom.panel.classList.remove('quiz-correct', 'quiz-wrong');
      state.quizCurrent += 1;
      resetSwitcherState();
      showQuestion();
    }, 1200);
  }

  function skipQuestion() {
    if (state.quizCurrent >= state.quizQuestions.length) return;

    const question = state.quizQuestions[state.quizCurrent];
    state.quizResults.push({ prompt: question.prompt, category: question.category, result: 'SKIPPED' });
    state.quizCurrent += 1;
    resetSwitcherState();
    showQuestion();
  }

  function startQuizTimer() {
    stopQuizTimer();
    state.quizTimerInterval = setInterval(() => {
      dom.quizTimer.textContent = formatElapsed(getElapsedQuizSeconds());
    }, 1000);
  }

  function stopQuizTimer() {
    if (!state.quizTimerInterval) return;
    clearInterval(state.quizTimerInterval);
    state.quizTimerInterval = null;
  }

  function emailResults() {
    const summary = getQuizSummary();
    const formData = {
      _subject: `Virtual Switcher Quiz - ${state.quizName} - ${state.quizScore}/10`,
      student_name: state.quizName,
      score: `${state.quizScore}/10`,
      time: summary.timeString,
      date: new Date().toLocaleString(),
      confirmation_code: summary.code,
      breakdown: summary.breakdownText,
    };

    fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(formData),
    })
      .then((response) => {
        if (response.ok) console.log('Quiz results sent successfully via Formspree');
        else console.error('Formspree submission failed:', response.status);
      })
      .catch((error) => {
        console.error('Formspree error:', error);
      });
  }

  function endQuiz() {
    stopQuizTimer();
    const summary = getQuizSummary();

    setQuizButtonVisibility({ start: false, check: false, skip: false });
    dom.quizPrompt.textContent = `Quiz Complete! ${state.quizScore}/10`;

    dom.quizResultsName.textContent = state.quizName;
    dom.quizResultsScore.textContent = `${state.quizScore} / 10`;
    dom.quizResultsTime.textContent = `Time: ${summary.timeString}`;
    dom.quizResultsCode.innerHTML = `Confirmation Code: <strong>${summary.code}</strong>`;
    dom.quizResultsBreakdown.innerHTML = summary.breakdownMarkup;

    emailResults();
    dom.quizResultsOverlay.classList.add('show');
    setTimeout(() => dom.quizResultsDialog.focus(), 50);
  }

  function bindEvents() {
    document.addEventListener('fullscreenchange', updateFullscreenButton);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('orientationchange', () => scheduleLayout());
    window.addEventListener('load', () => {
      applyLayout();
      dom.welcomeOverlay.classList.add('welcome-show');
      setTimeout(() => dom.welcomeDialog.focus(), 100);
    });

    dom.quizNameInput.addEventListener('input', () => {
      dom.quizNameInput.classList.remove('input-error');
    });

    dom.quizNameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') submitQuizName();
    });

    dom.dveSizeSlider.addEventListener('input', (event) => setDVESize(event.target.value));
  }

  function init() {
    buildDynamicRows();
    refreshKeyTypeButtons();
    updateMainBusUI();
    updateDSKUI();
    updateDSKOverlays();
    updateDVEControlsVisibility();
    updateCHRControlsVisibility();
    resetQuiz();
    applyLayout();
    bindEvents();
  }

  Object.assign(window, {
    selectPgm,
    selectPvw,
    doCut,
    doDissolve,
    selectKeyMode,
    toggleDVE,
    setChrColor,
    selectDSK,
    selectDSKSource,
    dskCutChannel,
    dskAutoChannel,
    nudgeDVE,
    resetDVE,
    setDVESize,
    enterFullscreenAndStart,
    dismissWelcome,
    toggleFullscreen,
    setMode,
    submitQuizName,
    startQuiz,
    checkAnswer,
    skipQuestion,
  });

  init();
})();
