// Per-User Customizable Mobile Touch Controls & Draggable HUD Layout Editor
// Supports dragging (setPointerCapture), keyboard & D-Pad precision movement,
// Size (50%-200%), Opacity (10%-100%), Visibility toggles, Presets, and Multi-Touch Aim + Move + Claw Fire!

const STORAGE_KEY = 'cs2_dust2_hud_layout_v1';

export const DEFAULT_CONTROLS_CONFIG = {
  joystick:  { id: 'joystick',  label: 'Джойстик ходьбы', xPct: 14, yPct: 74, scale: 1.0,  opacity: 0.78, visible: true, baseSize: 132 },
  fireRight: { id: 'fireRight', label: 'Огонь (Справа)',  xPct: 84, yPct: 72, scale: 1.12, opacity: 0.86, visible: true, baseSize: 84 },
  fireLeft:  { id: 'fireLeft',  label: 'Огонь 2 (Клоу)',  xPct: 15, yPct: 33, scale: 0.95, opacity: 0.75, visible: true, baseSize: 70 },
  scope:     { id: 'scope',     label: 'Прицел / Зум',    xPct: 92, yPct: 52, scale: 0.95, opacity: 0.80, visible: true, baseSize: 60 },
  jump:      { id: 'jump',      label: 'Прыжок',          xPct: 93, yPct: 70, scale: 0.95, opacity: 0.80, visible: true, baseSize: 60 },
  crouch:    { id: 'crouch',    label: 'Присед',          xPct: 74, yPct: 86, scale: 0.95, opacity: 0.80, visible: true, baseSize: 58 },
  reload:    { id: 'reload',    label: 'Перезарядка',     xPct: 73, yPct: 57, scale: 0.92, opacity: 0.78, visible: true, baseSize: 56 },
  useAction: { id: 'useAction', label: 'Плент / Дефьюз',  xPct: 62, yPct: 73, scale: 1.0,  opacity: 0.88, visible: true, baseSize: 62 },
  weaponBar: { id: 'weaponBar', label: 'Слоты оружия',    xPct: 50, yPct: 89, scale: 1.0,  opacity: 0.84, visible: true, baseSize: 52 },
  buyBtn:    { id: 'buyBtn',    label: 'Магазин ($)',     xPct: 89, yPct: 14, scale: 0.95, opacity: 0.85, visible: true, baseSize: 54 },
  scoreBtn:  { id: 'scoreBtn',  label: 'Счёт / Боты',     xPct: 79, yPct: 14, scale: 0.92, opacity: 0.82, visible: true, baseSize: 52 }
};

export const HUD_PRESETS = {
  standard: DEFAULT_CONTROLS_CONFIG,
  claw4: {
    ...DEFAULT_CONTROLS_CONFIG,
    joystick:  { ...DEFAULT_CONTROLS_CONFIG.joystick,  xPct: 15, yPct: 76, scale: 1.08, opacity: 0.72 },
    fireLeft:  { ...DEFAULT_CONTROLS_CONFIG.fireLeft,  xPct: 14, yPct: 24, scale: 1.18, opacity: 0.85, visible: true },
    scope:     { ...DEFAULT_CONTROLS_CONFIG.scope,     xPct: 87, yPct: 24, scale: 1.12, opacity: 0.85 },
    fireRight: { ...DEFAULT_CONTROLS_CONFIG.fireRight, xPct: 83, yPct: 73, scale: 1.05, opacity: 0.80 },
    jump:      { ...DEFAULT_CONTROLS_CONFIG.jump,      xPct: 93, yPct: 58, scale: 1.02, opacity: 0.80 },
    crouch:    { ...DEFAULT_CONTROLS_CONFIG.crouch,    xPct: 93, yPct: 78, scale: 1.02, opacity: 0.80 }
  },
  large: Object.fromEntries(
    Object.entries(DEFAULT_CONTROLS_CONFIG).map(([k, v]) => [
      k,
      { ...v, scale: Math.min(1.65, Number((v.scale * 1.28).toFixed(2))), opacity: 0.92 }
    ])
  )
};

