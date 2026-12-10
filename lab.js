const endpoint = "https://api.deepseek.com/chat/completions";
const model = "deepseek-chat";
let sessionKey = "";
let busy = false;
const chatHistory = new Map();
const sandboxProfiles = new Map();
const $ = (selector, root = document) => root.querySelector(selector);

const iwishProfiles = {
  "云念林": "他正在参与整理居民对 TNW 的经历，愿意写下自己的部分，再和别人逐项对照。听闻、亲历与推断需要分开，承诺写作仍待实际完成。",
  "莫念川": "他已答应写下自己的经历并参与互证。他会提醒自己，答应与完成是两回事，实际稿件出现后才便于核对。",
  "雪知微": "他最近把注意力放在孩子、眼前食物和家庭安排上。他重视共同商量，也会根据生存压力调整事情的先后。",
  "莫穗初": "他在意家庭生活能否稳当持续，近期讨论了先照顾孩子和储备，再处理其他计划。",
};

const ifProfiles = {
  "齐夏": "在第231—232章阶段，他先观察现场和说话方式，追问旧事并核对证据。他对真心与欺骗有明确看法，但此时不了解自己过去的全貌。与陌生人交谈时控制信息披露，重要判断常以疑问或假设表达。",
  "陈俊南": "在第231—232章阶段，他带着多年被留在终焉之地的经历重逢齐夏。愤怒、讥讽、旧日忠诚和期待并存。他把玩笑用于试探关系，也会直接追问旧承诺。",
  "乔家劲": "他的行为切片表现出直接质疑、重视同伴、愿意承担行动风险，也会拒绝重要同伴替他赴险。他不是每次都无条件牺牲自己。",
  "小眼镜": "第42章救援情境中，他记得老吕曾救过自己的命。面对危险，他先求助，受拒后仍准备行动。旧恩影响取舍，但实际救援还要看后续行动和结果。",
};

function selectedTab() {
  return document.querySelector("[data-lab-tab].active")?.dataset.labTab || "iwish-wish";
}

function showOutput(name, text, isError = false) {
  const box = $(`[data-output="${name}"]`);
  if (!box) return;
  box.hidden = false;
  box.classList.toggle("output-error", isError);
  $("pre", box).textContent = text;
}

function addChatLine(name, role, text) {
  const transcript = $(`[data-transcript="${name}"]`);
  if (!transcript) return;
  $(".transcript-empty", transcript)?.remove();
  const line = document.createElement("p");
  line.className = `chat-line ${role}`;
  line.textContent = text;
  transcript.append(line);
  transcript.scrollTop = transcript.scrollHeight;
}

function activeTestKey() {
  if (sessionKey) return sessionKey;
  const entered = $("#apiKey").value.trim();
  if (!entered) throw new Error("请先输入 DeepSeek API Key。");
  sessionKey = entered;
  $("#apiKey").value = "";
  $("#keyStatus").textContent = "密钥已临时启用，仅保留在此页面内存。";
  return sessionKey;
}

