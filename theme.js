/* Night mode. Loaded in the head so the saved choice applies before the page is drawn. */
(function () {
  var root = document.documentElement, KEY = 'fragdex.theme', saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#070b1d' : '#ffffff';
    var button = document.getElementById('theme');
    if (button) button.setAttribute('aria-checked', String(theme === 'dark'));
  }
  apply(saved === 'dark' ? 'dark' : 'light');

  document.addEventListener('DOMContentLoaded', function () {
    apply(root.getAttribute('data-theme'));
    var button = document.getElementById('theme');
    if (!button) return;
    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.classList.add('theming');
      apply(next);
      setTimeout(function () { root.classList.remove('theming'); }, 350);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  });
})();
