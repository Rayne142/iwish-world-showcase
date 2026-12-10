const time = document.querySelector("#sandbox-time");
const residents = document.querySelector("#sandbox-resident");
const canvas = document.querySelector("#sandbox-map");
const context = canvas.getContext("2d");
const status = document.querySelector("#sandbox-status");
const chat = document.querySelector("#sandbox-chat");
const stages = { child: "儿童", juvenile: "少年", adult: "成年", elder: "老年" };
const colors = {
  berry: "#b6543d", wood: "#967044", stone: "#687276", fiber: "#63804b",
  farm: "#a47d37", rest: "#2d6866",
};
const center = canvas.width / 2;
let snapshots;
let snapshot;
let selected;

function mapPoint({ x, y }) {
  const scale = (center - 12) / snapshot.terrainRadius;
  return [center + x * scale, center + y * scale];
}

function disc(x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

function drawMap() {
  const scale = (center - 12) / snapshot.terrainRadius;
  context.clearRect(0, 0, canvas.width, canvas.height);
  disc(center, center, snapshot.terrainRadius * scale, "#eae4d6");
  disc(center, center, snapshot.homeRadius * scale, "#e3e9dc");
  context.strokeStyle = "#9b8060";
  context.lineWidth = 2;
  context.stroke();

  context.fillStyle = "#aaa597";
  for (const obstacle of snapshot.obstacles) {
    const [x, y] = mapPoint(obstacle);
    context.fillRect(x - obstacle.halfX * scale, y - obstacle.halfY * scale,
      2 * obstacle.halfX * scale, 2 * obstacle.halfY * scale);
  }
  for (const node of snapshot.nodes) {
    const [x, y] = mapPoint(node);
    context.globalAlpha = node.stock === 0 ? 0.35 : 0.85;
    context.fillStyle = colors[node.type] ?? "#64716f";
    context.fillRect(x - 2, y - 2, 4, 4);
  }
  context.globalAlpha = 1;
  for (const resident of snapshot.residents) disc(...mapPoint(resident), 4.5, "#182628");
  if (selected) {
    const [x, y] = mapPoint(selected);
    disc(x, y, 9, "#fbfaf6");
    disc(x, y, 6, "#b6543d");
    context.font = "16px sans-serif";
    context.textAlign = x > canvas.width - 105 ? "right" : "left";
    const labelX = x + (context.textAlign === "right" ? -13 : 13);
    const labelY = Math.max(23, y - 11);
    context.strokeStyle = "#fbfaf6";
    context.lineWidth = 4;
    context.strokeText(selected.name, labelX, labelY);
    context.fillStyle = "#182628";
    context.fillText(selected.name, labelX, labelY);
  }
}

function selectResident(id) {
  selected = snapshot.residents.find((resident) => String(resident.id) === id);
  residents.value = selected ? String(selected.id) : "";
  document.querySelector("#sandbox-name").textContent = selected?.name ?? "暂无在家居民";
  document.querySelector("#sandbox-stage").textContent = stages[selected?.stage] ?? "";
  const needs = document.querySelector("#sandbox-needs");
  needs.replaceChildren();
  if (selected) {
    const values = [["饱食", selected.food], ["体力", selected.energy], ["健康", selected.health]];
    for (const [label, value] of values) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const amount = document.createElement("dd");
      term.textContent = label;
      amount.textContent = value;
      row.append(term, amount);
      needs.append(row);
    }
  }
  chat.disabled = !selected;
  drawMap();
}

function showSnapshot(index) {
  const previous = selected?.id;
  snapshot = snapshots[index];
  residents.replaceChildren(...snapshot.residents.map(({ id, name }) => new Option(name, id)));
  residents.disabled = !snapshot.residents.length;
  const id = snapshot.residents.find((resident) => resident.id === previous)?.id ?? snapshot.residents[0]?.id;
  document.querySelector("#sandbox-count").textContent =
    `${snapshot.residents.length} 位居民在家 · ${snapshot.ghosts} 位 Ghost 留场`;
  selectResident(String(id));
}

time.addEventListener("change", () => showSnapshot(Number(time.value)));
residents.addEventListener("change", () => selectResident(residents.value));
canvas.addEventListener("click", (event) => {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
  const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
  let nearest;
  let distance = 17 * canvas.width / bounds.width;
  for (const resident of snapshot.residents) {
    const [rx, ry] = mapPoint(resident);
    const candidate = Math.hypot(x - rx, y - ry);
    if (candidate < distance) {
      nearest = resident;
      distance = candidate;
    }
  }
  if (nearest) selectResident(String(nearest.id));
});
chat.addEventListener("click", () => {
  if (!selected) return;
  chat.dispatchEvent(new CustomEvent("iwish:sandbox-chat", {
    bubbles: true,
    detail: {
      name: selected.name, date: snapshot.date, stage: stages[selected.stage] ?? "记录所示",
      latest: snapshot === snapshots.at(-1),
    },
  }));
});

try {
  const response = await fetch(new URL("./world-snapshots.json", import.meta.url));
  if (!response.ok) throw new Error("snapshot-request-failed");
  snapshots = await response.json();
  time.replaceChildren(...snapshots.map(({ date }, index) => new Option(date, index)));
  time.selectedIndex = snapshots.length - 1;
  showSnapshot(time.selectedIndex);
  document.querySelector("#sandbox-content").hidden = false;
  status.hidden = true;
} catch {
  status.textContent = "世界快照加载失败。请刷新页面重试。";
}
