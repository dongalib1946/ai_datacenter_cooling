const DATA = window.REPORT_DATA;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const fmt = new Intl.NumberFormat("ko-KR");
const isInspect = new URLSearchParams(location.search).has("inspect");

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

let paperMode = "topFwci";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[ch]));
}

function num(value, decimals = 0, suffix = "") {
  const n = Number(value);
  return decimals ? `${n.toFixed(decimals)}${suffix}` : `${fmt.format(Math.round(n))}${suffix}`;
}

function countUp(el, to, decimals = 0, suffix = "") {
  el.textContent = num(to, decimals, suffix);
}

function tooltip() {
  return $("#tooltip");
}

function showTip(event, title, body) {
  const el = tooltip();
  el.innerHTML = `<b>${esc(title)}</b>${esc(body)}`;
  const x = Math.min(window.innerWidth - 380, event.clientX + 14);
  const y = Math.min(window.innerHeight - 150, event.clientY + 14);
  el.style.left = `${Math.max(10, x)}px`;
  el.style.top = `${Math.max(10, y)}px`;
  el.classList.add("show");
}

function hideTip() {
  tooltip().classList.remove("show");
}

function attachTip(el, title, body) {
  el.addEventListener("mouseenter", e => showTip(e, title, body));
  el.addEventListener("mousemove", e => showTip(e, title, body));
  el.addEventListener("mouseleave", hideTip);
}

function openModal(title, html) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "false");
  const body = $("#modalBody");
  body.scrollTop = 0;
  requestAnimationFrame(() => { body.scrollTop = 0; });
}

