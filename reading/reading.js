const readingSearch = document.querySelector("#reading-search");
const sourceContent = document.querySelector(".source-content");
const searchStatus = document.querySelector("#reading-search-status");
const previousMatch = document.querySelector("#search-previous");
const nextMatch = document.querySelector("#search-next");
let matches = [];
let currentMatch = -1;
let searchTimer;

function updateSearchStatus() {
  previousMatch.disabled = matches.length === 0;
  nextMatch.disabled = matches.length === 0;
  if (!readingSearch.value.trim()) {
    searchStatus.textContent = "";
  } else if (matches.length === 0) {
    searchStatus.textContent = "未找到匹配内容";
  } else {
    searchStatus.textContent = `第 ${currentMatch + 1} / ${matches.length} 处匹配`;
  }
}

function selectMatch(index) {
  if (matches.length === 0) return;
  matches[currentMatch]?.classList.remove("search-current");
  currentMatch = (index + matches.length) % matches.length;
  const match = matches[currentMatch];
  match.classList.add("search-current");
  match.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  updateSearchStatus();
}

function searchSource() {
  for (const mark of matches) mark.replaceWith(document.createTextNode(mark.textContent));
  sourceContent.normalize();
  matches = [];
  currentMatch = -1;
  const query = readingSearch.value.trim().toLocaleLowerCase();
  if (query) {
    const walker = document.createTreeWalker(sourceContent, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const text = node.textContent;
      const lower = text.toLocaleLowerCase();
      let position = lower.indexOf(query);
      if (position === -1) continue;
      const fragment = document.createDocumentFragment();
      let start = 0;
      while (position !== -1) {
        fragment.append(document.createTextNode(text.slice(start, position)));
        const mark = document.createElement("mark");
        mark.textContent = text.slice(position, position + query.length);
        fragment.append(mark);
        matches.push(mark);
        start = position + query.length;
        position = lower.indexOf(query, start);
      }
      fragment.append(document.createTextNode(text.slice(start)));
      node.replaceWith(fragment);
    }
  }
  updateSearchStatus();
  if (matches.length) selectMatch(0);
}

readingSearch.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(searchSource, 180);
});
readingSearch.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  clearTimeout(searchTimer);
  searchSource();
});
previousMatch.addEventListener("click", () => selectMatch(currentMatch - 1));
nextMatch.addEventListener("click", () => selectMatch(currentMatch + 1));
