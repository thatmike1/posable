// render in place so the same navigation works from disk and on the public site.
(() => {
  const header = document.currentScript.parentElement;
  header.innerHTML = `
    <a class="brand" href="index.html" aria-label="Posable home"><img src="assets/pose.svg" width="40" height="40" alt="">Posable</a>
    <nav aria-label="Main">
      <a href="demo.html">Exercise library</a>
      <a href="customize.html">Customize</a>
      <a href="docs.html">Docs</a>
      <a href="https://github.com/thatmike1/posable">GitHub <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg></a>
    </nav>`;
  for (const link of header.querySelectorAll('nav a')) {
    if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
  }
})();
