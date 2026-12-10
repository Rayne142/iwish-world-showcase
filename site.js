const page = document.body.dataset.page || "home";
const pages = [
  ["index.html", "总览", "home"],
  ["tnw/index.html", "TNW", "tnw"],
  ["iwish/index.html", "I Wish", "iwish"],
  ["if/index.html", "IF", "if"],
  ["stories/index.html", "叙事实录", "stories"],
  ["lab/index.html", "功能实验", "lab"],
];

const header = document.querySelector("#site-header");
if (header) {
  header.innerHTML = `<header class="site-header"><div class="header-inner"><a class="wordmark" href="index.html" aria-label="项目总览"><span class="wordmark-symbol">◎</span><span>TNW / I Wish / IF</span></a><nav class="main-nav" aria-label="主导航">${pages.map(([href, label, id]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav><a class="header-action" href="lab/index.html">试一个新故事 <span>↗</span></a></div></header>`;
  if (["127.0.0.1", "localhost"].includes(location.hostname)) {
    const localLink = document.createElement("a");
    localLink.href = "/game.html";
    localLink.className = "local-play-link";
    localLink.textContent = "本地游戏原型";
    localLink.setAttribute("aria-label", "打开本地 I Wish 游戏原型");
    header.querySelector(".main-nav")?.append(localLink);
  }
}

const footer = document.querySelector("#site-footer");
if (footer) {
  footer.innerHTML = `<footer class="site-footer"><div class="footer-inner"><a class="wordmark" href="index.html"><span class="wordmark-symbol">◎</span><span>TNW / I Wish / IF</span></a><p>从一个会运行的世界，到会留下记忆的人物。</p><a href="lab/index.html">打开一次性效果实验 ↗</a></div></footer>`;
}

document.querySelectorAll("[data-local-play]").forEach((link) => {
  link.hidden = !["127.0.0.1", "localhost"].includes(location.hostname);
});
