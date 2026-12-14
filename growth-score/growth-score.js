const money = (value, currency) => {
  if (value === null || value === undefined) return 'n/a';
  const abs = Math.abs(value);
  const unit = abs >= 1e12 ? 'tn' : abs >= 1e9 ? 'bn' : abs >= 1e6 ? 'mn' : '';
  const divisor = unit === 'tn' ? 1e12 : unit === 'bn' ? 1e9 : unit === 'mn' ? 1e6 : 1;
  const prefix = currency ? `${currency} ` : '';
  return `${prefix}${(value / divisor).toFixed(abs >= 1e10 ? 1 : 2)}${unit}`;
};

const pct = value => value === null || value === undefined ? 'n/a' : `${value.toFixed(1)}%`;
const multiple = value => value === null || value === undefined ? 'n/a' : `${value.toFixed(2)}×`;
let activeIndustry = 'All';
let dashboardData = null;

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const average = values => {
  const clean = values.filter(v => typeof v === 'number');
  if (!clean.length) return null;
  return clean.reduce((a, b) => a + b, 0) / clean.length;
};

const table = document.getElementById('comparison-table');
const [previous, next] = document.querySelectorAll('.table-controls button');
function updateControls() {
  previous.disabled = table.scrollLeft <= 1;
  next.disabled = table.scrollLeft + table.clientWidth >= table.scrollWidth - 1;
}
function moveColumns(direction) {
  const width = table.clientWidth - table.querySelector('th').offsetWidth;
  table.scrollBy({ left: direction * Math.round(width * 0.85) });
}
previous.onclick = () => moveColumns(-1);
next.onclick = () => moveColumns(1);
table.addEventListener('scroll', updateControls);
new ResizeObserver(updateControls).observe(table.querySelector('table'));

const renderIndustryButtons = data => {
  const industries = ['All', ...new Set(data.companies.map(c => c.industry || 'Uncategorised'))];
  document.getElementById('industry-buttons').innerHTML = industries.map(industry => `
    <button class="industry-button ${industry === activeIndustry ? 'active' : ''}" type="button" aria-pressed="${industry === activeIndustry}" data-industry="${escapeHtml(industry)}">
      ${escapeHtml(industry)}
    </button>
  `).join('');
  document.querySelectorAll('.industry-button').forEach(button => {
    button.addEventListener('click', () => {
      activeIndustry = button.dataset.industry;
      render(dashboardData);
      document.querySelector('.industry-button.active').focus({ preventScroll: true });
    });
  });
};

const render = data => {
  dashboardData = data;
  renderIndustryButtons(data);
  const visibleCompanies = activeIndustry === 'All'
    ? data.companies
    : data.companies.filter(c => (c.industry || 'Uncategorised') === activeIndustry);
  const companies = [...visibleCompanies].sort((a, b) => (b.rule_of_40 ?? -999) - (a.rule_of_40 ?? -999));
  const date = new Date(data.generated_at).toLocaleDateString('en-US', { dateStyle: 'long' });
  document.getElementById('generated').textContent = data.generated_at ? `Updated ${date} · ${activeIndustry}` : activeIndustry;

  const leader = companies[0];
  const avgRule40 = average(companies.map(c => c.rule_of_40));
  const avgMultiple = average(companies.map(c => c.revenue_multiple));
  const avgGrowth = average(companies.map(c => c.revenue_growth_pct));
  const avgFcfMargin = average(companies.map(c => c.fcf_margin_pct));

  document.getElementById('summary').innerHTML = `
    <div class="summary-card primary"><span class="label">Companies</span><span class="big-number">${companies.length}</span></div>
    <div class="summary-card"><span class="label">Top Rule of 40</span><span class="big-number">${leader ? leader.ticker : 'n/a'}</span></div>
    <div class="summary-card"><span class="label">Average Rule of 40</span><span class="big-number">${pct(avgRule40)}</span></div>
    <div class="summary-card"><span class="label">Average revenue multiple</span><span class="big-number">${multiple(avgMultiple)}</span></div>
    <div class="summary-card"><span class="label">Average FCF margin</span><span class="big-number">${pct(avgFcfMargin)}</span></div>
  `;

  document.getElementById('comparison').innerHTML = companies.map(c => `
    <tr>
      <td class="company-cell">${escapeHtml(c.name)}<div class="muted-cell">${escapeHtml(c.category)}</div></td>
      <td>${escapeHtml(c.industry || 'Uncategorised')}</td>
      <td>${escapeHtml(c.ticker)}</td>
      <td>${money(c.market_cap, c.currency)}</td>
      <td>${money(c.revenue, c.currency)}</td>
      <td>${pct(c.revenue_growth_pct)}</td>
      <td>${pct(c.gross_margin_pct)}</td>
      <td>${money(c.ebitda, c.currency)}</td>
      <td>${pct(c.ebitda_margin_pct)}</td>
      <td>${money(c.free_cash_flow, c.currency)}</td>
      <td>${pct(c.fcf_margin_pct)}</td>
      <td>${pct(c.rule_of_40)}</td>
      <td>${multiple(c.revenue_multiple)}</td>
    </tr>
  `).join('');

};

fetch('metrics.json')
  .then(response => {
    if (!response.ok) throw new Error(`Could not load metrics.json (${response.status})`);
    return response.json();
  })
  .then(render)
  .catch(() => {
    document.getElementById('generated').textContent = 'Company data is unavailable. Reload this page to try again.';
    document.getElementById('industry-buttons').closest('section').hidden = true;
    table.closest('section').hidden = true;
  });
