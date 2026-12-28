// Rendered by the authenticated Worker route. Keep it out of the public asset tree.
export function renderPage(nonce = "") {
  const attr = nonce && /^[a-zA-Z0-9+/_=-]+$/.test(nonce) ? ` nonce="${nonce}"` : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>更新请求统计 · Alinko</title>
<style${attr}>
:root{--blue:#225edf;--ink:#182334;--muted:#59687d;--line:#e0e5eb;--pale:#ecf3ff;--red:#bd3544;--green:#087456}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:#f7f7f5;color:var(--ink);font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
button,select{font:inherit;color:inherit;cursor:pointer}
button{background:none;border:0;padding:0}
:focus-visible{outline:3px solid var(--blue);outline-offset:3px}
button:disabled,select:disabled{opacity:.6;cursor:wait}
svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.wrap{max-width:1192px;margin:auto;padding-inline:36px}
header{background:white;border-bottom:1px solid var(--line)}
header .wrap,.heading,.row,.controls,.stat-title,.readout{display:flex;align-items:center;gap:10px}
header .wrap{height:68px;gap:12px}
.brand{width:32px;height:32px;display:grid;place-items:center;border-radius:9px;background:var(--blue);color:white}
.brand svg{width:22px;height:22px;stroke-width:2.4}
header strong{font-size:19px;letter-spacing:-.5px}
.host{padding-left:14px;border-left:1px solid var(--line)}
.host,.zone,.meta,footer,.muted{color:var(--muted);font-size:13px}
.zone{margin-left:auto;gap:6px}
.heading{justify-content:space-between;flex-wrap:wrap;gap:16px;margin:32px 0 22px}
h1,h2,p{margin:0}
h1{font-size:26px;font-weight:680}
h2{font-size:17px;font-weight:650}
.meta{margin-top:4px}
.controls{flex-wrap:wrap;gap:10px}
.ranges{display:flex;padding:4px;gap:3px;border-radius:10px;background:#e9ecf0;color:#4e5c70}
.ranges button{border-radius:7px;height:32px;padding-inline:15px;white-space:nowrap;font-weight:550}
.ranges button[aria-pressed=true]{color:var(--blue);background:white;box-shadow:0 1px 4px #26375120}
.ranges button:hover{color:var(--blue)}
select,.action{height:40px;border-radius:9px;border:1px solid #d5dbe3;background:white;padding-inline:13px;font-weight:550}
select{width:165px;text-overflow:ellipsis}
.action{gap:6px;justify-content:center}
.action:hover,select:hover{background:#f5f8ff;border-color:#a6bde9}
.action:active{background:#e6efff}
.metrics,.charts{display:grid;gap:18px}
.metrics{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:18px}
.card{background:white;border:1px solid var(--line);border-radius:15px;padding:22px 24px;box-shadow:0 2px 4px #172c4d04;min-width:0}
.stat-title{font-weight:550;color:#455369;gap:8px}
.icon{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;color:var(--blue);background:var(--pale)}
.good .icon{color:var(--green);background:#e4f6ef}
.bad .icon{color:var(--red);background:#ffedef}
.value{margin-top:12px;font-size:clamp(24px,2.5vw,34px);font-weight:660;line-height:1.25;letter-spacing:-.6px;overflow-wrap:anywhere}
.detail{color:var(--muted);font-size:13px;margin-top:7px}
.charts{grid-template-columns:minmax(0,1.85fr) minmax(320px,1fr)}
.card-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.readout{flex-wrap:wrap;gap:5px 14px;font-size:13px;min-height:38px;margin-top:10px}
.readout span:first-child{background:var(--pale);border-radius:5px;padding:2px 7px;color:#174fae;font-weight:600}
.readout span:last-child{color:var(--red)}
.plot{display:grid;grid-template-columns:auto 1fr;gap:10px;height:218px;margin:18px 0 26px}
.labels,.grid-lines{display:flex;flex-direction:column;justify-content:space-between;line-height:0;color:var(--muted);font-size:12px;text-align:right}
.plot-area{position:relative;display:flex;min-width:0}
.grid-lines{position:absolute;inset:0}
.grid-lines i{border-top:1px dashed var(--line)}
.grid-lines i:last-child{border-top-style:solid}
.column{position:relative;flex:1 1 0;min-width:0;display:flex;justify-content:flex-end;align-items:center;flex-direction:column;border-radius:5px 5px 0 0}
.column b{width:68%;max-width:48px;background:#76a8ff;border-radius:5px 5px 0 0}
.column[aria-pressed=true] b{background:var(--blue)}
.column:hover,.column:focus-visible{background:#225edf0d}
.column span{position:absolute;top:calc(100% + 10px);font-size:12px;color:var(--muted);white-space:nowrap}
.column[aria-pressed=true] span{color:var(--blue);font-weight:600}
#ranking{margin:14px -8px -6px}
.product{display:grid;grid-template-columns:minmax(0,1fr) auto 50px;align-items:center;gap:5px 8px;width:100%;padding:7px 8px;border-radius:8px;font-size:13px;text-align:right}
.product:hover{background:#f4f7fb}
.product[aria-pressed=true]{background:var(--pale);color:#154eaf}
.product strong{font-weight:570;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.product span:last-of-type{color:var(--muted);font-size:12px}
.product i{display:block;height:5px;border-radius:5px;grid-column:1/-1;background:#eef1f5}
.product b{display:block;height:100%;background:#407ef0;border-radius:5px}
.empty,#state{display:grid;min-height:240px;place-content:center;color:var(--muted);text-align:center}
#state{justify-items:center;gap:16px}
#state[data-failed=true]{color:var(--red)}
footer{display:flex;align-items:flex-start;gap:7px;margin:20px 0 30px}
footer svg{margin-top:1px}
@media(max-width:960px){
  .wrap{padding-inline:24px}.card{padding:18px}.charts{grid-template-columns:1fr}
  .metrics,.charts{gap:12px}.metrics{margin-bottom:12px}
}
@media(max-width:720px){
  .heading{align-items:flex-start;flex-direction:column;margin:22px 0 16px}
  .controls{width:100%;gap:8px}.ranges{flex:1}.ranges button{flex:1;padding-inline:8px}
  .host{display:none}.wrap{padding-inline:16px}header .wrap{height:56px;gap:8px}
  .metrics{grid-template-columns:1fr 1fr}.metrics .card:first-child{grid-column:1/-1}
  .metrics .card{padding:15px}.metrics .card:first-child .value{font-size:30px}
  h1{font-size:23px}.plot{height:180px;gap:5px;margin-right:5px}
  .column span,.labels{font-size:11px}.card{padding:16px}.detail{font-size:12px}
}
@media(max-width:520px){
  .ranges{flex-basis:100%}select{flex:1;min-width:0}.action{min-width:90px}
  .stat-title{gap:6px;font-size:13px}.icon{width:24px;height:24px;border-radius:6px}
  .value{font-size:clamp(18px,5vw,24px)}.metrics .card{padding:13px}
}
</style>
</head>
<body>
<header><div class="wrap">
  <span class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19v-6m6 6V8m6 11V4m-4 4 4-4 4 4"/></svg></span>
  <strong>Alinko</strong><span class="host">update.alinko.cc</span>
  <span class="zone row"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>北京时间 UTC+8</span>
</div></header>
<main class="wrap">
  <div class="heading">
    <div><h1>更新请求统计</h1><p id="meta" class="meta"></p></div>
    <div class="controls">
      <div class="ranges" role="group" aria-label="日期范围">
        <button data-range="today" aria-pressed="true">今天</button>
        <button data-range="yesterday" aria-pressed="false">昨天</button>
        <button data-range="7d" aria-pressed="false">近 7 天</button>
      </div>
      <select id="product" aria-label="选择产品" disabled><option value="">全部产品</option></select>
      <button id="refresh" class="action row"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/></svg>刷新</button>
    </div>
  </div>
  <div id="state" class="card"><p role="status" id="notice">正在加载请求数据…</p>
    <button class="action" id="retry" hidden>重新加载</button>
  </div>
  <div id="content" hidden>
    <section class="metrics" aria-label="请求概览" aria-live="polite">
      <div class="card">
        <div class="stat-title"><span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h5l3-8 4 16 3-8h5"/></svg></span>请求总量</div>
        <p class="value" id="total"></p><p class="detail" id="scope"></p>
      </div>
      <div class="card good">
        <div class="stat-title"><span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg></span>正常响应</div>
        <p class="value" id="ok"></p><p class="detail" id="success"></p>
      </div>
      <div class="card bad">
        <div class="stat-title"><span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4v-.3"/></svg></span>错误响应</div>
        <p class="value" id="errors"></p><p class="detail">HTTP ≥ 400</p>
      </div>
    </section>
    <div class="charts">
      <section class="card">
        <div class="card-head"><h2>请求趋势</h2><span class="muted" id="unit"></span></div>
        <div id="trend"></div>
      </section>
      <section class="card">
        <div class="card-head"><h2>产品分布</h2><span class="muted">全部产品</span></div>
        <div id="ranking"></div>
      </section>
    </div>
  </div>
  <footer><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/></svg>仅统计各产品 version.json 的 GET 请求，不代表用户数或安装包下载量。</footer>
</main>
<script${attr}>
const el = id => document.getElementById(id);
const make = (tag, name, text) => {
  const node = document.createElement(tag);
  if (name) node.className = name;
  if (text !== undefined) node.textContent = text;
  return node;
};
const number = new Intl.NumberFormat('zh-CN').format;
const percent = (n, total) => !total ? '—' : (n && n / total < .0001 ? '<0.01%' :
  n < total && n / total > .9999 ? '>99.99%' : Number((n * 100 / total).toFixed(2)) + '%');
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
});
const names = new Map([['eaclip','EaClip'],['raishot','RaiShot'],['omnitrigger','OmniTrigger'],['reflex','Reflex']]);
const nameOf = id => names.get(id) || id;
const filter = el('product');
const ranges = document.querySelectorAll('[data-range]');
let range = 'today', buckets, controller;
const sum = rows => rows.reduce((acc, row) => ({
  requests: acc.requests + row.requests, errors: acc.errors + row.errors
}), {requests:0, errors:0});

function drawTrend(points) {
  const trend = el('trend');
  const daily = range === '7d';
  el('unit').textContent = daily ? '按天' : '按小时';
  const max = Math.max(0, ...points.map(p => p.requests));
  if (!max) {
    trend.replaceChildren(make('p', 'empty', '所选范围暂无请求'));
    return;
  }
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const step = Math.max(1, Math.ceil(max / 4 / unit) * unit);
  const labels = make('div','labels'), lines = make('div','grid-lines');
  labels.setAttribute('aria-hidden','true');
  for (let i = 4; i >= 0; i--) {
    labels.append(make('span', '', number(i * step)));
    lines.append(make('i'));
  }
  const plot = make('div','plot'), area = make('div','plot-area');
  const summary = make('div','readout');
  area.setAttribute('role','group');
  area.setAttribute('aria-label','请求量，可用左右方向键切换时段');
  area.append(lines);
  plot.append(labels, area);
  trend.replaceChildren(summary, plot);
  const columns = points.map(({label,requests,errors}, index) => {
    const button = make('button','column');
    button.setAttribute('aria-label', label + '，请求 ' + number(requests) + '，错误 ' + number(errors));
    const bar = make('b');
    bar.style.height = (requests * 100 / (4 * step)) + '%';
    if (requests) bar.style.minHeight = '2px';
    button.append(bar);
    const short = daily ? label.slice(5).replace('-', '/') : label.slice(0, 2);
    if (index % Math.ceil(points.length / 8) === 0) button.append(make('span','',short));
    button.onclick = button.onfocus = button.onpointerenter = () => select(index);
    button.onkeydown = event => {
      if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      columns[index + (event.key === 'ArrowRight' ? 1 : -1)]?.focus();
    };
    area.append(button);
    return button;
  });
  function select(index) {
    const {label,requests,errors} = points[index];
    columns.forEach((column,i) => {
      column.tabIndex = index === i ? 0 : -1;
      column.setAttribute('aria-pressed', String(index === i));
    });
    summary.replaceChildren(make('span','',label), make('span','','请求 ' + number(requests)),
      make('span','','错误 ' + number(errors)));
  }
  select(points.findIndex(point => point.requests === max));
}

function render() {
  const selected = filter.value;
  const points = buckets.map(({label,products}) => ({
    label, ...sum(selected ? [products[selected]].filter(Boolean) : Object.values(products))
  }));
  const {requests, errors} = sum(points);
  el('total').textContent = number(requests);
  el('scope').textContent = nameOf(selected) || '全部产品';
  el('ok').textContent = number(requests - errors);
  el('success').textContent = '正常响应率 ' + percent(requests - errors, requests);
  el('errors').textContent = number(errors);
  drawTrend(points);
  for (const button of el('ranking').children) {
    button.setAttribute('aria-pressed',String(button.value === selected));
  }
}

function populateProducts() {
  const previous = filter.value;
  const totals = new Map();
  for (const {products} of buckets) {
    for (const [id, counts] of Object.entries(products)) {
      totals.set(id, (totals.get(id) || 0) + counts.requests);
    }
  }
  filter.replaceChildren(new Option('全部产品',''));
  for (const id of totals.keys()) filter.add(new Option(nameOf(id), id));
  if (totals.has(previous)) filter.value = previous;
  const total = [...totals.values()].reduce((a,b) => a+b, 0);
  const rank = el('ranking');
  rank.replaceChildren();
  for (const [id,count] of [...totals].sort((a,b) => b[1] - a[1])) {
    const row = make('button','product'), track = make('i'), bar = make('b');
    row.value = id;
    row.title = nameOf(id) + ' · 点击筛选，再次点击取消';
    row.onclick = () => { filter.value = filter.value === id ? '' : id; render(); };
    bar.style.width = (total ? count * 100 / total : 0) + '%';
    track.append(bar);
    row.append(make('strong','',nameOf(id)), make('span','',number(count)), make('span','',percent(count,total)), track);
    rank.append(row);
  }
  if (!totals.size) rank.append(make('p', 'empty', '暂无产品数据'));
}

async function load() {
  controller?.abort();
  const request = controller = new AbortController();
  for (const button of ranges) button.setAttribute('aria-pressed',String(button.dataset.range === range));
  el('state').hidden = false;
  el('state').dataset.failed = 'false';
  el('content').hidden = el('retry').hidden = true;
  filter.disabled = el('refresh').disabled = true;
  el('meta').textContent = '';
  el('notice').textContent = '正在加载请求数据…';
  let error = '请求数据加载失败，请稍后重试。';
  try {
    const response = await fetch('/stats/api?range=' + range, {signal:request.signal, cache:'no-store'});
    const data = await response.json();
    if (controller !== request) return;
    if (!response.ok || !Array.isArray(data.buckets)) {
      if (typeof data.error === 'string' && data.error) error = data.error;
      throw new Error();
    }
    buckets = data.buckets;
    el('meta').textContent = '更新于 ' + clock.format(new Date(data.generatedAt)) + (data.estimated ? ' · 抽样估算' : '');
    populateProducts();
    render();
    el('content').hidden = false;
    el('state').hidden = true;
    filter.disabled = false;
  } catch {
    if (controller !== request) return;
    el('state').dataset.failed = 'true';
    el('notice').textContent = error;
    el('retry').hidden = false;
  } finally {
    if (controller === request) el('refresh').disabled = false;
  }
}

for (const button of ranges) {
  button.onclick = () => {
    if (range === button.dataset.range) return;
    range = button.dataset.range;
    load();
  };
}
filter.onchange = render;
el('refresh').onclick = el('retry').onclick = load;
load();
</script>
</body>
</html>`;
}
