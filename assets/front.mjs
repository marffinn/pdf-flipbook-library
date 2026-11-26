/**
 * PDF Flipbook Library frontend reader.
 * Loads locally bundled PDF.js 6.5.438 and @gullabs/flipbook-core 3.2.2.
 */
(() => {
  'use strict';

  // All runtime dependencies are bundled in assets/vendor by the build script.
  // This keeps the visitor-facing reader entirely same-origin.
  const PDFJS_BASE = new URL('./vendor/pdfjs/', import.meta.url).href;
  const dependenciesPromise = Promise.all([
    import('./vendor/pdfjs/build/pdf.min.mjs'),
    import('./vendor/flipbook-core.js'),
  ]).then(([pdfjs, flipbookMod]) => {
    if (!pdfjs.getDocument || !pdfjs.GlobalWorkerOptions) {
      throw new Error('The local PDF.js build is missing or invalid.');
    }
    // Support both named exports (ESM) and default export (CJS-bundled).
    const flipbook = flipbookMod?.PageFlip ? flipbookMod : (flipbookMod?.default || flipbookMod);
    if (typeof flipbook?.PageFlip !== 'function') {
      throw new Error('The local page-flip engine is missing or invalid.');
    }
    return { pdfjs, pdfjsBase: PDFJS_BASE, PageFlip: flipbook.PageFlip };
  });

  const MAX_CACHED_CANVASES = 6;
  const active = { session: null, trigger: null, sequence: 0 };

  const $ = (root, selector) => root.querySelector(selector);

  function setVisible(element, visible) {
    if (!element) return;
    element.hidden = !visible;
    element.classList.toggle('is-hidden', !visible);
  }

  function bytesLabel(bytes) {
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(0)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function progressUI(modal) {
    const element = $(modal, '.pfl-reader-loading');
    return {
      element,
      title: $(element, '.pfl-loading-title'),
      detail: $(element, '.pfl-loading-detail'),
      phase: $(element, '.pfl-loading-phase'),
      count: $(element, '.pfl-loading-count'),
      percent: $(element, '.pfl-loading-percent'),
      track: $(element, '.pfl-progress-track'),
      fill: $(element, '.pfl-progress-fill'),
      labelDownload: element?.getAttribute('data-label-download') || '',
      labelRender: element?.getAttribute('data-label-render') || '',
      labelFinalize: element?.getAttribute('data-label-finalize') || '',
      labelUnknown: element?.getAttribute('data-label-unknown') || '',
    };
  }

  function setProgress(ui, percent, phase, detail, count, indeterminate) {
    if (!ui.element) return;
    const value = Math.max(0, Math.min(100, Math.round(percent || 0)));
    if (ui.phase) ui.phase.textContent = phase || '';
    if (ui.detail) ui.detail.textContent = detail || '';
    if (ui.count) ui.count.textContent = count || '';
    if (ui.percent) ui.percent.textContent = indeterminate ? '' : `${value}%`;
    if (ui.fill) ui.fill.style.width = `${value}%`;
    ui.element.classList.toggle('is-indeterminate', Boolean(indeterminate));
    if (ui.track) {
      ui.track.setAttribute('aria-valuenow', String(value));
      ui.track.setAttribute('aria-valuetext', [phase, detail].filter(Boolean).join(': '));
    }
  }

  function isCurrent(session) {
    return active.session === session && !session.closed && !session.failed && session.sequence === active.sequence;
  }

  function currentVisiblePages(session) {
    if (!session.flip || !session.flip.isReady()) return [0];
    const visible = session.flip.getVisiblePages();
    return Array.isArray(visible) && visible.length
      ? visible.filter(Number.isInteger)
      : [session.flip.getCurrentPageIndex()];
  }

  function makeWantedPages(session, visiblePages) {
    const visible = visiblePages.filter((page) => page >= 0 && page < session.totalPages);
    const wanted = new Set(visible);
    if (!visible.length) return wanted;

    const first = Math.min(...visible);
    const last = Math.max(...visible);
    // Keep one page behind and up to two pages ahead warm. This covers a full
    // desktop spread plus the next turn, without retaining the whole document.
    [first - 1, last + 1, last + 2].forEach((page) => {
      if (page >= 0 && page < session.totalPages) wanted.add(page);
    });

    while (wanted.size > MAX_CACHED_CANVASES) {
      const candidates = [...wanted].filter((page) => !visible.includes(page));
      if (!candidates.length) break;
      wanted.delete(candidates[0]);
    }
    return wanted;
  }

  function releaseCanvas(session, pageIndex) {
    const job = session.rendering.get(pageIndex);
    if (job) {
      job.cancelled = true;
      if (job.task) {
        try { job.task.cancel(); } catch (error) { /* already settled */ }
      }
      session.rendering.delete(pageIndex);
    }

    const cached = session.rendered.get(pageIndex);
    if (cached) {
      if (cached.canvas.parentNode) cached.canvas.remove();
      cached.canvas.width = 0;
      cached.canvas.height = 0;
      session.rendered.delete(pageIndex);
    }
  }

  function updateRenderWindow(session, visiblePages) {
    session.wanted = makeWantedPages(session, visiblePages);
    for (const pageIndex of [...session.rendered.keys()]) {
      if (!session.wanted.has(pageIndex)) releaseCanvas(session, pageIndex);
    }
    for (const pageIndex of [...session.rendering.keys()]) {
      if (!session.wanted.has(pageIndex)) releaseCanvas(session, pageIndex);
    }
  }

  async function renderPage(session, pageIndex) {
    if (!isCurrent(session) || !session.wanted.has(pageIndex)) return;
    if (session.rendered.has(pageIndex)) return;
    if (session.rendering.has(pageIndex)) return session.rendering.get(pageIndex).promise;

    const holder = session.pageHolders[pageIndex];
    if (!holder) return;

    const job = { cancelled: false, task: null, promise: null };
    session.rendering.set(pageIndex, job);
    job.promise = (async () => {
      let page = null;
      let canvas = null;
      try {
        page = await session.pdf.getPage(pageIndex + 1);
        if (job.cancelled || !isCurrent(session) || !session.wanted.has(pageIndex)) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 1.7);
        const scale = Math.min(
          (session.pageWidth * dpr) / baseViewport.width,
          (session.pageHeight * dpr) / baseViewport.height,
          2.4,
        );
        const viewport = page.getViewport({ scale: Math.max(scale, 0.5) });
        canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `PDF page ${pageIndex + 1}`);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.objectFit = 'contain';

        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas rendering is unavailable in this browser.');

        job.task = page.render({
          canvasContext: context,
          viewport,
          background: '#ffffff',
        });
        await job.task.promise;

        if (job.cancelled || !isCurrent(session) || !session.wanted.has(pageIndex)) {
          canvas.width = 0;
          canvas.height = 0;
          return;
        }

        holder.replaceChildren(canvas);
        session.rendered.set(pageIndex, { canvas, holder });
      } catch (error) {
        if (!job.cancelled && isCurrent(session) && error?.name !== 'RenderingCancelledException') {
          throw error;
        }
      } finally {
        if (page) {
          try { page.cleanup(); } catch (error) { /* page is already released */ }
        }
        if (canvas && !session.rendered.has(pageIndex)) {
          canvas.width = 0;
          canvas.height = 0;
        }
        if (session.rendering.get(pageIndex) === job) {
          session.rendering.delete(pageIndex);
        }
      }
    })();

    return job.promise;
  }

  async function renderVisiblePages(session, visiblePages, showInitialProgress = false) {
    updateRenderWindow(session, visiblePages);
    const visible = visiblePages.filter((page) => page >= 0 && page < session.totalPages);

    for (let index = 0; index < visible.length; index += 1) {
      if (!isCurrent(session)) return;
      await renderPage(session, visible[index]);
      if (showInitialProgress) {
        const percent = ((index + 1) / Math.max(visible.length, 1)) * 100;
        setProgress(
          session.ui,
          percent,
          session.ui.labelRender,
          `Preparing page ${visible[index] + 1}`,
          `${index + 1} / ${visible.length}`,
          false,
        );
      }
    }

    // Prefetch adjacent pages without blocking the first visible spread.
    for (const pageIndex of session.wanted) {
      if (visible.includes(pageIndex)) continue;
      renderPage(session, pageIndex).catch((error) => {
        if (isCurrent(session)) console.warn('PDF Flipbook: adjacent page pre-render skipped.', error);
      });
    }
  }

  function syncControls(session, snapshot) {
    if (!isCurrent(session)) return;
    const visible = Array.isArray(snapshot?.visiblePages) && snapshot.visiblePages.length
      ? snapshot.visiblePages
      : currentVisiblePages(session);
    const first = Math.min(...visible);
    const last = Math.max(...visible);

    session.current.textContent = String(first + 1);
    session.total.textContent = String(session.totalPages);
    session.previous.disabled = first <= 0;
    session.next.disabled = last >= session.totalPages - 1;
  }

  function handlePageTurn(session, event) {
    if (!isCurrent(session)) return;
    const snapshot = event?.data || event || {};
    syncControls(session, snapshot);
    const visible = Array.isArray(snapshot.visiblePages) && snapshot.visiblePages.length
      ? snapshot.visiblePages
      : currentVisiblePages(session);
    renderVisiblePages(session, visible).catch((error) => {
      if (isCurrent(session)) showReaderError(session, error);
    });
  }

  function clearSessionResources(session) {
    // Capture the promises before releaseCanvas removes their jobs from the map.
    const pendingRenders = [...session.rendering.values()]
      .map((job) => job.promise)
      .filter(Boolean);

    if (session.flip) {
      try { session.flip.destroy(); } catch (error) { /* already destroyed */ }
      session.flip = null;
    }

    for (const pageIndex of [...session.rendering.keys()]) {
      releaseCanvas(session, pageIndex);
    }
    for (const pageIndex of [...session.rendered.keys()]) {
      releaseCanvas(session, pageIndex);
    }

    if (session.loadingTask) {
      try {
        Promise.resolve(session.loadingTask.destroy()).catch(() => { });
      } catch (error) { /* loading task already settled */ }
      session.loadingTask = null;
    }

    if (session.pdf) {
      const pdf = session.pdf;
      session.pdf = null;
      Promise.allSettled(pendingRenders)
        .then(() => pdf.destroy())
        .catch(() => { });
    }

    session.book.replaceChildren();
  }

  function showReaderError(session, error) {
    if (!isCurrent(session)) return;
    session.failed = true;
    console.error('PDF Flipbook:', error);
    clearSessionResources(session);
    setVisible(session.loading, false);
    setVisible(session.error, true);
    session.book.style.display = 'none';
    session.previous.disabled = true;
    session.next.disabled = true;
  }

  async function initializeReader(session, url) {
    let pdf = null;
    try {
      const dependencies = await dependenciesPromise;
      if (!isCurrent(session)) return;

      const { pdfjs, pdfjsBase, PageFlip } = dependencies;
      pdfjs.GlobalWorkerOptions.workerSrc = `${pdfjsBase}build/pdf.worker.min.mjs`;
      // PDF.js 6.5 also has a dedicated rendering worker. It falls back to
      // main-thread rendering automatically if the browser cannot use it.
      pdfjs.GlobalWorkerOptions.rendererSrc = `${pdfjsBase}build/pdf.renderer.min.mjs`;

      const loadingTask = pdfjs.getDocument({
        url,
        isEvalSupported: false,
        cMapUrl: `${pdfjsBase}cmaps/`,
        cMapPacked: true,
        standardFontDataUrl: `${pdfjsBase}standard_fonts/`,
        wasmUrl: `${pdfjsBase}wasm/`,
        useWorkerFetch: true,
        // Ask PDF.js for byte ranges on demand instead of streaming ahead
        // through the entire document. Servers without range support safely
        // fall back to a full-file request.
        disableAutoFetch: true,
        disableStream: true,
      });
      session.loadingTask = loadingTask;
      loadingTask.onProgress = (progress) => {
        if (!isCurrent(session) || session.downloadComplete || !progress) return;
        const loaded = progress.loaded || 0;
        const totalBytes = progress.total || 0;
        if (totalBytes > 0) {
          setProgress(
            session.ui,
            Math.min(99, (loaded / totalBytes) * 100),
            session.ui.labelDownload,
            `${bytesLabel(loaded)} / ${bytesLabel(totalBytes)}`,
            '',
            false,
          );
        } else {
          setProgress(
            session.ui,
            0,
            session.ui.labelDownload,
            loaded ? `${bytesLabel(loaded)} · ${session.ui.labelUnknown}` : session.ui.labelUnknown,
            '',
            true,
          );
        }
      };

      pdf = await loadingTask.promise;
      session.downloadComplete = true;
      session.loadingTask = null;
      if (!isCurrent(session)) {
        await pdf.destroy();
        return;
      }
      session.pdf = pdf;
      session.totalPages = pdf.numPages;
      if (!session.totalPages) throw new Error('This PDF does not contain any pages.');

      setProgress(session.ui, 0, session.ui.labelRender, 'Preparing the first visible pages…', '', true);
      const firstPage = await pdf.getPage(1);
      let ratio;
      try {
        const firstViewport = firstPage.getViewport({ scale: 1 });
        ratio = firstViewport.width / firstViewport.height;
      } finally {
        firstPage.cleanup();
      }

      if (!isCurrent(session)) return;
      const availableWidth = Math.max(session.stage.clientWidth || 900, 260);
      const availableHeight = Math.max(session.stage.clientHeight || 650, 260);
      const doublePageWidth = Math.min(availableWidth - 24, availableHeight * ratio * 2, 1100);
      let pageWidth = Math.max(160, Math.floor(doublePageWidth / 2));
      let pageHeight = Math.max(220, Math.floor(pageWidth / ratio));
      if (session.totalPages === 1) {
        pageWidth = Math.max(160, Math.min(availableWidth - 24, availableHeight * ratio));
        pageHeight = Math.max(220, Math.floor(pageWidth / ratio));
      }
      session.pageWidth = pageWidth;
      session.pageHeight = pageHeight;

      session.pageHolders = [];
      const pageElements = [];
      const fragment = document.createDocumentFragment();
      for (let index = 0; index < session.totalPages; index += 1) {
        const pageElement = document.createElement('div');
        pageElement.className = 'page pfl-pdf-page';
        pageElement.dataset.pflPage = String(index);
        pageElement.setAttribute('role', 'group');
        pageElement.setAttribute('aria-label', `PDF page ${index + 1}`);

        const holder = document.createElement('div');
        holder.className = 'pfl-pdf-page-content';
        pageElement.appendChild(holder);
        pageElements.push(pageElement);
        session.pageHolders.push(holder);
        fragment.appendChild(pageElement);
      }
      session.book.replaceChildren(fragment);

      const animation = session.shell.getAttribute('data-pfl-animation') || 'smooth';
      let duration = Number.parseInt(session.shell.getAttribute('data-pfl-duration') || '650', 10);
      if (animation === 'snappy') duration = Math.min(duration, 450);
      if (animation === 'dramatic') duration = Math.max(duration, 950);

      session.book.style.width = `${pageWidth * (session.totalPages === 1 ? 1 : 2)}px`;
      session.book.style.height = `${pageHeight}px`;
      session.book.style.display = 'flex';

      const pageFlip = new PageFlip(session.book, {
        width: pageWidth,
        height: pageHeight,
        sizing: 'fixed',
        drawShadow: true,
        flippingTime: duration,
        usePortrait: true,
        initialPage: 0,
        autoSize: false,
        maxShadowOpacity: animation === 'dramatic' ? 0.42 : 0.28,
        hardCovers: false,
        allowTouchScroll: false,
        respectInteractiveContent: true,
        respectReducedMotion: true,
        pageBackground: '#ffffff',
        injectStyles: true,
      });
      session.flip = pageFlip;

      let resolveLoaded;
      const loadedPromise = new Promise((resolve) => { resolveLoaded = resolve; });
      pageFlip.on('loaded', (event) => resolveLoaded(event?.data || {}));
      pageFlip.on('flip', (event) => handlePageTurn(session, event));
      pageFlip.on('changeOrientation', () => handlePageTurn(session, {}));
      pageFlip.loadFromHTML(pageElements);

      let loadedTimeout;
      const loadedSnapshot = await Promise.race([
        loadedPromise,
        new Promise((resolve, reject) => {
          loadedTimeout = window.setTimeout(
            () => reject(new Error('The flipbook engine did not finish initializing.')),
            15000,
          );
        }),
      ]).finally(() => window.clearTimeout(loadedTimeout));
      if (!isCurrent(session)) return;
      const visible = Array.isArray(loadedSnapshot.visiblePages) && loadedSnapshot.visiblePages.length
        ? loadedSnapshot.visiblePages
        : currentVisiblePages(session);
      syncControls(session, { ...loadedSnapshot, visiblePages: visible });
      updateRenderWindow(session, visible);
      await renderVisiblePages(session, visible, true);
      if (!isCurrent(session)) return;

      setProgress(session.ui, 100, session.ui.labelFinalize, session.ui.labelFinalize, '', false);
      setVisible(session.loading, false);
      session.book.setAttribute('aria-label', `Interactive PDF. ${session.totalPages} pages.`);
    } catch (error) {
      if (!isCurrent(session)) return;
      showReaderError(session, error);
    }
  }

  function destroySession(session) {
    if (!session || session.closed) return;
    session.closed = true;
    clearSessionResources(session);
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('pfl-is-open');
    modal.setAttribute('aria-hidden', 'true');

    if (active.session?.modal === modal) {
      const session = active.session;
      active.sequence += 1;
      active.session = null;
      destroySession(session);
      document.body.classList.remove('pfl-modal-open');
    }

    if (active.trigger && document.contains(active.trigger)) active.trigger.focus();
    active.trigger = null;
  }

  function openModal(trigger) {
    const id = trigger.getAttribute('data-pfl-open');
    const modal = document.querySelector(`[data-pfl-modal="${CSS.escape(id)}"]`);
    if (!modal) return;

    if (active.session?.modal === modal) return;
    if (active.session) closeModal(active.session.modal);

    active.trigger = trigger;
    const sequence = ++active.sequence;
    const session = {
      sequence,
      closed: false,
      failed: false,
      modal,
      stage: $(modal, '.pfl-reader-stage'),
      book: $(modal, '.pfl-flipbook'),
      loading: $(modal, '.pfl-reader-loading'),
      error: $(modal, '.pfl-reader-error'),
      shell: $(modal, '.pfl-reader-shell'),
      previous: $(modal, '.pfl-prev'),
      next: $(modal, '.pfl-next'),
      current: $(modal, '.pfl-current-page'),
      total: $(modal, '.pfl-total-pages'),
      ui: progressUI(modal),
      loadingTask: null,
      downloadComplete: false,
      pdf: null,
      flip: null,
      totalPages: 0,
      pageWidth: 0,
      pageHeight: 0,
      pageHolders: [],
      wanted: new Set(),
      rendered: new Map(),
      rendering: new Map(),
    };
    active.session = session;

    setVisible(session.loading, true);
    setVisible(session.error, false);
    session.book.style.display = 'none';
    session.book.replaceChildren();
    session.previous.disabled = true;
    session.next.disabled = true;
    session.current.textContent = '1';
    session.total.textContent = '—';
    setProgress(session.ui, 0, session.ui.labelDownload, session.ui.labelUnknown, '', true);

    modal.classList.add('pfl-is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('pfl-modal-open');
    const closeButton = $(modal, '.pfl-reader-close');
    if (closeButton) closeButton.focus();

    initializeReader(session, trigger.getAttribute('data-pfl-pdf'));
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const trigger = target.closest('[data-pfl-open]');
    if (trigger) {
      openModal(trigger);
      return;
    }

    const closeButton = target.closest('.pfl-reader-close');
    if (closeButton) {
      closeModal(closeButton.closest('.pfl-reader-modal'));
      return;
    }

    if (target.classList.contains('pfl-reader-modal') && active.session) {
      closeModal(active.session.modal);
    }
  });

  document.addEventListener('click', (event) => {
    if (!active.session) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const session = active.session;
    if (target.closest('.pfl-prev')) {
      session.flip?.flipPrev();
    } else if (target.closest('.pfl-next')) {
      session.flip?.flipNext();
    }
  });

  document.addEventListener('keydown', (event) => {
    const session = active.session;
    if (!session) return;

    if (event.key === 'Escape') {
      closeModal(session.modal);
      return;
    }

    if (event.key === 'Tab') {
      const focusable = session.modal.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    const target = event.target;
    if (target?.isContentEditable || target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (!session.flip) return;

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      session.flip.flipNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      session.flip.flipPrev();
    }
  });
})();
