/* Case-study panels (Continuum, AI SDLC Workbench): open, close, and play any video. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('dialog.case-dialog').forEach(function (dialog) {
    if (typeof dialog.showModal !== 'function') return;
    var id = dialog.id;
    var video = dialog.querySelector('video');

    function open() {
      if (dialog.open) return;
      dialog.showModal();
      root.style.overflow = 'hidden';
      // muted autoplay, unless the visitor prefers reduced motion; the controls stay available
      if (video && !reduced) {
        video.currentTime = 0;
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      }
    }

    function close() { dialog.close(); }

    dialog.addEventListener('close', function () {
      root.style.overflow = '';
      if (video) video.pause();
      if (location.hash === '#' + id) history.replaceState(null, '', location.pathname + location.search);
    });

    // a click on the backdrop (outside the panel) closes it
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    var closeBtn = dialog.querySelector('.case-close');
    if (closeBtn) closeBtn.addEventListener('click', close);

    document.querySelectorAll('[data-case-open="' + id + '"]').forEach(function (btn) {
      btn.addEventListener('click', open);
    });
    if (location.hash === '#' + id) open();
  });
})();
