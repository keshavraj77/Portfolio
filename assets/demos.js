// Interactive engineering examples for the experience section.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    let s = seed || 1;
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  }

  // Runs fn only while el is on screen. Returns nothing; fn(visible) called on change.
  function onVisible(el, fn) {
    const io = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting && el.closest('details').open)));
    io.observe(el);
    el.closest('details').addEventListener('toggle', (e) => {
      if (!e.target.open) fn(false);
    });
  }

  // A cancellable timeline: every callback scheduled under a generation is dropped when it changes.
  function Timeline(playback = false) {
    let gen = 0,
      ids = [];
    return {
      at(ms, fn) {
        const g = gen;
        ids.push(
          setTimeout(
            () => {
              if (g === gen) fn();
            },
            reduceMotion && !playback ? 0 : ms,
          ),
        );
      },
      reset() {
        gen++;
        ids.forEach(clearTimeout);
        ids = [];
      },
    };
  }

  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  // The comparison lives beyond the lifetime of the first sandbox.
  (function recoveryDemo() {
    const root = $('#recoveryDemo');
    const button = $('[data-recovery]', root);
    const title = $('.sb-outcome strong', root);
    const note = $('.sb-outcome p', root);
    const steps = [
      ['running', title.textContent, note.textContent, button.textContent],
      [
        'stopped',
        'Sandbox A stopped mid-task',
        'Both prices are still saved. A new sandbox can pick up the remaining step.',
        'Resume in sandbox B',
      ],
      [
        'recovered',
        'Sandbox B finished the comparison',
        'The agent reused the saved prices and added delivery. North totals $1,240 and West totals $1,280. North wins by $40.',
        'Start over',
      ],
    ];
    let index = 0;
    button.onclick = () => {
      index = (index + 1) % steps.length;
      [root.dataset.state, title.textContent, note.textContent, button.textContent] = steps[index];
    };
  })();

  // Fictional shipping requests. Changing or repeating a request always starts a new review.
  (function sandboxDemo() {
    const root = $('#sandboxDemo');
    const primary = $('[data-sandbox="primary"]', root);
    const secondary = $('[data-sandbox="secondary"]', root);
    const reset = $('[data-sandbox="reset"]', root);

    function show(weight, state, reason = '') {
      const other = weight === 10 ? 20 : 10;
      let title, description;
      root.dataset.state = state;
      reset.disabled = state === 'review' && weight === 10 && !reason;
      if (state === 'review') {
        title = 'Share ' + weight + ' kg with the rate service?';
        description = reason + 'Only the weight would leave. Supplier names and prices stay in the sandbox.';
        primary.textContent = 'Approve once';
        secondary.textContent = 'Decline';
        primary.onclick = () => show(weight, 'approved');
        secondary.onclick = () => show(weight, 'declined');
      } else {
        const approved = state === 'approved';
        title = approved ? 'Shipping for ' + weight + ' kg costs ' + (weight === 10 ? '$40.' : '$65.') : 'Nothing shared';
        description = approved
          ? 'The platform sent the weight once. The code still has no direct network access.'
          : 'The code can still compare the quotes locally. It has no live shipping rate for this request.';
        primary.textContent = 'Try ' + other + ' kg';
        secondary.textContent = approved ? 'Repeat ' + weight + ' kg' : 'Review again';
        primary.onclick = () => show(other, 'review', approved ? 'A different weight needs fresh approval. ' : '');
        secondary.onclick = () => show(weight, 'review', approved ? 'The previous approval was single-use. ' : '');
      }
      $('.sb-outcome strong', root).textContent = title;
      $('.sb-outcome p', root).textContent = description;
    }
    reset.onclick = () => {
      show(10, 'review');
      primary.focus({ preventScroll: true });
    };
    show(10, 'review');
  })();

  // ───────── voice pipeline demo ─────────
  (function VoiceDemo() {
    const root = $('#voiceDemo');
    if (!root) return;
    const stage = $('.vd-stage', root),
      logEl = $('[data-log]', root);
    const capU = $('[data-cap=user]', root),
      capB = $('[data-cap=bot]', root);
    const btnPlay = $('[data-vd=play]', root),
      btnInt = $('[data-vd=interrupt]', root);
    const NS = 'http://www.w3.org/2000/svg';
    const LAYOUT = {
      h: {
        vb: [960, 300],
        w: 164,
        h: 66,
        nodes: {
          caller: [95, 150],
          vad: [285, 56],
          stt: [480, 56],
          turn: [675, 56],
          brain: [865, 150],
          tts: [580, 246],
        },
      },
      v: {
        vb: [380, 312],
        w: 156,
        h: 58,
        nodes: {
          caller: [92, 42],
          vad: [288, 42],
          stt: [288, 156],
          turn: [288, 270],
          brain: [92, 270],
          tts: [92, 156],
        },
      },
    };
    const INFO = {
      caller: ['Caller', 'phone audio'],
      vad: ['VAD', 'is someone talking?'],
      stt: ['Speech-to-text', 'streaming'],
      turn: ['Turn', 'whose turn is it?'],
      brain: ['Brain', 'agent runtime + LLM'],
      tts: ['Text-to-speech', 'streaming audio'],
    };
    const SEGS = [
      ['caller', 'vad'],
      ['vad', 'stt'],
      ['stt', 'turn'],
      ['turn', 'brain'],
      ['brain', 'tts'],
      ['tts', 'caller'],
    ];
    const TURNS = [
      {
        u: 'Hi, I need to move my dentist appointment to Friday.',
        b: 'Sure. Friday has two open slots, ten in the morning or three in the afternoon. Which one works better for you?',
      },
      { u: 'Three works.', b: "Done. You're booked for Friday at three, and a confirmation text is on its way." },
    ];
    const BARGE = {
      u: 'Actually, wait. Can we do Thursday instead?',
      b: "Of course. Thursday has a four o'clock slot. Should I book that?",
    };

    let layoutKey = null,
      paths = [],
      lens = [],
      nodeEls = {},
      pktLayer;
    function build() {
      const key = stage.clientWidth < 500 ? 'v' : 'h';
      if (key === layoutKey) return;
      layoutKey = key;
      const L = LAYOUT[key];
      stage.innerHTML = '';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${L.vb[0]} ${L.vb[1]}`);
      svg.setAttribute('class', 'lay-' + key);
      paths = [];
      lens = [];
      nodeEls = {};
      SEGS.forEach(([a, b]) => {
        const [ax, ay] = L.nodes[a],
          [bx, by] = L.nodes[b];
        const d =
          key === 'h'
            ? `M${ax} ${ay} C${(ax + bx) / 2} ${ay}, ${(ax + bx) / 2} ${by}, ${bx} ${by}`
            : `M${ax} ${ay} C${ax} ${(ay + by) / 2}, ${bx} ${(ay + by) / 2}, ${bx} ${by}`;
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        p.setAttribute('class', 'vd-path');
        svg.appendChild(p);
        paths.push(p);
      });
      pktLayer = document.createElementNS(NS, 'g');
      svg.appendChild(pktLayer);
      Object.entries(L.nodes).forEach(([id, [x, y]]) => {
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'vd-node');
        g.innerHTML = `<rect x="${x - L.w / 2}" y="${y - L.h / 2}" width="${L.w}" height="${L.h}" rx="14"/>
        <text x="${x}" y="${y - (key === 'h' ? 3 : 2)}">${INFO[id][0]}</text><text class="sub" x="${x}" y="${y + (key === 'h' ? 20 : 15)}">${INFO[id][1]}</text>`;
        svg.appendChild(g);
        nodeEls[id] = g;
      });
      stage.appendChild(svg);
      lens = paths.map((p) => p.getTotalLength());
      packets.forEach((p) => {
        p.el = null;
      });
      packets = [];
    }

    // packets travel along a route of segments
    let packets = [];
    function spawn(route, color, onArrive) {
      const el = document.createElementNS(NS, 'circle');
      el.setAttribute('r', 5.5);
      el.setAttribute('fill', color);
      el.style.filter = `drop-shadow(0 0 4px ${color})`;
      pktLayer.appendChild(el);
      packets.push({ route, i: 0, t: 0, el, color, dead: false, life: 1, onArrive });
    }
    let rafOn = false,
      lastT = 0;
    function frame(now) {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      packets = packets.filter((p) => {
        if (p.dead) {
          p.life -= dt * 2.5;
          p.el.setAttribute('opacity', Math.max(0, p.life));
          p.el.setAttribute('fill', css('--red'));
          if (p.life <= 0) {
            p.el.remove();
            return false;
          }
          return true;
        }
        p.t += dt / 0.5;
        if (p.t >= 1) {
          p.t = 0;
          p.i++;
          if (p.i >= p.route.length) {
            p.el.remove();
            p.onArrive && p.onArrive();
            return false;
          }
        }
        const s = p.route[p.i],
          pt = paths[s].getPointAtLength(p.t * lens[s]);
        p.el.setAttribute('cx', pt.x);
        p.el.setAttribute('cy', pt.y);
        return true;
      });
      if (rafOn) requestAnimationFrame(frame);
    }
    function startRaf() {
      if (!rafOn) {
        rafOn = true;
        lastT = performance.now();
        requestAnimationFrame(frame);
      }
    }
    function stopRaf() {
      rafOn = false;
    }

    function nodeState(id, cls) {
      const g = nodeEls[id];
      if (!g) return;
      g.classList.remove('active', 'speaking', 'alert');
      if (cls) g.classList.add(cls);
    }
    function clearNodes() {
      Object.keys(nodeEls).forEach((id) => nodeState(id, null));
    }

    let t0 = performance.now();
    function log(k, msg, cls = '') {
      const s = ((performance.now() - t0) / 1000).toFixed(1).padStart(5, '0');
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.innerHTML = `<span class="t">${s}s</span>  <span class="k">${k}</span>${msg}`;
      logEl.appendChild(d);
      while (logEl.children.length > 6) logEl.firstChild.remove();
    }
    function typeWords(el, text, ms, tl) {
      const words = text.split(' ');
      el.textContent = '';
      words.forEach((w, i) =>
        tl.at((ms / words.length) * i, () => {
          el.textContent = words.slice(0, i + 1).join(' ');
        }),
      );
    }

    const tl = Timeline(true);
    let phase = 'idle',
      turnIdx = 0,
      playing = false,
      spokenWords = 0,
      botText = '';
    function runTurn(turn) {
      tl.reset();
      clearNodes();
      phase = 'listen';
      capB.innerHTML = '<span style="color:var(--faint)">…</span>';
      nodeState('caller', 'active');
      nodeState('vad', 'active');
      nodeState('stt', 'active');
      log('VAD', 'caller started speaking');
      const listenMs = 900 + turn.u.split(' ').length * 140;
      typeWords(capU, turn.u, listenMs, tl);
      for (let t = 0; t < listenMs; t += 120) tl.at(t, () => spawn([0, 1, 2], css('--cyan')));
      tl.at(listenMs + 500, () => {
        phase = 'think';
        nodeState('caller', null);
        nodeState('vad', null);
        nodeState('stt', null);
        nodeState('turn', 'active');
        log('STT', 'final transcript');
        log('Turn', 'caller is done → send to the agent');
        spawn([3], css('--pink'), () => {
          nodeState('turn', null);
          nodeState('brain', 'active');
          log('Brain', 'agent run started');
        });
      });
      const speakAt = listenMs + 1700;
      tl.at(speakAt, () => {
        phase = 'speak';
        botText = turn.b;
        spokenWords = 0;
        nodeState('tts', 'speaking');
        nodeState('caller', 'speaking');
        log('TTS', 'first audio byte → caller');
        const words = turn.b.split(' '),
          per = 230;
        words.forEach((w, i) =>
          tl.at(i * per, () => {
            spokenWords = i + 1;
            capB.textContent = words.slice(0, i + 1).join(' ');
          }),
        );
        for (let t = 0; t < words.length * per; t += 120) tl.at(t, () => spawn([4, 5], css('--amber')));
        tl.at(words.length * per + 900, () => {
          phase = 'idle';
          clearNodes();
          log('Turn', 'agent finished speaking ✓', 'ok');
          tl.at(1600, () => {
            if (playing) runTurn(TURNS[++turnIdx % TURNS.length]);
          });
        });
      });
    }

    function interrupt() {
      if (!playing) {
        userPaused = false;
        setPlaying(true);
      }
      if (phase !== 'speak' && phase !== 'think') {
        log('Hint', 'interrupt while the agent is talking');
        return;
      }
      tl.reset();
      phase = 'barge';
      log('VAD', 'caller is talking over the agent', 'bad');
      nodeState('caller', 'active');
      capU.textContent = BARGE.u.split(' ').slice(0, 2).join(' ') + '…';
      spawn([0], css('--red'), () => {
        nodeState('vad', 'alert');
        log('VAD', 'barge-in confirmed → interrupt', 'bad');
        packets.forEach((p) => {
          if (p.route[0] >= 3) p.dead = true;
        });
        const spoken = botText.split(' ').slice(0, Math.max(1, spokenWords)).join(' ');
        capB.innerHTML = `<s>${spoken}</s> <span style="color:var(--red)">— cut off</span>`;
        tl.at(250, () => {
          nodeState('turn', 'alert');
          log('Turn', 'retire agent turn · keep caller turn', 'bad');
        });
        tl.at(500, () => {
          nodeState('tts', 'alert');
          log('TTS', 'flush queued audio · stop playback', 'bad');
        });
        tl.at(750, () => {
          nodeState('brain', 'alert');
          log('Brain', 'cancel run · wait for it to settle', 'bad');
        });
        tl.at(1350, () => {
          clearNodes();
          log('Brain', 'settled · nothing left in flight', 'ok');
        });
        tl.at(1700, () => runTurn(BARGE));
      });
    }

    function setPlaying(on) {
      playing = on;
      btnPlay.textContent = on ? 'Pause' : 'Play';
      if (on) {
        startRaf();
        if (phase === 'idle') runTurn(TURNS[turnIdx % TURNS.length]);
      } else {
        tl.reset();
        phase = 'idle';
        clearNodes();
        packets.forEach((p) => p.el.remove());
        packets = [];
        stopRaf();
      }
    }
    btnPlay.addEventListener('click', () => setPlaying(!playing));
    btnInt.addEventListener('click', interrupt);
    build();
    addEventListener('resize', () => {
      const was = playing;
      if (was) setPlaying(false);
      build();
      if (was) setPlaying(true);
    });
    let userPaused = reduceMotion;
    btnPlay.addEventListener('click', () => {
      userPaused = !playing;
    });
    onVisible(root, (v) => {
      if (v) build();
      if (v && !playing && !userPaused) {
        t0 = performance.now();
        setPlaying(true);
      } else if (!v && playing) setPlaying(false);
    });
  })();

  // ───────── skills: inline vs pipeline vs planned ─────────
  (function SkillsDemo() {
    const root = $('#skillsDemo');
    if (!root) return;
    const flow = $('[data-flow]', root),
      llmEl = $('[data-llm]', root),
      engEl = $('[data-eng]', root),
      explain = $('[data-explain]', root);
    const STEPS = [
      { k: 'tool', t: 'get_employee' },
      { k: 'ask', t: "collect Sofia's details", pause: true },
      { k: 'tool', t: 'check_eligibility' },
      { k: 'ask', t: 'confirm the summary', pause: true },
      { k: 'tool', t: 'add_dependent' },
    ];
    const MODES = {
      inline: {
        text: '<b>Inline:</b> the model decides every step. Each round-trip re-sends the skill, the tool schemas and the whole history.',
        rows: [
          ...STEPS.map((s) => ({ ...s, llm: true, k: 'LLM → ' + s.k })),
          { k: 'LLM', t: 'write the final reply', llm: true },
        ],
      },
      pipeline: {
        text: '<b>Pipeline:</b> the skill author wrote the steps. The model only picks the skill, and a deterministic engine runs the rest.',
        rows: [
          { k: 'LLM', t: 'load_skill → pick this skill', llm: true },
          ...STEPS.map((s) => ({ ...s, eng: true })),
          { k: 'display', t: 'reply from the step itself', eng: true },
        ],
      },
      planned: {
        text: '<b>Planned:</b> the model writes the whole plan once, code checks it, and the engine runs it. Next time the plan comes from cache: zero planning calls.',
        rows: [
          { k: 'LLM', t: 'load_skill → pick this skill', llm: true },
          { k: 'LLM', t: 'write the plan (once, then cached)', llm: true },
          { k: 'code', t: 'validate: 16 checks + repair', eng: true },
          ...STEPS.map((s) => ({ ...s, eng: true, indent: true })),
        ],
      },
    };
    const tl = Timeline();
    let mode = 'inline';
    function run() {
      tl.reset();
      const M = MODES[mode];
      flow.innerHTML = '';
      explain.innerHTML = M.text;
      let llm = 0,
        eng = 0;
      llmEl.textContent = '0';
      engEl.textContent = '0';
      const els = M.rows.map((r) => {
        const d = document.createElement('div');
        d.className = 'sk-step' + (r.llm ? ' llm' : '') + (r.indent ? ' indent' : '');
        d.innerHTML = `<span class="k">${r.k}</span><span>${r.t}</span>`;
        flow.appendChild(d);
        return d;
      });
      let t = 300;
      M.rows.forEach((r, i) => {
        const dur = r.llm ? 900 : r.pause ? 1000 : 450;
        tl.at(t, () => {
          els[i].classList.add('run');
        });
        tl.at(t + dur * 0.6, () => {
          if (r.llm) llmEl.textContent = ++llm;
          if (r.eng) engEl.textContent = ++eng;
          if (r.pause) els[i].classList.add('pause');
        });
        tl.at(t + dur, () => {
          els[i].classList.remove('run', 'pause');
          els[i].classList.add('done');
        });
        t += dur + 120;
      });
    }
    function setMode(m) {
      mode = m;
      $$('[data-mode]', root).forEach((b) =>
        b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.mode === m)),
      );
      run();
    }
    $$('[data-mode]', root).forEach((b) =>
      b.addEventListener('click', () => {
        setMode(b.dataset.mode);
      }),
    );
    $('[data-sk=replay]', root).addEventListener('click', () => {
      run();
    });
    let started = false;
    onVisible(root, (v) => {
      if (v && !started) {
        started = true;
        run();
      } else if (!v) {
        tl.reset();
        started = false;
      }
    });
  })();

  // ───────── classifier: teacher vs student ─────────
  (function ClassifierDemo() {
    const root = $('#clsDemo');
    if (!root) return;
    const msgEl = $('[data-msg]', root),
      tv = $('[data-tv]', root),
      tfBox = $('[data-tf]', root);
    const arcs = $('[data-arcs]', root),
      toksEl = $('[data-toks]', root),
      layers = $$('[data-layers] i', root),
      cap = $('[data-cap]', root);
    const vecs = $('[data-vecs]', root),
      mlp = $('[data-mlp]', root),
      sv = $('[data-sv]', root);
    const NS = 'http://www.w3.org/2000/svg';
    // toks: what the model reads; keys: the words that decide the answer
    const EX = [
      {
        lang: 'English',
        text: 'Confirm the details below so I can submit your claim.',
        ir: true,
        toks: ['Confirm', 'the', 'details', 'so', 'I', 'can', 'submit'],
        keys: [0],
      },
      {
        lang: 'English',
        text: 'Done, your laptop request is approved. Want me to also email you the receipt?',
        ir: false,
        toks: ['Done,', 'approved.', 'Want', 'me', 'to', 'also', 'email?'],
        keys: [0, 5],
      },
      {
        lang: 'Portuguese',
        text: 'Qual conta você quer usar para o pagamento?',
        ir: true,
        toks: ['Qual', 'conta', 'você', 'quer', 'usar', 'pagamento?'],
        keys: [0, 5],
      },
      {
        lang: 'Japanese',
        text: '申請を送信しました。承認されると通知が届きます。',
        ir: false,
        toks: ['申請を', '送信', 'しました。', '承認', 'されると', '通知'],
        keys: [2, 5],
      },
      {
        lang: 'English',
        text: 'Please upload the signed form to continue.',
        ir: true,
        toks: ['Please', 'upload', 'the', 'signed', 'form', 'to continue.'],
        keys: [1, 5],
      },
    ];
    const CAPS = [
      'Layer 1 · each word looks at its neighbours',
      'Layer 2 · context spreads across the whole reply',
      'Layer 3 · attention lands on the words that decide it',
    ];
    const tl = Timeline();
    let idx = 0;
    function verdict(el, ir) {
      el.className = 'verdict ' + (ir ? 'ir' : 'nir');
      el.textContent = ir ? 'input required' : 'no input needed';
    }

    // one attention arc from token a to token b, drawn as a curve above the tokens
    function arc(pos, a, b, strength) {
      const x1 = pos[a].x,
        x2 = pos[b].x,
        y = pos[a].y,
        lift = Math.min(58, 14 + Math.abs(x2 - x1) * 0.32);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x1} ${y} Q${(x1 + x2) / 2} ${y - lift} ${x2} ${y}`);
      p.style.strokeWidth = (0.8 + strength * 1.8).toFixed(2);
      p.style.opacity = (0.15 + strength * 0.75).toFixed(2);
      arcs.appendChild(p);
      const len = p.getTotalLength();
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          p.style.strokeDashoffset = 0;
        }),
      );
      return p;
    }
    function drawLayer(ex, pos, layer) {
      arcs.querySelectorAll('path').forEach((p) => {
        p.style.opacity = 0;
        setTimeout(() => p.remove(), 400);
      });
      const n = pos.length,
        keys = ex.keys.filter((k) => k < n);
      for (let i = 0; i < n; i++) {
        if (layer === 0) {
          if (i + 1 < n) arc(pos, i, i + 1, 0.35);
        } else if (layer === 1) {
          const j = (i + 2) % n;
          arc(pos, i, j, 0.3);
          keys.forEach((k) => {
            if (k !== i) arc(pos, i, k, 0.35);
          });
        } else
          keys.forEach((k) => {
            if (k !== i) arc(pos, i, k, 0.95);
          });
      }
      if (layer === 2) $$('span', toksEl).forEach((t, k) => t.classList.toggle('key', keys.includes(k)));
    }

    function show() {
      tl.reset();
      const ex = EX[idx % EX.length];
      msgEl.innerHTML = `<span class="lang">agent reply · ${ex.lang}</span>${ex.text}`;
      // teacher: tokens, then three attention layers that narrow onto the deciding words
      arcs.innerHTML = '';
      layers.forEach((l) => l.classList.remove('on'));
      cap.innerHTML = '&nbsp;';
      toksEl.innerHTML = ex.toks.map((t) => `<span>${t}</span>`).join('');
      const chips = $$('span', toksEl);
      chips.forEach((c, k) => tl.at(60 + k * 50, () => c.classList.add('on')));
      tv.className = 'verdict';
      tv.textContent = 'reading…';
      tl.at(450, () => {
        const box = tfBox.getBoundingClientRect();
        arcs.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
        const pos = chips
          .map((c) => {
            const r = c.getBoundingClientRect();
            return { x: r.left - box.left + r.width / 2, y: r.top - box.top - 2, vis: r.right <= box.right + 1 };
          })
          .filter((p) => p.vis);
        [0, 1, 2].forEach((L) =>
          tl.at(L * 750, () => {
            layers.forEach((l, k) => l.classList.toggle('on', k <= L));
            cap.textContent = CAPS[L];
            drawLayer(ex, pos, L);
          }),
        );
        tl.at(3 * 750 + 100, () => verdict(tv, ex.ir));
      });
      // student: token vectors → average → small network, fast
      vecs.innerHTML = '';
      mlp.classList.remove('on');
      sv.className = 'verdict';
      sv.textContent = '…';
      const vecEls = ex.toks.slice(0, 4).map((tok) => {
        const v = document.createElement('div');
        v.className = 'vec';
        const r2 = rng(hash(tok));
        v.innerHTML = `<div class="bars">${Array.from({ length: 6 }, () => `<i style="height:${6 + Math.round(r2() * 30)}px"></i>`).join('')}</div><small>${tok}</small>`;
        vecs.appendChild(v);
        return v;
      });
      const avg = document.createElement('div');
      avg.className = 'vec avg';
      const r3 = rng(hash(ex.text) + 3);
      avg.innerHTML = `<div class="bars">${Array.from({ length: 6 }, () => `<i style="height:${8 + Math.round(r3() * 26)}px"></i>`).join('')}</div><small>average</small>`;
      vecs.appendChild(avg);
      vecEls.forEach((v, i) => tl.at(120 + i * 70, () => v.classList.add('on')));
      tl.at(120 + vecEls.length * 70 + 60, () => avg.classList.add('on'));
      tl.at(120 + vecEls.length * 70 + 200, () => mlp.classList.add('on'));
      tl.at(120 + vecEls.length * 70 + 340, () => verdict(sv, ex.ir));
    }
    $('[data-cl=next]', root).addEventListener('click', () => {
      idx++;
      show();
    });
    onVisible(root, (v) => {
      if (v) show();
      else tl.reset();
    });
  })();

  // ───────── tool runtime: first call vs next call ─────────
  (function ToolRuntimeDemo() {
    const root = $('#trDemo');
    if (!root) return;
    const flow = $('[data-tr-flow]', root),
      explain = $('[data-tr-explain]', root);
    const MODES = {
      first: {
        text: "<b>First call:</b> the tool's dependencies are built once into the shared cache. The build is atomic, so a parallel call waits for it instead of seeing half an environment.",
        rows: [
          { k: 'agent', t: 'calls get_weather(city)' },
          { k: 'scheduler', t: 'picks a runtime pod from the pool' },
          { k: 'cache', t: 'no venv for this requirements hash', miss: true },
          { k: 'build', t: 'install into temp dir → rename → mark complete', slow: true },
          { k: 'sandbox', t: 'run in an isolated subprocess, with a timeout' },
          { k: 'result', t: 'returned to the agent' },
        ],
      },
      next: {
        text: '<b>Next call:</b> same requirements hash, so the cached venv is reused. No install. The call goes straight to the sandbox.',
        rows: [
          { k: 'agent', t: 'calls get_weather(city)' },
          { k: 'scheduler', t: 'picks a runtime pod from the pool' },
          { k: 'cache', t: 'venv found for this hash · reuse', hit: true },
          { k: 'sandbox', t: 'run in an isolated subprocess, with a timeout' },
          { k: 'result', t: 'returned to the agent' },
        ],
      },
    };
    const tl = Timeline();
    let mode = 'first';
    function run() {
      tl.reset();
      const M = MODES[mode];
      flow.innerHTML = '';
      explain.innerHTML = M.text;
      const els = M.rows.map((r) => {
        const d = document.createElement('div');
        d.className = 'sk-step' + (r.miss || r.slow ? ' llm' : '');
        d.innerHTML = `<span class="k">${r.k}</span><span>${r.t}</span>`;
        flow.appendChild(d);
        return d;
      });
      let t = 250;
      M.rows.forEach((r, i) => {
        const dur = r.slow ? 1500 : 450;
        tl.at(t, () => els[i].classList.add('run'));
        tl.at(t + dur, () => {
          els[i].classList.remove('run');
          els[i].classList.add('done');
        });
        t += dur + 120;
      });
    }
    function setMode(m) {
      mode = m;
      $$('[data-tr]', root).forEach((b) =>
        b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.tr === m)),
      );
      run();
    }
    $$('[data-tr]', root).forEach((b) =>
      b.addEventListener('click', () => {
        setMode(b.dataset.tr);
      }),
    );
    let started = false;
    onVisible(root, (v) => {
      if (v && !started) {
        started = true;
        run();
      } else if (!v) {
        tl.reset();
        started = false;
      }
    });
  })();

  // ───────── trace analyzer: symptom → rules → root cause → fix ─────────
  (function TraceDemo() {
    const root = $('#taDemo');
    if (!root) return;
    const tabs = $('.ta-symptoms', root),
      steps = $('[data-ta-steps]', root);
    const CASES = [
      {
        s: 'It keeps asking me again',
        user: '“I already gave my date of birth. Why does it keep asking?”',
        code: 'The saved date was still available. Check whether the agent asked for it twice.',
        llm: 'The user gave their date of birth in turn 2. The agent asked again in turns 3 and 5.',
        owner: 'instructions',
        fix: 'The instructions say "collect all fields" but never say to check what the user already gave.',
        diff: '+ Before asking for a field, check the conversation.\n+ Ask only for values the user has not given.',
      },
      {
        s: 'The tool keeps failing',
        user: '“The booking tool errors and the agent just keeps trying.”',
        code: 'The same request failed four times. Each response reported an invalid input.',
        llm: 'The tool rejects <code>start_date</code> as "12 March". The schema says only <i>string</i>, so the model has no format to follow.',
        owner: 'tool registration',
        fix: 'This is a tool contract problem, not a prompt problem.',
        diff: '+ "start_date": { "type": "string", "format": "date",\n+   "description": "YYYY-MM-DD, e.g. 2026-03-12" }',
      },
      {
        s: 'It never calls the tool',
        user: '“It says it created the ticket, but nothing shows up.”',
        code: 'The agent had access to <code>create_ticket</code> but never called it.',
        llm: 'The model answered from its own text. Nothing in the instructions links "raise an issue" to <code>create_ticket</code>.',
        owner: 'instructions',
        fix: 'Add a trigger, and forbid claiming success without a tool result.',
        diff: '+ When the user reports a problem, call create_ticket.\n+ Never say a ticket exists unless the tool returned its id.',
      },
      {
        s: "It's slow",
        user: '“Simple requests take forever.”',
        code: 'Three tool calls took nine steps. Repeated model calls accounted for most of the time.',
        llm: 'Each step re-sends the whole history. The steps are always the same: look up, check, update.',
        owner: 'skill design',
        fix: "A fixed sequence doesn't need the model at every step. Move it into a pipeline skill.",
        diff: '+ mode: pipeline\n+ steps: [lookup, check, update]   # LLM picks the skill once',
      },
    ];
    const tl = Timeline();
    let cur = 0;
    tabs.innerHTML = CASES.map((c, i) => `<button data-i="${i}">${c.s}</button>`).join('');
    function show(i) {
      cur = i;
      tl.reset();
      $$('button', tabs).forEach((b) => b.setAttribute('aria-pressed', b.classList.toggle('on', +b.dataset.i === i)));
      const c = CASES[i];
      steps.innerHTML = `
      <div class="ta-step user"><div class="lbl"><span>Builder</span></div><div class="body">${c.user}</div></div>
      <div class="ta-step code"><div class="lbl"><span>Code · digest + rules</span><span>exact counts</span></div><div class="body">${c.code}</div></div>
      <div class="ta-step llm"><div class="lbl"><span>Analyzer · root cause</span></div><div class="body">${c.llm}</div></div>
      <div class="ta-step fix"><div class="lbl"><span>Fix</span><span>owner: ${c.owner}</span></div><div class="body">${c.fix}</div><div class="diff">${c.diff}</div></div>`;
      $$('.ta-step', steps).forEach((el, k) => tl.at(150 + k * 650, () => el.classList.add('on')));
    }
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) {
        show(+b.dataset.i);
      }
    });
    onVisible(root, (v) => {
      if (v) show(cur);
      else tl.reset();
    });
  })();
})();