function closeModal() {
  $("#modalBackdrop").classList.remove("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "true");
}

function renderHero() {
  $("#heroChips").innerHTML = DATA.heroChips.map(x => `<span class="chip">${esc(x)}</span>`).join("");
  $(".kpis").innerHTML = DATA.summary.map((item, i) => `
    <article class="kpi reveal">
      <span>${esc(item.label)}</span>
      <b data-kpi="${i}">0</b>
      <small>${esc(item.note)}</small>
    </article>
  `).join("");
  DATA.summary.forEach((item, i) => {
    countUp($(`[data-kpi="${i}"]`), item.value, item.decimals || 0, item.suffix || "");
  });
}

function renderIntro() {
  $("#backgroundVisuals").innerHTML = DATA.backgroundVisuals.map(card => `
    <article class="background-visual-card reveal">
      <figure>
        <img src="${esc(card.image)}" alt="${esc(card.title)}">
        <figcaption>${esc(card.title)}</figcaption>
      </figure>
      <div class="background-visual-copy">
        <div class="card-kicker"><span>${esc(card.chip)}</span></div>
        <h3>${esc(card.title)}</h3>
        <ul>${card.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
        <p>${esc(card.body)}</p>
      </div>
    </article>
  `).join("");

  $("#backgroundCards").innerHTML = DATA.backgroundCards.map(card => `
    <article class="intro-card reveal">
      <b>${esc(card.title)}</b>
      <p>${esc(card.body)}</p>
    </article>
  `).join("");

}

function renderMethodCards() {
  $("#dataMethodCards").innerHTML = DATA.dataMethodCards.map(card => `
    <article class="method-card reveal">
      <span>${esc(card.label)}</span>
      <b>${esc(card.value)}</b>
      <p>${esc(card.note)}</p>
    </article>
  `).join("");
}

function renderTrendChart() {
  const svg = $("#trendChart");
  const W = 980, H = 430;
  const m = { l: 64, r: 70, t: 34, b: 58 };
  const data = DATA.yearly;
  const maxOut = Math.max(...data.map(d => d.output)) * 1.08;
  const maxFwci = 2.0;
  const x = i => m.l + (i / (data.length - 1)) * (W - m.l - m.r);
  const yOut = v => H - m.b - (v / maxOut) * (H - m.t - m.b);
  const yFwci = v => H - m.b - (v / maxFwci) * (H - m.t - m.b);
  const barW = 58;
  let html = `<defs>
    <linearGradient id="barGrad" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="#18b9d6"/>
      <stop offset="1" stop-color="#176fc2"/>
    </linearGradient>
    <linearGradient id="fwciGrad" x1="0" x2="1">
      <stop stop-color="#18a66a"/>
      <stop offset="1" stop-color="#f47b20"/>
    </linearGradient>
  </defs>`;

  for (let i = 0; i <= 4; i++) {
    const v = Math.round(maxOut * i / 4);
    const y = yOut(v);
    html += `<line x1="${m.l}" y1="${y}" x2="${W - m.r}" y2="${y}" stroke="#e8eef5"/>
      <text x="${m.l - 10}" y="${y + 4}" text-anchor="end" class="axis-label">${fmt.format(v)}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const v = maxFwci * i / 4;
    const y = yFwci(v);
    html += `<text x="${W - m.r + 10}" y="${y + 4}" class="axis-label">${v.toFixed(1)}</text>`;
  }

  data.forEach((d, i) => {
    const cx = x(i);
    const top = yOut(d.output);
    const bh = H - m.b - top;
    const opacity = d.partial ? .45 : 1;
    html += `<rect class="trend-bar" x="${cx - barW / 2}" y="${top}" width="${barW}" height="${bh}" rx="8" fill="url(#barGrad)" opacity="${opacity}" data-year="${d.year}" data-output="${d.output}" data-fwci="${d.fwci}"></rect>
      <text x="${cx}" y="${H - 22}" text-anchor="middle" class="axis-label">${d.year}</text>
      <text x="${cx}" y="${top - 9}" text-anchor="middle" class="chart-label">${fmt.format(d.output)}</text>`;
  });

  const fwciPoints = data.map((d, i) => `${x(i)},${yFwci(d.fwci)}`).join(" ");
  html += `<polyline points="${fwciPoints}" fill="none" stroke="url(#fwciGrad)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>`;
  data.forEach((d, i) => {
    html += `<circle class="fwci-dot" cx="${x(i)}" cy="${yFwci(d.fwci)}" r="6" fill="#18a66a" stroke="#fff" stroke-width="2" data-year="${d.year}" data-fwci="${d.fwci}" data-output="${d.output}"></circle>`;
  });

  html += `<text x="${m.l}" y="20" fill="#176fc2" font-weight="950">Scholarly Output</text>
    <text x="${m.l + 160}" y="20" fill="#18a66a" font-weight="950">FWCI</text>
    <text x="${W - m.r}" y="20" text-anchor="end" fill="#607083" font-size="12" font-weight="800">2026 = partial year</text>`;
  svg.innerHTML = html;
  $$(".trend-bar", svg).forEach(el => attachTip(el, `${el.dataset.year}년`, `연구량 ${fmt.format(el.dataset.output)}건 · FWCI ${Number(el.dataset.fwci).toFixed(2)}`));
  $$(".fwci-dot", svg).forEach(el => attachTip(el, `${el.dataset.year}년 FWCI`, `FWCI ${Number(el.dataset.fwci).toFixed(2)} · 연구량 ${fmt.format(el.dataset.output)}건`));
}

function renderSubjectDonut() {
  const max = Math.max(...DATA.subjects.map(x => x.share));
  $("#subjectDonut").innerHTML = `
    <div class="subject-donut"><b>${DATA.subjects[0].share.toFixed(1)}%</b></div>
    <div class="subject-list">
      ${DATA.subjects.map((s, i) => `
        <div class="subject-item">
          <label>${esc(s.label)}</label>
          <div class="mini-track"><div class="mini-fill" style="background:${["#176fc2","#18b9d6","#18a66a","#f47b20","#7457d8","#95b9e5","#0f9f89","#9fb4c8"][i % 8]}" data-w="${(s.share / max * 100).toFixed(1)}"></div></div>
          <strong>${s.share.toFixed(1)}%</strong>
        </div>
      `).join("")}
    </div>`;
  requestAnimationFrame(() => $$(".mini-fill").forEach(x => { x.style.width = `${x.dataset.w}%`; }));
}

function renderBars(selector, items) {
  const max = Math.max(...items.map(x => x.docs), 1);
  $(selector).innerHTML = items.map(item => `
    <div class="bar" data-note="${esc(item.note || "")}">
      <label>${esc(item.label)}</label>
      <div class="track"><div class="fill" data-w="${Math.max(4, item.docs / max * 100).toFixed(1)}"></div></div>
      <strong>${fmt.format(item.docs)}</strong>
    </div>
  `).join("");
  requestAnimationFrame(() => $$(".fill", $(selector)).forEach(x => { x.style.width = `${x.dataset.w}%`; }));
  $$(".bar", $(selector)).forEach(el => {
    if (el.dataset.note) attachTip(el, $("label", el).textContent, el.dataset.note);
  });
}

function renderWordCloud() {
  const words = DATA.keywords.slice();
  const max = Math.max(...words.map(w => w.count), 1);
  const positions = [
    [50,48],[30,33],[70,35],[32,67],[70,66],[50,22],[50,78],[20,49],[80,50],
    [18,25],[82,25],[18,75],[82,76],[38,15],[63,15],[38,88],[63,88],[28,20],
    [73,20],[28,83],[73,83],[16,58],[86,58],[16,40],[86,40],[50,9],[50,93],
    [38,55],[63,55],[42,42]
  ];
  const colors = ["#092f63", "#176fc2", "#18b9d6", "#0f9f89", "#18a66a", "#f47b20"];
  $("#wordCloud").innerHTML = words.map((w, i) => {
    const power = w.count / max;
    let size = 13 + Math.pow(power, .62) * 20;
    if (w.text.length > 24) size *= .68;
    else if (w.text.length > 16) size *= .82;
    const z = 10 + Math.round(power * 90);
    const p = positions[i % positions.length];
    return `<button class="word" style="left:${p[0]}%;top:${p[1]}%;font-size:${size.toFixed(1)}px;color:${colors[i % colors.length]};z-index:${z}" data-count="${w.count}" data-word="${esc(w.text)}">${esc(w.text)}</button>`;
  }).join("");
  $$(".word").forEach(el => attachTip(el, el.dataset.word, `키워드 빈도 지수 ${fmt.format(el.dataset.count)}. 빈도가 높을수록 글자 크기와 레이어가 앞쪽에 배치된다.`));
}

function renderNetwork() {
  const svg = $("#keywordNetwork");
  const edges = DATA.networkEdges;
  const weights = {};
  edges.forEach(e => {
    weights[e.source] = (weights[e.source] || 0) + e.weight;
    weights[e.target] = (weights[e.target] || 0) + e.weight;
  });
  const nodes = Object.keys(weights).sort((a, b) => weights[b] - weights[a]);
  const W = 980, H = 700, cx = W / 2, cy = H / 2;
  const pinned = {
    "Cooling System": [cx - 110, cy],
    "Data Center": [cx + 120, cy],
    "Energy Efficiency": [cx + 8, cy - 92],
    "Liquid Cooling": [cx, cy + 96]
  };
  const pos = {};
  nodes.forEach((n, i) => {
    if (pinned[n]) {
      pos[n] = { x: pinned[n][0], y: pinned[n][1] };
      return;
    }
    const ringIndex = Math.max(0, i - Object.keys(pinned).length);
    const a = ringIndex / Math.max(1, nodes.length - Object.keys(pinned).length) * Math.PI * 2 - Math.PI / 2;
    const r = i < 12 ? 245 : 330;
    pos[n] = { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * .82 };
  });
  const max = Math.max(...Object.values(weights));
  let html = "";
  edges.forEach(e => {
    const a = pos[e.source], b = pos[e.target];
    if (!a || !b) return;
    html += `<line class="edge" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke-width="${1 + e.weight / 13}"></line>`;
  });
  nodes.forEach((n, i) => {
    const p = pos[n];
    const r = 12 + Math.sqrt(weights[n] / max) * 30;
    const color = n.includes("Cooling") ? "#176fc2" : n.includes("Energy") || n.includes("PUE") ? "#18a66a" : n.includes("Heat") || n.includes("Thermal") ? "#f47b20" : "#18b9d6";
    html += `<g class="node" data-name="${esc(n)}" data-weight="${weights[n]}">
      <circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${color}" opacity=".9"></circle>
      <text x="${p.x}" y="${p.y + r + 17}" text-anchor="middle" font-size="${Math.min(18, 10 + r / 3.6)}">${esc(n)}</text>
    </g>`;
  });
  svg.innerHTML = html;
  $$(".node", svg).forEach(n => attachTip(n, n.dataset.name, `연결 가중치 ${fmt.format(n.dataset.weight)}. 함께 등장하는 키워드가 많을수록 중심에 가깝게 표시된다.`));
}

function renderTopicMap() {
  const svg = $("#topicMap");
  const W = 980, H = 540;
  const m = { l: 72, r: 34, t: 34, b: 62 };
  const topics = DATA.topics;
  const minP = 80, maxP = 100, maxF = 2.5, maxOut = Math.max(...topics.map(t => t.output));
  const x = v => m.l + ((v - minP) / (maxP - minP)) * (W - m.l - m.r);
  const y = v => H - m.b - (v / maxF) * (H - m.t - m.b);
  let html = "";
  for (let i = 0; i <= 4; i++) {
    const yy = y(maxF * i / 4);
    html += `<line x1="${m.l}" y1="${yy}" x2="${W - m.r}" y2="${yy}" stroke="#e8eef5"></line>
      <text x="${m.l - 10}" y="${yy + 4}" text-anchor="end" class="axis-label">${(maxF * i / 4).toFixed(1)}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const p = minP + (maxP - minP) * i / 4;
    const xx = x(p);
    html += `<line x1="${xx}" y1="${m.t}" x2="${xx}" y2="${H - m.b}" stroke="#eef3f8"></line>
      <text x="${xx}" y="${H - 24}" text-anchor="middle" class="axis-label">${p.toFixed(0)}</text>`;
  }
  html += `<text x="${m.l}" y="20" fill="#607083" font-weight="900">FWCI</text>
    <text x="${W - m.r}" y="${H - 8}" text-anchor="end" fill="#607083" font-weight="900">Prominence percentile</text>`;
  topics.forEach((t, i) => {
    const r = 13 + Math.sqrt(t.output / maxOut) * 48;
    const color = t.selected ? "#f47b20" : ["#176fc2", "#18b9d6", "#18a66a", "#7457d8"][i % 4];
    const xx = x(t.prominence), yy = y(t.fwci);
    html += `<g class="topic-bubble" data-i="${i}">
      <circle cx="${xx}" cy="${yy}" r="${r}" fill="${color}" opacity=".82" stroke="#fff" stroke-width="3"></circle>
      <text x="${xx}" y="${yy + r + 18}" text-anchor="middle" font-size="12" font-weight="950" fill="#263b55">${esc(t.id)}</text>
    </g>`;
  });
  svg.innerHTML = html;
  $$(".topic-bubble", svg).forEach(g => {
    const t = topics[Number(g.dataset.i)];
    attachTip(g, t.title, `Output ${fmt.format(t.output)} · FWCI ${t.fwci.toFixed(2)} · Prominence ${t.prominence.toFixed(3)}`);
    g.addEventListener("click", () => openTopic(t));
  });
}

function renderTopicTable() {
  $("#topicTable").innerHTML = `<thead><tr><th>Topic</th><th>ID</th><th>Output</th><th>Share</th><th>FWCI</th><th>Prominence</th></tr></thead><tbody>
    ${DATA.topics.map(t => `<tr><td><b>${esc(t.title)}</b></td><td>${esc(t.id)}</td><td>${fmt.format(t.output)}</td><td>${t.share.toFixed(2)}%</td><td>${t.fwci.toFixed(2)}</td><td>${t.prominence.toFixed(3)}</td></tr>`).join("")}
  </tbody>`;
}

function renderSelectedTopic() {
  const t = DATA.topics.find(x => x.selected);
  $("#selectedTopic").innerHTML = `
    <h3>${esc(t.title)}</h3>
    <p>전체 문헌군 중 규모가 가장 크고 Prominence가 97.836으로 높아, AI 데이터센터 냉각 연구의 대표 주제로 선정된다. 이 토픽은 액체냉각·전력관리·폐열회수·운영 최적화를 묶는 상위 프레임이다.</p>
    <div class="topic-metrics">
      <div class="topic-metric"><span>Scholarly Output</span><b>${fmt.format(t.output)}</b></div>
      <div class="topic-metric"><span>Publication Share</span><b>${t.share.toFixed(1)}%</b></div>
      <div class="topic-metric"><span>FWCI</span><b>${t.fwci.toFixed(2)}</b></div>
      <div class="topic-metric"><span>Prominence</span><b>${t.prominence.toFixed(1)}</b></div>
    </div>`;
}

function openTopic(t) {
  openModal("토픽 상세 해석", `<p><b>${esc(t.title)}</b></p>
    <div class="modal-grid">
      <div class="modal-index"><span>Topic ID</span>${esc(t.id)}</div>
      <div class="modal-index"><span>Scholarly Output</span>${fmt.format(t.output)}</div>
      <div class="modal-index"><span>Publication Share</span>${t.share.toFixed(2)}%</div>
      <div class="modal-index"><span>FWCI / Prominence</span>${t.fwci.toFixed(2)} / ${t.prominence.toFixed(3)}</div>
    </div>
    <div class="modal-callout"><p>${t.selected ? "대표 토픽으로 선정된 주제이다. 연구량, 산업 적용성, 영향력 지표가 동시에 높아 보고서의 중심 축으로 해석된다." : "세부 토픽으로서 대표 토픽의 하위 기술축을 구성한다. Output이 작더라도 FWCI와 Prominence가 높으면 차세대 유망 분야로 해석할 수 있다."}</p></div>`);
}

function renderCollaboration() {
  const colors = ["#176fc2", "#18b9d6", "#18a66a", "#f47b20"];
  $("#collabCards").innerHTML = DATA.collaborations.map((c, i) => donutCard(c.type, c.share, c.fwci, colors[i])).join("");
  $$(".donut-card").forEach((el, i) => attachTip(el, DATA.collaborations[i].type, `논문 비중 ${DATA.collaborations[i].share}% · FWCI ${DATA.collaborations[i].fwci.toFixed(2)}`));
  const corp = DATA.corporate[0];
  $("#industryCollab").innerHTML = `
    <div class="big-meter"><div data-w="${corp.share}"></div></div>
    <div class="topic-metrics">
      <div class="topic-metric"><span>산학협력 논문 비중</span><b>${corp.share.toFixed(1)}%</b></div>
      <div class="topic-metric"><span>산학협력 FWCI</span><b>${corp.fwci.toFixed(2)}</b></div>
    </div>
    <div class="industry-note">현재 산학협력 비중은 낮지만 냉각 기술은 장비·운영환경·유체관리 데이터가 필요하므로, 액체냉각과 침지냉각 실증 단계에서 기업 참여형 연구가 확대될 가능성이 높다.</div>`;
  requestAnimationFrame(() => $(".big-meter div").style.width = `${corp.share}%`);

  $("#collaborationTable").innerHTML = collaborationTable();
}

function donutCard(title, pct, fwci, color) {
  const r = 38, c = 2 * Math.PI * r, dash = c * pct / 100;
  return `<article class="donut-card">
    <svg viewBox="0 0 110 110">
      <circle cx="55" cy="55" r="${r}" fill="none" stroke="#e8eef5" stroke-width="14"></circle>
      <circle cx="55" cy="55" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${dash} ${c - dash}" transform="rotate(-90 55 55)"></circle>
      <text x="55" y="57" text-anchor="middle" fill="#092f63" font-size="17" font-weight="950">${pct.toFixed(1)}%</text>
      <text x="55" y="73" text-anchor="middle" fill="#607083" font-size="10">share</text>
    </svg>
    <div><b>${esc(title)}</b><span>FWCI ${fwci.toFixed(2)}</span></div>
  </article>`;
}

function tableFrom(rows, keys, labels) {
  return `<thead><tr>${labels.map(l => `<th>${esc(l)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(r => `<tr>${keys.map(k => `<td>${typeof r[k] === "number" ? (k === "share" ? `${r[k].toFixed(1)}%` : k === "fwci" || k === "cpp" ? r[k].toFixed(2) : fmt.format(r[k])) : `<b>${esc(r[k])}</b>`}</td>`).join("")}</tr>`).join("")}
  </tbody>`;
}

function metricCell(row, key) {
  const value = row[key];
  if (typeof value !== "number") return `<td><b>${esc(value)}</b></td>`;
  if (key === "share") return `<td>${value.toFixed(1)}%</td>`;
  if (key === "fwci" || key === "cpp") return `<td>${value.toFixed(2)}</td>`;
  return `<td>${fmt.format(value)}</td>`;
}

function collaborationTable() {
  const leftKeys = ["type", "share", "output", "citations", "cpp", "fwci"];
  const rightKeys = ["type", "share", "output", "citations", "cpp", "fwci"];
  const labels = ["협업 유형", "비중", "논문", "인용", "논문당 인용", "FWCI", "산학협력 유형", "비중", "논문", "인용", "논문당 인용", "FWCI"];
  const rows = DATA.collaborations.map((left, i) => {
    const right = i % 2 === 0 ? DATA.corporate[i / 2] : null;
    return `<tr>
      ${leftKeys.map(k => metricCell(left, k)).join("")}
      ${right ? rightKeys.map(k => metricCell(right, k).replace("<td", "<td rowspan=\"2\"")).join("") : ""}
    </tr>`;
  }).join("");

  return `<colgroup>
    <col class="collab-type"><col class="metric-share"><col class="metric-output"><col class="metric-citations"><col class="metric-cpp"><col class="metric-fwci">
    <col class="corp-type"><col class="metric-share"><col class="metric-output"><col class="metric-citations"><col class="metric-cpp"><col class="metric-fwci">
  </colgroup>
  <thead><tr>${labels.map(l => `<th>${esc(l)}</th>`).join("")}</tr></thead>
  <tbody>${rows}</tbody>`;
}

function renderCoolingCards() {
  $("#industryTrendCards").innerHTML = DATA.industryTrends.map(card => `
    <article class="industry-trend-card reveal">
      <div class="card-kicker"><span>by Gemini</span></div>
      <h3>${esc(card.title)}</h3>
      <p>${esc(card.body)}</p>
      <div class="trend-points">${card.points.map(p => `<span>${esc(p)}</span>`).join("")}</div>
    </article>
  `).join("");

  $("#coolingCards").innerHTML = DATA.coolingTech.map((t, i) => `
    <article class="cooling-card reveal">
      <div class="cooling-shot"><img src="${esc(t.image)}" alt="${esc(t.name)} 냉각 구조"><span class="cooling-grade">${esc(t.grade)}</span>${t.sourceChip ? `<span class="cooling-source">${esc(t.sourceChip)}</span>` : ""}</div>
      <div class="cooling-body">
        <h3>${esc(t.name)}</h3>
        <p>${esc(t.thesis)}</p>
        <ul>${t.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
        <div class="company-strip">${t.companies.slice(0, 7).map(c => `<span>${esc(c)}</span>`).join("")}</div>
        <button class="cooling-open" type="button" data-i="${i}">구조·비즈니스 모델 보기</button>
      </div>
    </article>
  `).join("");
  $$(".cooling-open").forEach(btn => btn.addEventListener("click", () => openCooling(DATA.coolingTech[Number(btn.dataset.i)])));
}

function openCooling(t) {
  openModal(`${t.name} 상세`, `<img class="modal-image" src="${esc(t.image)}" alt="${esc(t.name)} 구조">
    <p>${esc(t.thesis)}</p>
    <div class="modal-callout"><b>적용 데이터센터 사례</b><p>${(t.applications || []).map(x => esc(x)).join(" · ")}</p></div>
    <div class="table-wrap"><table>
      <thead><tr><th>적용 단계</th><th>대표 기업</th><th>비즈니스 모델</th></tr></thead>
      <tbody>${t.business.map(row => `<tr><td><b>${esc(row[0])}</b></td><td>${esc(row[1])}</td><td>${esc(row[2])}</td></tr>`).join("")}</tbody>
    </table></div>`);
}

function renderPapers() {
  const tabs = [
    ["topFwci", "FWCI 상위"],
    ["recent", "고인용 리뷰"],
    ["industry", "산업 연계"]
  ];
  $("#paperTabs").innerHTML = tabs.map(([key, label]) => `<button class="tab ${key === paperMode ? "active" : ""}" data-mode="${key}">${label}</button>`).join("");
  $("#paperTabs").addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (!btn) return;
    paperMode = btn.dataset.mode;
    $$("#paperTabs .tab").forEach(x => x.classList.toggle("active", x === btn));
    renderPaperList();
  });
  $("#paperSearch").addEventListener("input", renderPaperList);
  renderPaperList();
}

function paperImpact(p) {
  if (p.impact) return p.impact;
  const value = Number(p.fwci);
  return Number.isFinite(value) ? `FWCI ${value.toFixed(2)}` : "대표 문헌";
}

function renderPaperList() {
  const q = $("#paperSearch").value.trim().toLowerCase();
  const papers = (DATA.papers[paperMode] || []).filter(p => `${p.title} ${p.authors} ${p.theme} ${p.source} ${p.summary} ${p.lens || ""}`.toLowerCase().includes(q));
  $("#paperList").innerHTML = papers.map((p, i) => `
    <article class="paper-card reveal" data-i="${i}">
      <div class="paper-top">
        <h3 class="paper-title">${esc(p.title)}</h3>
        <span class="impact-chip">${esc(paperImpact(p))}</span>
      </div>
      <div class="paper-meta">${p.year} · ${esc(p.source)}</div>
      <div class="paper-authors">${esc(p.authors)}</div>
      <p class="paper-summary">${esc(p.summary)}</p>
      ${p.lens ? `<p class="paper-lens">${esc(p.lens)}</p>` : ""}
      <div class="badges"><span class="badge orange">${esc(p.theme)}</span><span class="badge green">원문 기반 해석</span></div>
    </article>
  `).join("") || `<article class="panel">검색 결과가 없습니다.</article>`;
  $$(".paper-card").forEach(card => {
    card.addEventListener("click", () => openPaper(papers[Number(card.dataset.i)]));
  });
  revealRefresh();
}

function openPaper(p) {
  const findings = Array.isArray(p.findings) && p.findings.length
    ? `<div class="modal-callout"><b>핵심 근거</b><ul class="finding-list">${p.findings.map(item => `<li>${esc(item)}</li>`).join("")}</ul></div>`
    : "";
  const method = p.method
    ? `<div class="modal-callout"><b>방법·범위</b><p>${esc(p.method)}</p></div>`
    : "";
  const implication = p.implication
    ? `<div class="modal-callout"><b>보고서 적용</b><p>${esc(p.implication)}</p></div>`
    : "";
  openModal("대표 논문 초록 및 해석", `<p><b>${esc(p.title)}</b></p>
    <div class="modal-grid">
      <div class="modal-index"><span>저자</span>${esc(p.authors)}</div>
      <div class="modal-index"><span>연도·출처</span>${p.year} · ${esc(p.source)}</div>
      <div class="modal-index"><span>영향력 지표</span>${esc(paperImpact(p))}</div>
      <div class="modal-index"><span>분류</span>${esc(p.theme)}</div>
    </div>
    <div class="modal-callout"><b>초록 요지</b><p>${esc(p.abstract)}</p></div>
    ${method}
    ${findings}
    <div class="modal-callout"><b>보고서 내 해석</b><p>${esc(p.interpretation)}</p></div>
    ${implication}`);
}

function renderOutlook() {
  $("#outlookCards").innerHTML = DATA.outlook.map(card => `
    <article class="outlook-card reveal">
      <b>${esc(card.title)}</b>
      <p>${esc(card.body)}</p>
      <ul>${card.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
    </article>
  `).join("");
}

function renderReferences() {
  $("#referenceSections").innerHTML = DATA.references.map(group => `
    <section class="reference-group">
      <h3>${esc(group.group)}</h3>
      <ol class="reference-list">
        ${group.items.map(item => `<li>${item.url ? `<a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.text)}</a>` : esc(item.text)}</li>`).join("")}
      </ol>
    </section>
  `).join("");
}

function renderAnalysis() {
  const blocks = [
    ["#trendAnalysis", DATA.analyses.trend],
    ["#keywordAnalysis", DATA.analyses.keyword],
    ["#topicAnalysis", DATA.analyses.topic],
    ["#collabAnalysis", DATA.analyses.collaboration],
    ["#techAnalysis", DATA.analyses.tech],
    ["#paperAnalysis", DATA.analyses.papers],
    ["#closingAnalysis", DATA.analyses.closing]
  ];
  blocks.forEach(([sel, items]) => {
    $(sel).innerHTML = `<div class="analysis-list">${items.map(x => `<p>${esc(x)}</p>`).join("")}</div>`;
  });
}

function setupModal() {
  $("#modalClose").addEventListener("click", closeModal);
  $("#modalBackdrop").addEventListener("click", e => {
    if (e.target.id === "modalBackdrop") closeModal();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
  });
}

function setupNav() {
  const links = $$(".site-header nav a");
  const sections = links.map(a => $(a.getAttribute("href"))).filter(Boolean);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
    });
  }, { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 });
  sections.forEach(sec => observer.observe(sec));
}

