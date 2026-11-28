(() => {
  'use strict';

  // Morningstar page structure. Keep all selectors here so they are easy to
  // update if the site changes.
  const SELECTORS = {
    wrap: '.sal-component-eqsv-earnings-call-transcript',
    column: '.sal-component-eqsv-earnings-call-transcript .mds-layout-grid__col--10__sal',
    container: '.transcript-container',
    transcript: '.transcript',
    companyName: '.company-name',
    ticker: '.company-name .ticker',
    dateButton: '.sidebar .item button',
    speaker: '.mds-section__header-container__sal',
    speech: '.mds-section__content__sal'
  };

  const LOG_PREFIX = '[Morningstar Transcript Copy]';
  const SUCCESS_MS = 2000;
  const FAILURE_MS = 4000;

  const ICON_COPY =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="9" y="9" width="12" height="12" rx="2"/>' +
    '<path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  const ICON_DOWNLOAD =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/></svg>';
  const ICON_CHECK =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M4 12.5 9.5 18 20 6.5"/></svg>';

  function textOf(el) {
    if (!el) return '';
    return el.innerText || el.textContent || '';
  }

  // Read the transcript from the page on every click (never cache it, the
  // user may have picked a different call date). Returns null when there is
  // no transcript on the page.
  function readTranscript() {
    const wrap = document.querySelector(SELECTORS.wrap);
    if (!wrap) return null;
    const transcriptEl = wrap.querySelector(SELECTORS.transcript);
    if (!transcriptEl) return null;

    // Name: clone .company-name and drop our injected buttons from the clone.
    let name = '';
    const nameEl = wrap.querySelector(SELECTORS.companyName);
    if (nameEl) {
      const clone = nameEl.cloneNode(true);
      clone.querySelectorAll('.ms-actions').forEach((n) => n.remove());
      name = (clone.innerText || clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    let ticker = '';
    const tickerEl = wrap.querySelector(SELECTORS.ticker);
    if (tickerEl) ticker = textOf(tickerEl).replace(/\s+/g, ' ').trim();
    if (name && ticker && name.endsWith(ticker)) {
      name = name.slice(0, name.length - ticker.length).trim();
    }

    // First match = selected call date.
    let date = '';
    const dateBtn = wrap.querySelector(SELECTORS.dateButton);
    if (dateBtn) date = textOf(dateBtn).trim();

    const entries = [];
    transcriptEl.querySelectorAll(':scope > section').forEach((sec) => {
      const speakerEl = sec.querySelector(SELECTORS.speaker);
      const speechEl = sec.querySelector(SELECTORS.speech);
      const speaker = speakerEl ? textOf(speakerEl).replace(/\s+/g, ' ').trim() : '';
      const raw = speechEl ? (speechEl.innerText || speechEl.textContent || '') : '';
      const text = raw.replace(/\r\n?/g, '\n').trim();
      if (!text) return;
      entries.push({ speaker, text });
    });

    if (entries.length === 0 && !name && !ticker) return null;
    return { name, ticker, date, entries };
  }

  function labelFor(name, ticker) {
    if (name && ticker) return `${name} (${ticker})`;
    return name || ticker || '';
  }

  function buildCopyText(data) {
    const label = labelFor(data.name, data.ticker);
    const header = data.date
      ? `${label} — Earnings Call Transcript, ${data.date}`
      : `${label} — Earnings Call Transcript`;
    const parts = [header];
    data.entries.forEach((e) => {
      parts.push(e.speaker ? `${e.speaker}: ${e.text}` : e.text);
    });
    return parts.join('\n\n');
  }

  async function copyWithFallback(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (err) {
      // Fall through to the execCommand fallback below.
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    try {
      ta.select();
      const ok = document.execCommand('copy');
      if (!ok) throw new Error('execCommand copy returned false');
    } finally {
      ta.remove();
      btn.focus({ preventScroll: true });
    }
  }

  function parseDateStamp(dateText) {
    if (!dateText) return null;
    const d = new Date(dateText);
    if (isNaN(d.getTime())) return null;
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function buildFileName(name, ticker, dateText) {
    const base = (ticker || name || '').trim();
    const stamp = parseDateStamp(dateText) || (dateText || '').trim();
    let fname = [base, 'Earnings Call Transcript', stamp].filter(Boolean).join(' ');
    fname = fname.replace(/[/\\:*?"<>|\x00-\x1F\x7F]/g, '-').trim();
    if (fname.length > 150) fname = fname.slice(0, 150).trim();
    if (!fname) return 'Transcript.pdf';
    return `${fname}.pdf`;
  }

  function downloadPdf(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function makeButton(kind, idleLabel, idleIcon, tooltip) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'mds-button__sal mds-button--flat-m-icon__sal mds-button--flat__sal ' +
      `ms-btn ms-${kind}-btn`;
    btn.title = tooltip;
    btn.dataset.idleLabel = idleLabel;
    btn.dataset.idleIcon = idleIcon;
    const icon = document.createElement('span');
    icon.className = 'mds-icon__sal mds-button__icon__sal';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = idleIcon === 'copy' ? ICON_COPY : ICON_DOWNLOAD;
    const label = document.createElement('span');
    label.className = 'ms-btn__label';
    label.setAttribute('aria-live', 'polite');
    label.textContent = idleLabel;
    btn.appendChild(icon);
    btn.appendChild(label);
    return btn;
  }

  function setIcon(btn, svg) {
    const icon = btn.querySelector('.mds-icon__sal');
    if (icon) icon.innerHTML = svg;
  }

  function setLabel(btn, text) {
    const label = btn.querySelector('.ms-btn__label');
    if (label) label.textContent = text;
  }

  function flash(btn, { label, cls, ms }) {
    setIcon(btn, ICON_CHECK);
    setLabel(btn, label);
    btn.classList.add(cls);
    setTimeout(() => {
      btn.classList.remove(cls);
      setIcon(btn, btn.dataset.idleIcon === 'copy' ? ICON_COPY : ICON_DOWNLOAD);
      setLabel(btn, btn.dataset.idleLabel);
      delete btn.dataset.busy;
    }, ms);
  }

  async function handleCopy(btn) {
    if (btn.dataset.busy) return;
    btn.dataset.busy = '1';
    try {
      const data = readTranscript();
      if (!data) throw new Error('transcript not found on page');
      await copyWithFallback(buildCopyText(data), btn);
      flash(btn, { label: 'Copied', cls: 'ms-btn--done', ms: SUCCESS_MS });
    } catch (err) {
      console.error(LOG_PREFIX, err);
      flash(btn, { label: 'Copy failed', cls: 'ms-btn--fail', ms: FAILURE_MS });
    }
  }

  async function handleDownload(btn) {
    if (btn.dataset.busy) return;
    btn.dataset.busy = '1';
    try {
      const data = readTranscript();
      if (!data) throw new Error('transcript not found on page');
      if (!globalThis.MsTranscriptPdf || !globalThis.MsTranscriptPdf.createPdf) {
        throw new Error('PDF writer (pdf.js) did not load');
      }
      const label = labelFor(data.name, data.ticker);
      const blob = globalThis.MsTranscriptPdf.createPdf({
        title: `${label} — Earnings Call Transcript`,
        subtitle: data.date || '',
        entries: data.entries
      });
      downloadPdf(blob, buildFileName(data.name, data.ticker, data.date));
      flash(btn, { label: 'Downloaded', cls: 'ms-btn--done', ms: SUCCESS_MS });
    } catch (err) {
      console.error(LOG_PREFIX, err);
      flash(btn, { label: 'PDF failed', cls: 'ms-btn--fail', ms: FAILURE_MS });
    }
  }

  function buildActions() {
    const actions = document.createElement('div');
    actions.className = 'ms-actions';
    const copyBtn = makeButton('copy', 'Copy Transcript', 'copy', 'Copy the transcript as plain text');
    const dlBtn = makeButton('download', 'Download PDF', 'download', 'Download the transcript as a PDF');
    copyBtn.addEventListener('click', () => handleCopy(copyBtn));
    dlBtn.addEventListener('click', () => handleDownload(dlBtn));
    actions.appendChild(copyBtn);
    actions.appendChild(dlBtn);
    return actions;
  }

  function injectButtons() {
    const column = document.querySelector(SELECTORS.column);
    if (!column) return;
    if (column.querySelector('.ms-actions')) return;
    const container = column.querySelector(SELECTORS.container);
    if (!container) return;
    const actions = buildActions();
    const host =
      column.querySelector(SELECTORS.companyName) ||
      document.querySelector(SELECTORS.companyName);
    if (host) {
      host.classList.add('ms-actions-host');
      host.appendChild(actions);
      requestAnimationFrame(() => {
        try {
          host.style.setProperty('--ms-actions-reserve', `${actions.offsetWidth + 12}px`);
        } catch (err) {
          console.error(LOG_PREFIX, err);
        }
      });
    } else {
      actions.classList.add('ms-actions--row');
      container.parentNode.insertBefore(actions, container);
    }
  }

  injectButtons();

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      try {
        injectButtons();
      } catch (err) {
        console.error(LOG_PREFIX, err);
      }
    });
  });
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
