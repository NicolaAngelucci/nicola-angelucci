(() => {
  const reader = document.getElementById('book-reader');
  const book = document.getElementById('book-pages');
  const foldHint = document.getElementById('book-fold-hint');
  const foldPreview = foldHint.querySelector('img');
  const index = document.getElementById('book-contents');
  const downloads = document.getElementById('book-downloads');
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
  const insideCover = addPage('book-endpaper book-title-page');
  insideCover.dataset.density = 'hard';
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
      image.src = `../assets/niks-book/score-${scoreNumber}-${pageNumber}.jpg`;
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
  let showedFoldHint = false;

  function centerBook() {
    const current = pageFlip.getCurrentPageIndex();
    const landscape = pageFlip.getOrientation() === 'landscape';
    const bounds = pageFlip.getBoundsRect();
    const offset = landscape && !openingCover && (current === 0 || current === last)
      ? bounds.pageWidth / 2 * (current === 0 ? -1 : 1)
      : 0;
    book.style.setProperty('--book-offset', `${offset}px`);
    foldHint.style.left = `${bounds.left + bounds.width + offset}px`;
    foldHint.style.top = `${bounds.top + bounds.height}px`;
    if (openingCover) {
      book.style.setProperty('--cover-hinge-x', `${landscape ? bounds.left : 0}px`);
      book.style.setProperty('--cover-hinge-y', `${bounds.top}px`);
    }
  }

  function updateControls() {
    centerBook();
    const current = pageFlip.getCurrentPageIndex();
    const landscape = pageFlip.getOrientation() === 'landscape';
    if (current !== 1) foldHint.hidden = true;
    open.tabIndex = current === 0 ? 0 : -1;
    const end = landscape && current > 0 && current < last ? current + 1 : current;
    const visibleSongs = new Set(pages.slice(current, end + 1).filter(Boolean).map(page => page.song));
    index.value = visibleSongs.values().next().value?.firstPage ?? 0;
    downloads.replaceChildren(...[...visibleSongs].map(({ title, link }) => {
      const download = link.cloneNode();
      download.textContent = `Download PDF · ${title}`;
      return download;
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
  index.addEventListener('change', () => {
    if (index.value !== '0') pageFlip.turnToPage(Number(index.value));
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
  foldHint.addEventListener('animationend', event => {
    if (event.target === foldHint) foldHint.hidden = true;
  });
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
    if (data === 'read' && !showedFoldHint && !reducedMotion.matches && pageFlip.getCurrentPageIndex() === 1) {
      showedFoldHint = true;
      const underneath = pageFlip.getOrientation() === 'landscape' ? pages[4] : pages[2];
      foldPreview.src = underneath.image.src;
      foldHint.hidden = false;
    } else if (data === 'flipping' || data === 'user_fold') {
      foldHint.hidden = true;
    }
  });
  pageFlip.loadFromHTML(book.querySelectorAll('.book-page'));
  updateControls();
  pdfList.hidden = true;

  new ResizeObserver(() => {
    pageFlip.update();
    updateControls();
  }).observe(book);
})();
