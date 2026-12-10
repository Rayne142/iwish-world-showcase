const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let data;
let kind = "stories";
let pageSize = 30;
const kindLabels = {
  "social:message": "居民交流",
  "personal-reflection": "内心反思",
  "personal-thought": "内心念头",
  "resident-grown": "成长时刻",
  explored: "探索",
  "task-completed": "协作完成",
  birth: "新生",
  died: "离世",
  "tnw-match-start": "TNW 赛事",
  "sc-wish": "许愿",
};

function readableDate(value) {
  const seasons = { Sp: "春", Su: "夏", Au: "秋", Wi: "冬" };
  return String(value || "").replace(/Y(\d+) (Sp|Su|Au|Wi)\d+ D(\d+)/, (_, year, season, day) => `第${year}年 · ${seasons[season]} · 第${day}天`);
}

function readableKind(value) {
  return kindLabels[value] || value || "居民记录";
}

async function loadRecords() {
  try {
    const response = await fetch("/api/public-records", { cache: "no-store" });
    if (!response.ok) throw new Error("local-live-records-unavailable");
    data = await response.json();
    render(true);
    return;
  } catch {
    try {
      const response = await fetch("showcase-data.json", { cache: "no-store" });
      if (!response.ok) throw new Error("snapshot-unavailable");
      data = await response.json();
      render(false);
    } catch {
      $("#recordList").innerHTML = '<p class="empty-records">暂时无法读取居民记录。</p>';
    }
  }
}

function collection() {
  if (kind === "stories") return data.stories || [];
  if (kind === "reflections") return data.reflections || [];
  if (kind === "thoughts") return data.innerThoughts || [];
  return data.highlights || [];
}

function matches() {
  const resident = $("#recordResident").value;
  const term = $("#recordSearch").value.trim().toLocaleLowerCase();
  return collection().filter((item) => {
    const people = [item.name, ...(item.people || [])].filter(Boolean);
    const personMatches = !resident || people.includes(resident);
    const text = [item.name, item.date, item.kind, item.label, item.text, item.event, ...(item.people || [])].filter(Boolean).join(" ").toLocaleLowerCase();
    return personMatches && (!term || text.includes(term));
  });
}

function renderCard(item) {
  if (kind === "events") {
    const participants = item.people?.length ? `<p class="record-event">在场人物 · ${escapeHtml(item.people.join("、"))}</p>` : "";
    return `<article class="record-entry"><div class="record-meta"><strong>${escapeHtml(readableDate(item.date || "世界记录"))}</strong>重要事件</div><div class="record-body"><span class="badge">${escapeHtml(readableKind(item.kind))}</span>${item.label ? `<span class="badge">${escapeHtml(item.label)}</span>` : ""}${item.text ? `<p>${escapeHtml(item.text)}</p>` : ""}${participants}</div></article>`;
  }
  const emotion = item.emotion ? `<span class="badge badge-emotion">当时感受 · ${escapeHtml(item.emotion)}${Number.isFinite(item.intensity) ? ` ${Math.round(item.intensity * 100)}%` : ""}</span>` : "";
  const source = item.event ? `<p class="record-event">对应事件 · ${escapeHtml(item.event)}</p>` : "";
  return `<article class="record-entry"><div class="record-meta"><strong>${escapeHtml(item.name)}</strong>${escapeHtml(readableDate(item.date))}<br>个人记录</div><div class="record-body"><span class="badge">${escapeHtml(readableKind(item.kind))}</span>${emotion}<p>${escapeHtml(item.text)}</p>${source}</div></article>`;
}

function render(live) {
  const residents = [...new Set([...(data.residents || []).map((r) => r.name), ...(data.stories || []).map((r) => r.name), ...(data.reflections || []).map((r) => r.name)])].filter(Boolean).sort((a,b) => a.localeCompare(b, "zh-CN"));
  const select = $("#recordResident");
  const chosen = select.value;
  select.innerHTML = '<option value="">所有居民</option>' + residents.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
  select.value = residents.includes(chosen) ? chosen : "";
  const current = data.current || {};
  const stats = [
    [readableDate(current.date || "历史快照"), "世界时间"],
    [current.population ?? "—", "在家居民"],
    [(data.stories || []).length, "故事记录"],
    [(data.reflections || []).length + (data.innerThoughts || []).length, "内心记录"],
  ];
  $("#recordStats").innerHTML = stats.map(([value,label]) => `<div class="record-stat"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`).join("");
  const stamp = data.generatedAt ? new Date(data.generatedAt).toLocaleString("zh-CN") : "静态快照";
  $("#recordFreshness").textContent = `${live ? "实时更新" : "发布快照"} · 更新于 ${stamp} · 当前模拟时点 ${readableDate(current.date || "未标注")}`;
  draw();
}

function draw() {
  const rows = matches();
  const visible = rows.slice(-pageSize).reverse();
  $("#recordList").innerHTML = visible.map(renderCard).join("") || '<p class="empty-records">没有找到匹配的记录。</p>';
  $("#recordMore").hidden = rows.length <= pageSize;
}

$("#recordResident")?.addEventListener("change", draw);
$("#recordSearch")?.addEventListener("input", () => { pageSize = 30; draw(); });
document.querySelectorAll("[data-record-kind]").forEach((button) => button.addEventListener("click", () => {
  kind = button.dataset.recordKind;
  pageSize = 30;
  document.querySelectorAll("[data-record-kind]").forEach((tab) => tab.classList.toggle("active", tab === button));
  draw();
}));
$("#recordMore")?.addEventListener("click", () => { pageSize += 30; draw(); });
void loadRecords();
