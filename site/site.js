// O site todo usa este arquivo: marca o sistema de quem abriu e mostra a versão.
(function () {
  var BASE = 'https://github.com/Lelokz/Loftchat.com.br/releases/latest/download/';
  var ARQUIVO = { Windows: 'Loftchat-Setup.exe', Linux: 'Loftchat.AppImage', Android: 'Loftchat-Android.apk' };
  var ua = navigator.userAgent;
  var so = /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows' : /Linux|X11/i.test(ua) ? 'Linux' : null;

  // Links diretos de cada sistema (página Baixar, rodapé e fechamento).
  document.querySelectorAll('[data-so]').forEach(function (a) {
    if (a.tagName === 'A') a.href = BASE + ARQUIVO[a.getAttribute('data-so')];
  });

  // Botão grande: já baixa o do seu sistema. Sem sistema conhecido (iPhone,
  // Mac), leva para a página Baixar.
  document.querySelectorAll('[data-baixar-meu]').forEach(function (a) {
    var texto = a.querySelector('span');
    if (so === null) {
      a.href = '/baixar/';
      if (texto) texto.textContent = 'Baixar o Loftchat';
      return;
    }
    a.href = BASE + ARQUIVO[so];
    if (texto) texto.textContent = 'Baixar para ' + so;
  });
  document.querySelectorAll('[data-outros]').forEach(function (el) {
    var outros = ['Windows', 'Linux', 'Android'].filter(function (s) { return s !== so; });
    el.textContent = so === null ? 'Para Windows, Linux e Android' : 'Também para ' + outros.join(' e ');
  });

  // Página Baixar: o cartão do seu sistema vem primeiro e marcado.
  var grade = document.querySelector('.sistemas-grade');
  if (grade && so !== null) {
    var meu = grade.querySelector('.sistema[data-sistema="' + so + '"]');
    if (meu) {
      grade.querySelectorAll('.sistema').forEach(function (c) {
        c.classList.remove('seu');
        var b = c.querySelector('.btn');
        b.classList.remove('btn--claro');
        b.classList.add('btn--vidro');
        var selo = c.querySelector('.selo');
        if (selo) selo.remove();
      });
      meu.classList.add('seu');
      var botao = meu.querySelector('.btn');
      botao.classList.remove('btn--vidro');
      botao.classList.add('btn--claro');
      meu.insertAdjacentHTML('afterbegin', '<span class="selo">SEU SISTEMA</span>');
      grade.prepend(meu);
    }
  }

  // A versão que está para baixar (a última publicada no GitHub).
  var alvos = document.querySelectorAll('.versao-atual');
  if (alvos.length > 0) {
    fetch('https://api.github.com/repos/Lelokz/Loftchat.com.br/releases/latest')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        // O título da página ("Loftchat 0.20.0 · Patch 8"): a etiqueta é só o
        // número de máquina (a data), que nunca aparece (10/12/2026).
        var v = d && d.name ? d.name.replace(/^Loftchat\s*/, '') : '';
        if (v === '') return;
        alvos.forEach(function (el) { el.textContent = 'Versão ' + v + '.'; el.hidden = false; });
      })
      .catch(function () {});
  }

  // O service worker do site antigo some sozinho (ver sw.js).
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
  }
})();