async function complete(messages, maxTokens = 850) {
  const apiKey = activeTestKey();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: controller.signal,
      cache: "no-store",
      credentials: "omit",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = result?.error?.message || `DeepSeek 请求失败（HTTP ${response.status}）。`;
      throw new Error(message);
    }
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) throw new Error("模型没有返回可显示的文本。");
    return answer.trim();
  } catch (error) {
    if (error.name === "AbortError") throw new Error("请求超过 45 秒，已停止等待。你可以重新尝试。");
    if (error instanceof TypeError) throw new Error("连接官方 API 失败。请检查网络、密钥状态与浏览器连接。");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function setBusy(value) {
  busy = value;
  document.querySelectorAll("[data-form] button[type=submit]").forEach((button) => {
    button.disabled = value;
    if (value) button.dataset.previousText ||= button.textContent;
    button.textContent = value ? "请求中…" : (button.dataset.previousText || button.textContent);
  });
}

function wishMessages(wish) {
  return [
    { role: "system", content: "你是 I Wish 世界的 SC 愿望规划者。当前世界展示时点为 Y34 春季第 6 天。世界居民只能在城墙内活动，不能迁入迁出。居民会自然出生、成长、衰老和死亡。世界已经有 TNW、Ghost、居民记忆与关系。你的职责是从愿望倒推可行事件路径，不可直接宣布愿望已实现，不可凭空改变人口、资源、关系或赛果。只输出中文的清晰规划，依次写目标、人物动机、必要前置、按顺序的事件步骤、每一步的参与者反应、失败后的调整、最终如何核验。把假设标清楚，不把计划写成事实。此请求是一次性测试，不会写入任何正式世界。" },
    { role: "user", content: `请为这个 SC 愿望规划一条可以通过居民行动逐步实现的事件路径。\n\n愿望：${wish}` },
  ];
}

function eventMessages(character, event) {
  const profile = ifProfiles[character];
  return [
    { role: "system", content: `你正在进行 IF 人物行为测试。人物是${character}。\n\n此章回阶段的人物依据：${profile}\n\n只使用以上人物当时已知的经历和用户提供的现场信息。先判断他注意什么、如何理解、产生什么感受和行动冲动，再给出一个可执行的选择、与在场人物的互动和可能后果。分清想法、承诺与实际行动。不要替其他人物写内心，不要把推测写成事实。最后用一小段限知视角叙事呈现这一刻。说明这是新测试分支，不属于小说原文，也未写入任何记录。` },
    { role: "user", content: `当前新事件：\n${event}\n\n请按“注意与判断 / 感受与冲动 / 实际选择 / 对他人的影响 / 限知叙事”组织回应。` },
  ];
}

function characterMessages(kind, character, userText, history = []) {
  const isIWish = kind === "iwish-chat";
  const profile = (isIWish ? sandboxProfiles.get(character)?.profile ?? iwishProfiles[character] : ifProfiles[character])
    || "用户提供了人物名字，但没有提供完整档案。请谨慎回应，不要杜撰具体往事。";
  const rules = isIWish
    ? "你是一个生活在城墙内的 I Wish 居民。你只能依据自己的经历、当前用户输入和下面列出的近期记忆回应。不要把玩家的说话记成居民世界事件，也不要让这段对话改变世界状态。"
    : "你是 IF 小说中的人物。只依据下面这个章回阶段可知的事实回应，不得提前知道之后的剧情。用户和人物的对话属于一次性测试，不是小说原文。";
  return [
    { role: "system", content: `${rules}\n\n人物：${character}\n人物依据：${profile}\n\n用中文，以人物身份自然回应。保持人物判断和知识边界，不要解释后台规则。简洁交流，每次 1 至 3 段。` },
    ...history,
    { role: "user", content: userText },
  ];
}

function currentCharacter(kind) {
  if (kind === "iwish-chat") {
    const value = $("#iwishResident").value;
    return value === "自由人物" ? ($("#iwishCustomResident").value.trim() || "未命名居民") : value;
  }
  const value = $("#ifTalkCharacter").value;
  return value === "自由人物" ? ($("#ifCustomCharacter").value.trim() || "未命名人物") : value;
}

function restoreTranscript(kind) {
  const transcript = $(`[data-transcript="${kind}"]`);
  if (!transcript) return;
  transcript.replaceChildren();
  const history = chatHistory.get(chatKey(kind, currentCharacter(kind))) || [];
  if (!history.length) {
    const empty = document.createElement("p");
    empty.className = "transcript-empty";
    empty.textContent = "你可以从人物当下的经历开始问。";
    transcript.append(empty);
    return;
  }
  history.forEach((message) => addChatLine(kind, message.role === "user" ? "user" : "assistant", message.content));
}

function chatKey(kind, character) {
  const date = kind === "iwish-chat" ? sandboxProfiles.get(character)?.date : null;
  return JSON.stringify([kind, character, date ?? null]);
}

function activateTab(target) {
  const link = $(`[data-lab-tab="${target}"]`);
  if (!link) return;
  document.querySelectorAll("[data-lab-tab]").forEach((tab) => {
    tab.classList.toggle("active", tab === link);
    if (tab === link) tab.setAttribute("aria-current", "true");
    else tab.removeAttribute("aria-current");
  });
  document.querySelectorAll("[data-tool]").forEach((section) => { section.hidden = section.dataset.tool !== target; });
  document.querySelectorAll("[data-api-panel]").forEach((section) => { section.hidden = target === "iwish-sandbox"; });
}

function openLabTab(target) {
  activateTab(target);
  history.replaceState(null, "", `#${target}`);
}

document.querySelectorAll("[data-lab-tab]").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  openLabTab(link.dataset.labTab);
}));
if (location.hash) activateTab(location.hash.slice(1));

