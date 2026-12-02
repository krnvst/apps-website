if (location.pathname.endsWith('/templates/35-zupynka.html')) {
  for (const link of document.querySelectorAll('a[href^="./"]')) {
    link.setAttribute('href', '../dist/35-zupynka/' + link.getAttribute('href').slice(2));
  }
}
