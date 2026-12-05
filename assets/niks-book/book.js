(() => {
  const reader = document.getElementById('book-reader');
  const book = document.getElementById('book-pages');
  const foldHint = document.getElementById('book-fold-hint');
  const foldPreview = foldHint.querySelector('img');
  const index = document.getElementById('book-contents');
  const songControls = document.getElementById('book-song-controls');
  const mobileDownloads = document.getElementById('book-downloads');
  const pageDownloads = document.getElementById('book-page-downloads');
  const downloadTemplate = document.getElementById('book-page-download-template');
  const pdfList = document.getElementById('book-pdf-list');
  const scores = [...pdfList.querySelectorAll('.score')];
  if (!window.St?.PageFlip || !scores.length) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pageFlip = new St.PageFlip(book, {
    width: 540,
    height: 720,
    size: 'stretch',
    minWidth: 350,
    maxWidth: 700,
    minHeight: 180,
    maxHeight: 940,
    autoSize: false,
    showCover: true,
    showPageCorners: false,
    mobileScrollSupport: false,
    maxShadowOpacity: 0.6,
    flippingTime: 750,
  });

  function addPage(classes = '') {
    const page = document.createElement('div');
    page.className = `book-page ${classes}`;
    book.append(page);
    return page;
  }

  const cover = addPage('book-cover');
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'book-open';
  open.setAttribute('aria-label', "Open Nik's Book");
  const subtitle = document.createElement('span');
  subtitle.className = 'book-cover-copy';
  subtitle.append(`${scores.length} original songs by`, document.createElement('br'), 'Nicola Angelucci');
  open.append(subtitle);
  cover.append(open);
  // StPageFlip reserves button events for clicks. Its page surface handles dragging.
  const coverEdge = document.createElement('span');
  coverEdge.className = 'book-cover-edge';
  coverEdge.setAttribute('aria-hidden', 'true');
  cover.append(coverEdge);
  const insideCover = addPage('book-endpaper book-title-page');
  const innerTitle = document.createElement('p');
  innerTitle.textContent = "Nik's Book";
  const author = document.createElement('p');
  author.textContent = 'Nicola Angelucci';
  const titlePage = document.createElement('div');
  titlePage.append(innerTitle, author);
  insideCover.append(titlePage);

  const pages = [null, null];
  for (const [songIndex, score] of scores.entries()) {
    const title = score.querySelector('span').textContent;
    const link = score.querySelector('a');
    const pageCount = Number(score.dataset.pages);
    const song = { title, link, firstPage: pages.length };
    index.add(new Option(title, song.firstPage));

    for (let number = 1; number <= pageCount; number++) {
      const image = new Image();
      const scoreNumber = String(songIndex + 1).padStart(2, '0');
      const pageNumber = String(number).padStart(String(pageCount).length, '0');
      image.alt = `${title}, score page ${number} of ${pageCount}`;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.draggable = false;
      image.src = `../assets/niks-book/score-${scoreNumber}-${pageNumber}.jpg${link.search}`;
      addPage().append(image);
      pages.push({ song, image });
    }
  }

  if (pages.length % 2 === 0) {
    addPage('book-endpaper');
    pages.push(null);
  }
  addPage('book-back');
  const last = pages.push(null) - 1;
  let openingCover = false;
  function updateFoldHint(reading) {
    const current = pageFlip.getCurrentPageIndex();
    foldHint.hidden = !reading || current > 1;
    if (foldHint.hidden) return;

    foldHint.classList.toggle('book-fold-on-cover', current === 0);
    if (current === 1) {
      const underneath = pageFlip.getOrientation() === 'landscape' ? pages[4] : pages[2];
      if (foldPreview.src !== underneath.image.src) foldPreview.src = underneath.image.src;
    }
  }

  function centerBook() {
    const current = pageFlip.getCurrentPageIndex();
    const landscape = pageFlip.getOrientation() === 'landscape';
    const bounds = pageFlip.getBoundsRect();
    const closed = current === 0 && !openingCover;
    const coverShift = Math.min(book.clientWidth * 0.19, (book.clientWidth - bounds.pageWidth) / 2);
    const singlePageOffset = landscape ? bounds.pageWidth / 2 : 0;
    const offset = closed ? -singlePageOffset - coverShift : current === last ? singlePageOffset : 0;
    book.style.setProperty('--book-offset', `${offset}px`);
    const rightEdge = bounds.left + bounds.width + offset;
    pageDownloads.style.setProperty('--first-page-edge', `${bounds.left + offset}px`);
    pageDownloads.style.setProperty('--last-page-edge', `${rightEdge}px`);
    pageDownloads.style.setProperty('--score-top', `${bounds.top}px`);
    foldHint.style.left = `${rightEdge}px`;
    songControls.style.left = `${rightEdge - (landscape && current === last ? bounds.pageWidth : 0)}px`;
    songControls.style.top = `${bounds.top}px`;
    foldHint.style.top = `${bounds.top + bounds.height}px`;
  }

  function updateControls() {
    centerBook();
    const current = pageFlip.getCurrentPageIndex();
    const landscape = pageFlip.getOrientation() === 'landscape';
    updateFoldHint(pageFlip.getState() === 'read');
    open.tabIndex = current === 0 ? 0 : -1;
    const end = landscape && current > 0 && current < last ? current + 1 : current;
    const visibleSongs = new Set(pages.slice(current, end + 1).filter(Boolean).map(page => page.song));
    const previousSong = pages[Number(index.value)]?.song;
    const selectedSong = visibleSongs.has(previousSong) ? previousSong : visibleSongs.values().next().value;
    index.value = selectedSong?.firstPage ?? 0;
    pageDownloads.replaceChildren(...pages.slice(current, end + 1).flatMap((page, side) => {
      if (!page) return [];
      const link = downloadTemplate.content.firstElementChild.cloneNode(true);
      link.href = page.song.link.href;
      link.setAttribute('aria-label', `Download PDF: ${page.song.title}`);
      link.title = page.song.title;
      link.dataset.side = landscape && side === 0 ? 'left' : 'right';
      return [link];
    }));
    pageDownloads.hidden = pageFlip.getState() !== 'read';
    mobileDownloads.replaceChildren(...[...visibleSongs].map(({ title, link }) => {
      const mobileLink = link.cloneNode();
      mobileLink.textContent = `Download PDF · ${title}`;
      return mobileLink;
    }));
    for (const page of pages.slice(Math.max(0, current - 2), end + 3)) {
      if (page) page.image.loading = 'eager';
    }
  }

  function turn(direction) {
    if (pageFlip.getState() === 'flipping') return;
    const current = pageFlip.getCurrentPageIndex();
    if (direction > 0 ? current === last : current === 0) return;
    if (reducedMotion.matches) {
      if (direction > 0) pageFlip.turnToNextPage();
      else pageFlip.turnToPrevPage();
    } else if (direction > 0) {
      pageFlip.flipNext('bottom');
    } else {
      pageFlip.flipPrev('bottom');
    }
  }

  open.addEventListener('click', () => {
    book.focus({ preventScroll: true });
    turn(1);
  });

  let coverTap = null;
  coverEdge.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.isPrimary) {
      coverTap = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  coverEdge.addEventListener('pointerup', event => {
    if (coverTap?.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - coverTap.x, event.clientY - coverTap.y);
    coverTap = null;
    if (distance <= 5) {
      setTimeout(() => {
        if (pageFlip.getCurrentPageIndex() === 0 && pageFlip.getState() === 'read') turn(1);
      }, 0);
    }
  });
  coverEdge.addEventListener('pointercancel', () => { coverTap = null; });
  index.addEventListener('pointerdown', () => index.classList.add('index-pointer-focus'));
  index.addEventListener('keydown', () => index.classList.remove('index-pointer-focus'));
  index.addEventListener('blur', () => index.classList.remove('index-pointer-focus'));
  index.addEventListener('change', () => {
    if (index.value !== '0') pageFlip.turnToPage(Number(index.value));
    updateControls();
  });

  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.('input, select, textarea, [contenteditable]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.target !== document.body && !reader.contains(event.target)) return;
    event.preventDefault();
    turn(event.key === 'ArrowRight' ? 1 : -1);
  });

  reader.hidden = false;
  pageFlip.on('flip', updateControls);
  pageFlip.on('changeState', ({ data }) => {
    if (data === 'flipping' && pageFlip.getCurrentPageIndex() === 0) {
      openingCover = true;
      book.classList.add('book-opening');
      centerBook();
    } else if (data === 'read' && openingCover) {
      openingCover = false;
      book.classList.remove('book-opening');
      centerBook();
    }
    pageDownloads.hidden = data !== 'read';
    updateFoldHint(data === 'read');
  });
  pageFlip.loadFromHTML(book.querySelectorAll('.book-page'));
  // Keep the front cover as a single page, with the same flexible rendering as the sheets.
  pageFlip.getPage(0).setDensity('soft');
  updateControls();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => book.classList.add('book-positioned'));
  });
  pdfList.hidden = true;

  new ResizeObserver(() => {
    pageFlip.update();
    updateControls();
  }).observe(book);
})();