$("[data-sandbox-wish]")?.addEventListener("click", (event) => {
  event.preventDefault();
  openLabTab("iwish-wish");
  $("#wishInput").focus();
});

document.addEventListener("iwish:sandbox-chat", (event) => {
  const { name, date, stage, latest } = event.detail;
  const context = `沙盘时点为 ${date}。当时你在家园，处于${stage}阶段。所给资料有限，只用这些资料回应，缺失的经历可直接表示记不清。`;
  const profile = [context, latest ? iwishProfiles[name] : null].filter(Boolean).join(" ");
  sandboxProfiles.set(name, { date, profile });
  const menu = $("#iwishResident");
  if (![...menu.options].some((option) => option.value === name)) menu.add(new Option(name, name), menu.options.length - 1);
  menu.value = name;
  menu.dispatchEvent(new Event("change"));
  openLabTab("iwish-chat");
  $("#iwishMessage").focus();
});

$("#keyForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#apiKey");
  sessionKey = input.value.trim();
  input.value = "";
  $("#keyStatus").textContent = sessionKey ? "密钥已临时启用，仅保留在此页面内存。" : "尚未输入密钥";
});

$("#clearKey")?.addEventListener("click", () => {
  sessionKey = "";
  chatHistory.clear();
  document.querySelectorAll("[data-transcript]").forEach((transcript) => {
    transcript.innerHTML = '<p class="transcript-empty">会话已清除。你可以重新开始。</p>';
  });
  document.querySelectorAll("[data-output]").forEach((output) => { output.hidden = true; $("pre", output).textContent = ""; });
  document.querySelectorAll(".single-form textarea, .chat-entry textarea, #iwishCustomResident, #ifCustomCharacter").forEach((input) => { input.value = ""; });
  $("#keyStatus").textContent = "密钥和测试对话已从页面内存清除。";
});

$("#iwishResident")?.addEventListener("change", (event) => {
  $("#iwishCustomResident").hidden = event.target.value !== "自由人物";
  restoreTranscript("iwish-chat");
});
$("#ifTalkCharacter")?.addEventListener("change", (event) => {
  $("#ifCustomCharacter").hidden = event.target.value !== "自由人物";
  restoreTranscript("if-chat");
});
$("#iwishCustomResident")?.addEventListener("input", () => restoreTranscript("iwish-chat"));
$("#ifCustomCharacter")?.addEventListener("input", () => restoreTranscript("if-chat"));

document.querySelectorAll("[data-form]").forEach((form) => form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const name = form.dataset.form;
  setBusy(true);
  try {
    let answer;
    if (name === "iwish-wish") {
      answer = await complete(wishMessages($("#wishInput").value.trim()));
      $("#wishInput").value = "";
    } else if (name === "if-event") {
      answer = await complete(eventMessages($("#ifCharacter").value, $("#ifEventInput").value.trim()), 900);
      $("#ifEventInput").value = "";
    } else {
      const isIWish = name === "iwish-chat";
      const character = currentCharacter(name);
      const input = isIWish ? $("#iwishMessage") : $("#ifMessage");
      const userText = input.value.trim();
      const historyKey = chatKey(name, character);
      const history = chatHistory.get(historyKey) || [];
      addChatLine(name, "user", userText);
      input.value = "";
      answer = await complete(characterMessages(name, character, userText, history.slice(-8)), 700);
      chatHistory.set(historyKey, [...history, { role: "user", content: userText }, { role: "assistant", content: answer }].slice(-10));
      addChatLine(name, "assistant", answer);
    }
    if (name === "iwish-wish" || name === "if-event") showOutput(name, answer);
  } catch (error) {
    if (name.endsWith("-chat")) addChatLine(name, "assistant", `这次没有收到回应。${error.message}`);
    else showOutput(name, error.message, true);
  } finally {
    setBusy(false);
  }
}));

document.querySelectorAll("[data-clear-output]").forEach((button) => button.addEventListener("click", () => {
  const box = $(`[data-output="${button.dataset.clearOutput}"]`);
  box.hidden = true;
  $("pre", box).textContent = "";
}));

window.addEventListener("pagehide", () => {
  sessionKey = "";
  chatHistory.clear();
});