export function syncRangeSliderCss(slider) {
  if (!slider) return;
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '100');
  slider.style.setProperty('--control-value', slider.value);
}

export class TouchControlsAndEditor {
  constructor(callbacks) {
    this.cb = callbacks;
    this.editMode = false;
    this.selectedId = 'fireRight';
    this.forceShowOnDesktop = true; // Always show customizable buttons so user can see/use/edit immediately
    this.sensitivity = 1.0;
    this.crouchToggleMode = true;

    this.layout = this.loadLayout();
    this.elements = new Map();

    // Live gameplay touch state
    this.moveVector = { forward: 0, strafe: 0 };
    this.isFiring = false;
    this.isJumping = false;
    this.isCrouching = false;
    this.isUsing = false;

    this.joyPointerId = null;
    this.lookPointerId = null;
    this.firePointers = new Set();
    this.lastLookX = 0;
    this.lastLookY = 0;

    this.initDOM();
    this.applyAllStyles();
    window.addEventListener('resize', () => this.applyAllStyles());
  }

  loadLayout() {
    const cloned = structuredClone(DEFAULT_CONTROLS_CONFIG);
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloned;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed._sensitivity === 'number') {
          this.sensitivity = Math.max(0.2, Math.min(3.0, parsed._sensitivity));
        }
        for (const key of Object.keys(cloned)) {
          if (parsed[key]) {
            cloned[key] = {
              ...cloned[key],
              xPct: Math.max(4, Math.min(96, Number(parsed[key].xPct ?? cloned[key].xPct))),
              yPct: Math.max(6, Math.min(94, Number(parsed[key].yPct ?? cloned[key].yPct))),
              scale: Math.max(0.5, Math.min(2.0, Number(parsed[key].scale ?? cloned[key].scale))),
              opacity: Math.max(0.1, Math.min(1.0, Number(parsed[key].opacity ?? cloned[key].opacity))),
              visible: parsed[key].visible !== undefined ? Boolean(parsed[key].visible) : cloned[key].visible
            };
          }
        }
      }
    } catch {
      // Fallback to defaults silently if storage unavailable
    }
    return cloned;
  }

  saveLayout() {
    try {
      const payload = { ...this.layout, _sensitivity: this.sensitivity };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  initDOM() {
    this.layer = document.getElementById('touch-controls-layer');
    this.lookZone = document.getElementById('touch-look-zone');
    this.liveAnnouncer = document.getElementById('hud-live-announcer');

    for (const id of Object.keys(this.layout)) {
      const el = document.getElementById(`ctrl-${id}`);
      if (!el) continue;
      this.elements.set(id, el);
      this.bindEditableDraggable(id, el);
    }

    this.bindGameplayControls();
    this.bindEditorInspector();
  }

  // Modern Web Guidance compliant pointer-captured drag + keyboard arrows
  bindEditableDraggable(id, el) {
    let offsetX = 0;
    let offsetY = 0;
    let moved = false;
    let startX = 0;
    let startY = 0;

    el.addEventListener('pointerdown', (e) => {
      if (!this.editMode) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      this.selectControl(id);
      const rect = el.getBoundingClientRect();
      offsetX = e.clientX - (rect.left + rect.width / 2);
      offsetY = e.clientY - (rect.top + rect.height / 2);
      startX = e.clientX;
      startY = e.clientY;
      moved = false;
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.editMode || !el.hasPointerCapture(e.pointerId)) return;
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 4) return;
      moved = true;
      el.classList.add('dragging');
      this.moveControlCenterPx(id, e.clientX - offsetX, e.clientY - offsetY);
    });

    const endDrag = () => {
      if (el.classList.contains('dragging')) {
        el.classList.remove('dragging');
        this.saveLayout();
        this.announce(`${this.layout[id].label} перемещена`);
      }
    };
    el.addEventListener('lostpointercapture', endDrag);

    el.addEventListener('keydown', (e) => {
      if (!this.editMode) return;
      const step = e.shiftKey ? 30 : 15;
      const deltas = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step]
      };
      if (!deltas[e.key]) return;
      e.preventDefault();
      this.selectControl(id);
      this.nudgeSelectedPx(deltas[e.key][0], deltas[e.key][1]);
    });
  }

  moveControlCenterPx(id, cx, cy) {
    const el = this.elements.get(id);
    const cfg = this.layout[id];
    if (!el || !cfg) return;

    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(240, window.innerHeight);
    const halfW = (el.offsetWidth * cfg.scale) / 2;
    const halfH = (el.offsetHeight * cfg.scale) / 2;

    const clampedX = Math.max(halfW + 4, Math.min(vw - halfW - 4, cx));
    const clampedY = Math.max(halfH + 4, Math.min(vh - halfH - 4, cy));

    cfg.xPct = Number(((clampedX / vw) * 100).toFixed(2));
    cfg.yPct = Number(((clampedY / vh) * 100).toFixed(2));
    this.applyControlStyle(id);
    this.updateInspectorValues();
  }

  nudgeSelectedPx(dx, dy) {
    const cfg = this.layout[this.selectedId];
    if (!cfg) return;
    const cx = (cfg.xPct / 100) * window.innerWidth + dx;
    const cy = (cfg.yPct / 100) * window.innerHeight + dy;
    this.moveControlCenterPx(this.selectedId, cx, cy);
    this.saveLayout();
    this.announce(`${cfg.label} сдвинута`);
  }

  announce(msg) {
    if (!this.liveAnnouncer) return;
    this.liveAnnouncer.textContent = msg;
    clearTimeout(this._announceTimer);
    this._announceTimer = setTimeout(() => {
      if (this.liveAnnouncer) this.liveAnnouncer.textContent = '';
    }, 1100);
  }

  applyControlStyle(id) {
    const el = this.elements.get(id);
    const cfg = this.layout[id];
    if (!el || !cfg) return;

    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(240, window.innerHeight);
    const baseW = el.offsetWidth || cfg.baseSize || 64;
    const baseH = el.offsetHeight || cfg.baseSize || 64;
    const halfW = (baseW * cfg.scale) / 2;
    const halfH = (baseH * cfg.scale) / 2;

    const cx = Math.max(halfW + 4, Math.min(vw - halfW - 4, (cfg.xPct / 100) * vw));
    const cy = Math.max(halfH + 4, Math.min(vh - halfH - 4, (cfg.yPct / 100) * vh));

    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
    el.style.opacity = this.editMode
      ? (cfg.visible ? String(Math.max(0.32, cfg.opacity)) : '0.22')
      : String(cfg.opacity);

    if (!cfg.visible && !this.editMode) {
      el.classList.add('ctrl-hidden');
    } else {
      el.classList.remove('ctrl-hidden');
    }

    el.classList.toggle('ctrl-ghost-disabled', this.editMode && !cfg.visible);
    el.classList.toggle('ctrl-selected', this.editMode && this.selectedId === id);
  }

  applyAllStyles() {
    for (const id of Object.keys(this.layout)) {
      this.applyControlStyle(id);
    }
  }

  setEditMode(active) {
    this.editMode = Boolean(active);
    document.body.classList.toggle('hud-editing', this.editMode);
    const panel = document.getElementById('hud-editor-panel');
    if (panel) panel.hidden = !this.editMode;

    // Reset active touch states when toggling editor
    this.moveVector.forward = 0;
    this.moveVector.strafe = 0;
    this.isFiring = false;
    this.firePointers.clear();
    this.joyPointerId = null;
    this.lookPointerId = null;

    for (const [, el] of this.elements) {
      el.tabIndex = this.editMode ? 0 : -1;
    }

    this.selectControl(this.selectedId);
    this.applyAllStyles();
  }

  selectControl(id) {
    if (!this.layout[id]) return;
    this.selectedId = id;
    this.applyAllStyles();
    this.updateInspectorValues();
  }

  bindEditorInspector() {
    const scaleSlider = document.getElementById('hud-scale-slider');
    const opacitySlider = document.getElementById('hud-opacity-slider');
    const sensSlider = document.getElementById('hud-sens-slider');
    const visibleCheck = document.getElementById('hud-visible-checkbox');
    const presetSelect = document.getElementById('hud-preset-select');

    if (scaleSlider) {
      scaleSlider.addEventListener('input', () => {
        const cfg = this.layout[this.selectedId];
        if (!cfg) return;
        cfg.scale = Number((Number(scaleSlider.value) / 100).toFixed(2));
        syncRangeSliderCss(scaleSlider);
        scaleSlider.setAttribute('aria-valuetext', `${scaleSlider.value}%`);
        document.getElementById('hud-scale-val').textContent = `${scaleSlider.value}%`;
        this.applyControlStyle(this.selectedId);
        this.saveLayout();
      });
    }

    if (opacitySlider) {
      opacitySlider.addEventListener('input', () => {
        const cfg = this.layout[this.selectedId];
        if (!cfg) return;
        cfg.opacity = Number((Number(opacitySlider.value) / 100).toFixed(2));
        syncRangeSliderCss(opacitySlider);
        opacitySlider.setAttribute('aria-valuetext', `${opacitySlider.value}%`);
        document.getElementById('hud-opacity-val').textContent = `${opacitySlider.value}%`;
        this.applyControlStyle(this.selectedId);
        this.saveLayout();
      });
    }

    if (sensSlider) {
      sensSlider.value = String(Math.round(this.sensitivity * 100));
      syncRangeSliderCss(sensSlider);
      document.getElementById('hud-sens-val').textContent = `${sensSlider.value}%`;
      sensSlider.addEventListener('input', () => {
        this.sensitivity = Number(sensSlider.value) / 100;
        syncRangeSliderCss(sensSlider);
        sensSlider.setAttribute('aria-valuetext', `${sensSlider.value}%`);
        document.getElementById('hud-sens-val').textContent = `${sensSlider.value}%`;
        this.saveLayout();
      });
    }

    if (visibleCheck) {
      visibleCheck.addEventListener('change', () => {
        const cfg = this.layout[this.selectedId];
        if (!cfg || this.selectedId === 'joystick') {
          visibleCheck.checked = true;
          return;
        }
        cfg.visible = visibleCheck.checked;
        this.applyControlStyle(this.selectedId);
        this.saveLayout();
      });
    }

    if (presetSelect) {
      presetSelect.addEventListener('change', () => {
        const preset = HUD_PRESETS[presetSelect.value];
        if (!preset) return;
        this.layout = structuredClone(preset);
        this.applyAllStyles();
        this.updateInspectorValues();
        this.saveLayout();
      });
    }

    document.getElementById('btn-hud-nudge-left')?.addEventListener('click', () => this.nudgeSelectedPx(-14, 0));
    document.getElementById('btn-hud-nudge-right')?.addEventListener('click', () => this.nudgeSelectedPx(14, 0));
    document.getElementById('btn-hud-nudge-up')?.addEventListener('click', () => this.nudgeSelectedPx(0, -14));
    document.getElementById('btn-hud-nudge-down')?.addEventListener('click', () => this.nudgeSelectedPx(0, 14));

    document.getElementById('btn-hud-reset')?.addEventListener('click', () => {
      this.layout = structuredClone(DEFAULT_CONTROLS_CONFIG);
      if (presetSelect) presetSelect.value = 'standard';
      this.applyAllStyles();
      this.updateInspectorValues();
      this.saveLayout();
      this.announce('Раскладка кнопок сброшена по умолчанию');
    });

    document.getElementById('btn-hud-save-close')?.addEventListener('click', () => {
      this.saveLayout();
      this.setEditMode(false);
      this.cb.onCloseEditor?.();
    });
  }

  updateInspectorValues() {
    const cfg = this.layout[this.selectedId];
    if (!cfg) return;

    const nameEl = document.getElementById('hud-selected-name');
    if (nameEl) nameEl.textContent = cfg.label;

    const coordsEl = document.getElementById('hud-selected-coords');
    if (coordsEl) coordsEl.textContent = `X: ${Math.round(cfg.xPct)}% · Y: ${Math.round(cfg.yPct)}%`;

    const scaleSlider = document.getElementById('hud-scale-slider');
    if (scaleSlider) {
      const pct = Math.round(cfg.scale * 100);
      scaleSlider.value = String(pct);
      scaleSlider.setAttribute('aria-valuetext', `${pct}%`);
      syncRangeSliderCss(scaleSlider);
      document.getElementById('hud-scale-val').textContent = `${pct}%`;
    }

    const opacitySlider = document.getElementById('hud-opacity-slider');
    if (opacitySlider) {
      const pct = Math.round(cfg.opacity * 100);
      opacitySlider.value = String(pct);
      opacitySlider.setAttribute('aria-valuetext', `${pct}%`);
      syncRangeSliderCss(opacitySlider);
      document.getElementById('hud-opacity-val').textContent = `${pct}%`;
    }

    const visibleCheck = document.getElementById('hud-visible-checkbox');
    if (visibleCheck) {
      visibleCheck.checked = cfg.visible;
      visibleCheck.disabled = this.selectedId === 'joystick';
    }
  }

  // Multi-touch Gameplay Controls (Virtual Joystick + Look Swipe + Dual Fire + Action Buttons)
  bindGameplayControls() {
    const joyEl = this.elements.get('joystick');
    const knobEl = document.getElementById('joystick-knob');

    if (joyEl && knobEl) {
      const updateJoystick = (clientX, clientY) => {
        const rect = joyEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = Math.max(24, rect.width * 0.36);
        let dx = clientX - cx;
        let dy = clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > maxR) {
          dx = (dx / len) * maxR;
          dy = (dy / len) * maxR;
        }
        const invScale = 1 / (this.layout.joystick.scale || 1);
        knobEl.style.transform = `translate(calc(-50% + ${dx * invScale}px), calc(-50% + ${dy * invScale}px))`;
        this.moveVector.strafe = dx / maxR;
        this.moveVector.forward = -dy / maxR;
      };

      joyEl.addEventListener('pointerdown', (e) => {
        if (this.editMode) return;
        e.preventDefault();
        this.joyPointerId = e.pointerId;
        joyEl.setPointerCapture(e.pointerId);
        updateJoystick(e.clientX, e.clientY);
      });

      joyEl.addEventListener('pointermove', (e) => {
        if (this.editMode || e.pointerId !== this.joyPointerId) return;
        updateJoystick(e.clientX, e.clientY);
      });

      const resetJoy = (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        this.joyPointerId = null;
        knobEl.style.transform = 'translate(-50%, -50%)';
        this.moveVector.forward = 0;
        this.moveVector.strafe = 0;
      };
      joyEl.addEventListener('lostpointercapture', resetJoy);
      joyEl.addEventListener('pointerup', resetJoy);
      joyEl.addEventListener('pointercancel', resetJoy);
    }

    // Swipe Look / Aiming Zone across screen background
    if (this.lookZone) {
      this.lookZone.addEventListener('pointerdown', (e) => {
        if (this.editMode) return;
        // On desktop mouse, request PointerLock when clicking canvas if not pressing a touch widget
        if (e.pointerType === 'mouse') {
          this.cb.onRequestPointerLock?.();
          return;
        }
        if (this.lookPointerId !== null) return;
        this.lookPointerId = e.pointerId;
        this.lastLookX = e.clientX;
        this.lastLookY = e.clientY;
        this.lookZone.setPointerCapture(e.pointerId);
      });

      this.lookZone.addEventListener('pointermove', (e) => {
        if (this.editMode || e.pointerId !== this.lookPointerId) return;
        const dx = e.clientX - this.lastLookX;
        const dy = e.clientY - this.lastLookY;
        this.lastLookX = e.clientX;
        this.lastLookY = e.clientY;
        this.cb.onLookDelta?.(dx * 0.0046 * this.sensitivity, dy * 0.0042 * this.sensitivity);
      });

      const endLook = (e) => {
        if (e.pointerId === this.lookPointerId) {
          this.lookPointerId = null;
        }
      };
      this.lookZone.addEventListener('lostpointercapture', endLook);
      this.lookZone.addEventListener('pointerup', endLook);
      this.lookZone.addEventListener('pointercancel', endLook);
    }

    // Left & Right Fire Buttons (Right Fire Button ALSO supports thumb aim-dragging while shooting!)
    ['fireRight', 'fireLeft'].forEach((fid) => {
      const btn = this.elements.get(fid);
      if (!btn) return;
      let fireLookX = 0;
      let fireLookY = 0;

      btn.addEventListener('pointerdown', (e) => {
        if (this.editMode) return;
        e.preventDefault();
        e.stopPropagation();
        this.firePointers.add(e.pointerId);
        this.isFiring = true;
        fireLookX = e.clientX;
        fireLookY = e.clientY;
        btn.classList.add('active-press');
        btn.setPointerCapture(e.pointerId);
        this.cb.onFireTap?.();
      });

      btn.addEventListener('pointermove', (e) => {
        if (this.editMode || !this.firePointers.has(e.pointerId)) return;
        if (fid === 'fireRight') {
          const dx = e.clientX - fireLookX;
          const dy = e.clientY - fireLookY;
          fireLookX = e.clientX;
          fireLookY = e.clientY;
          this.cb.onLookDelta?.(dx * 0.0038 * this.sensitivity, dy * 0.0036 * this.sensitivity);
        }
      });

      const releaseFire = (e) => {
        this.firePointers.delete(e.pointerId);
        if (this.firePointers.size === 0) {
          this.isFiring = false;
          btn.classList.remove('active-press');
        }
      };
      btn.addEventListener('lostpointercapture', releaseFire);
      btn.addEventListener('pointerup', releaseFire);
      btn.addEventListener('pointercancel', releaseFire);
    });

    // Jump Button
    const jumpBtn = this.elements.get('jump');
    jumpBtn?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.isJumping = true;
      jumpBtn.classList.add('active-press');
    });
    const endJump = () => {
      this.isJumping = false;
      jumpBtn?.classList.remove('active-press');
    };
    jumpBtn?.addEventListener('pointerup', endJump);
    jumpBtn?.addEventListener('pointercancel', endJump);

    // Crouch Button (Toggle)
    const crouchBtn = this.elements.get('crouch');
    crouchBtn?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.isCrouching = !this.isCrouching;
      crouchBtn.classList.toggle('toggled-on', this.isCrouching);
    });

    // Scope / ADS Button
    this.elements.get('scope')?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.cb.onToggleScope?.();
    });

    // Reload Button
    this.elements.get('reload')?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.cb.onReload?.();
    });

    // Use / Plant / Defuse Hold Button
    const useBtn = this.elements.get('useAction');
    useBtn?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.isUsing = true;
      useBtn.classList.add('active-press');
      useBtn.setPointerCapture(e.pointerId);
    });
    const endUse = () => {
      this.isUsing = false;
      useBtn?.classList.remove('active-press');
    };
    useBtn?.addEventListener('lostpointercapture', endUse);
    useBtn?.addEventListener('pointerup', endUse);
    useBtn?.addEventListener('pointercancel', endUse);

    // Buy Menu & Scoreboard/Bots Buttons (use click so modal <dialog closedby="any"> never light-dismisses on pointerup)
    this.elements.get('buyBtn')?.addEventListener('click', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.cb.onOpenBuy?.();
    });

    this.elements.get('scoreBtn')?.addEventListener('click', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.cb.onOpenScoreboard?.();
    });

    // Weapon Slot Strip Buttons (1: Primary, 2: Pistol, 3: Knife, 4: Grenade, 5: C4)
    const bar = this.elements.get('weaponBar');
    bar?.querySelectorAll('[data-slot]')?.forEach((slotBtn) => {
      slotBtn.addEventListener('pointerdown', (e) => {
        if (this.editMode) return;
        e.preventDefault();
        e.stopPropagation();
        this.cb.onSelectSlot?.(slotBtn.getAttribute('data-slot'));
      });
    });
  }
}
