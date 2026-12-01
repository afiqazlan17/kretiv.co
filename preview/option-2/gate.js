// Runs before first paint: decides whether the opening plays on this visit.
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  try {
    var q = location.search;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var seen = sessionStorage.getItem('k-intro');
    var force = /[?&]intro\b/.test(q);
    if (force || (!reduce && !seen && !/[?&]nointro\b/.test(q))) root.classList.add('intro-on');
  } catch (e) {}
  // If the main script never arrives, show the page anyway.
  setTimeout(function () { root.classList.remove('intro-on'); root.classList.add('ready'); }, 11000);
})();