function revealRefresh() {
  if (!window.__revealObserver) return;
  $$(".reveal").forEach(el => window.__revealObserver.observe(el));
}

function setupReveal() {
  window.__revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        window.__revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .08 });
  revealRefresh();
}

function init() {
  renderHero();
  renderIntro();
  renderMethodCards();
  renderTrendChart();
  renderSubjectDonut();
  renderBars("#countryBars", DATA.countries);
  renderBars("#institutionBars", DATA.institutions);
  renderWordCloud();
  renderNetwork();
  renderTopicMap();
  renderSelectedTopic();
  renderTopicTable();
  renderCollaboration();
  renderCoolingCards();
  renderPapers();
  renderOutlook();
  renderReferences();
  renderAnalysis();
  setupModal();
  setupNav();
  setupReveal();
  if (!isInspect) {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    setTimeout(() => window.scrollTo({ top: 0, left: 0, behavior: "auto" }), 0);
  } else if (location.hash) {
    const target = $(location.hash);
    if (target) {
      setTimeout(() => target.scrollIntoView({ block: "start", behavior: "auto" }), 900);
      setTimeout(() => target.scrollIntoView({ block: "start", behavior: "auto" }), 1800);
    }
  }
  setTimeout(() => $("#loader").classList.add("done"), 350);
}

document.addEventListener("DOMContentLoaded", init);
