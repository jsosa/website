// Default values
  const defaults = {
    totalUsers: 150000,
    cogsPercent: 38,
    cac: 15,
    annualChurn: 25,
    arpu: 3500,
    opexRatio: 40,
    growthRate: 10
  };

let currentMetrics = { ...defaults };

 function getInputValues() {
   return {
     totalUsers: parseFloat(document.getElementById('totalUsers').value) || 0,
     cogsPercent: parseFloat(document.getElementById('cogsPercent').value) || 0,
     cac: parseFloat(document.getElementById('cac').value) || 0,
     annualChurn: parseFloat(document.getElementById('annualChurn').value) || 0,
     arpu: parseFloat(document.getElementById('arpu').value) || 0,
     opexRatio: parseFloat(document.getElementById('opexRatio').value) || 0,
     growthRate: parseFloat(document.getElementById('growthRate').value) || 0
   };
 }

 function calculateMetrics() {
   const formError = document.getElementById('formError');
   formError.textContent = '';

   const inputs = getInputValues();

   // Validation
   const invalid = Array.from(document.querySelectorAll('.form-grid input')).find(field =>
     field.value === '' || field.validity.rangeUnderflow || field.validity.rangeOverflow ||
     (['arpu', 'totalUsers'].includes(field.id) && field.valueAsNumber <= 0)
   );
   if (invalid) {
     const name = invalid.labels[0].textContent;
     formError.textContent = invalid.max
       ? `${name} must be between ${invalid.min} and ${invalid.max}.`
       : `${name} must be greater than zero.`;
     document.querySelectorAll('.show').forEach(section => section.classList.remove('show'));
     invalid.focus();
     return;
   }

   currentMetrics = inputs;

   renderResults(inputs);

  // Update scenario sliders to match current inputs
  document.getElementById('scenarioGrowth').max = Math.max(100, Math.ceil(inputs.growthRate));
  for (const [id, value, step] of [
    ['scenarioGrowth', inputs.growthRate, 1],
    ['scenarioCAC', inputs.cac, 0.1],
    ['scenarioChurn', inputs.annualChurn, 0.1]
  ]) {
    const slider = document.getElementById(id);
    slider.step = step;
    slider.value = value;
    // Preserve fractional inputs when another assumption changes.
    if (slider.valueAsNumber !== value) {
      slider.step = 'any';
      slider.value = value;
    }
  }
  updateScenarioLabels(inputs);

}

   function calculateAllMetrics(inputs) {
      const totalUsers = inputs.totalUsers;
      const arpu = inputs.arpu;
      const grossRevenue = totalUsers * arpu; // Calculate from users and ARPU
      const cogsPercent = inputs.cogsPercent / 100;
      const cacPercent = inputs.cac / 100; // CAC is now a percentage
      const annualChurn = inputs.annualChurn / 100;
      const opexRatio = inputs.opexRatio / 100;
      const growthRate = inputs.growthRate;

     // Tier 1: Profitability
      const cogsCosts = grossRevenue * cogsPercent;
      const netRevenue = grossRevenue - cogsCosts;
      const operatingCosts = grossRevenue * opexRatio;
      const netIncome = netRevenue - operatingCosts;
      const netMarginPercent = (netIncome / grossRevenue) * 100;

      // Tier 2: Customer Economics
      const monthlyChurn = annualChurn / 12;
      const customerLifetimeMonths = monthlyChurn > 0 ? Math.min(1 / monthlyChurn, 60) : 60;
      const cacAmount = grossRevenue * cacPercent; // CAC as % of total revenue
      const cacPerUser = cacAmount / totalUsers; // CAC per individual user
      const ltv = (arpu * customerLifetimeMonths / 12 * (1 - cogsPercent)) - cacPerUser;
      const ltvCacRatio = cacPerUser > 0 ? ltv / cacPerUser : Infinity;

    // Tier 3: Viability Signals
    const ruleOf40 = growthRate + netMarginPercent;
    const paybackPeriodMonths = cacPerUser === 0 ? 0 : cogsPercent < 1 ? cacPerUser / (arpu * (1 - cogsPercent) / 12) : Infinity;

  // Unit Economics Score (0-100)
  let unitEconomicsScore = 0;
  if (ltvCacRatio >= 5) unitEconomicsScore += 40;
  else if (ltvCacRatio >= 3) unitEconomicsScore += 30;
  else if (ltvCacRatio >= 1.5) unitEconomicsScore += 15;

  if (paybackPeriodMonths <= 12) unitEconomicsScore += 35;
  else if (paybackPeriodMonths <= 24) unitEconomicsScore += 20;
  else unitEconomicsScore += 5;

  if (netMarginPercent >= 20) unitEconomicsScore += 25;
  else if (netMarginPercent >= 10) unitEconomicsScore += 15;
  else if (netMarginPercent >= 0) unitEconomicsScore += 5;

  // Viability Verdict
  let verdict, verdictClass;
  if (ruleOf40 >= 50 && unitEconomicsScore >= 70 && netMarginPercent >= 10) {
    verdict = 'Strong viability';
    verdictClass = 'strong';
  } else if (ruleOf40 >= 40 && unitEconomicsScore >= 50 && netMarginPercent >= 0) {
    verdict = 'Viable';
    verdictClass = 'viable';
  } else if (ruleOf40 < 20 || ltvCacRatio < 1.5 || paybackPeriodMonths > 24) {
    verdict = 'Not viable';
    verdictClass = 'not-viable';
  } else {
    verdict = 'At risk';
    verdictClass = 'at-risk';
  }

   return {
      // Profitability
      netRevenue,
      operatingCosts,
      netIncome,
      netMarginPercent,
      grossMarginPercent: (1 - cogsPercent) * 100,
      cogsCosts,
      grossRevenue,

      // Customer Economics
      monthlyChurn,
      customerLifetimeMonths,
      ltv,
      ltvCacRatio,
      cacAmount,
      cacPerUser,

       // Viability
       ruleOf40,
       paybackPeriodMonths,
       unitEconomicsScore,
       verdict,
       verdictClass,

       // Input values (for display in summaries)
       growthRate,
       annualChurn: inputs.annualChurn / 100
     };
 }

 function renderResults(inputs) {
   const metrics = calculateAllMetrics(inputs);
   const grossRevenue = inputs.totalUsers * inputs.arpu; // Calculate gross revenue for display

    // Status Card
    const statusCard = document.getElementById('statusCard');
    document.getElementById('statusTitle').textContent = metrics.verdict;

   let summary = '';
   if (metrics.verdictClass === 'strong') {
     summary = `This model is healthy across growth (${metrics.growthRate}%), profitability (${metrics.netMarginPercent.toFixed(1)}% margin), and customer economics (${Number.isFinite(metrics.ltvCacRatio) ? metrics.ltvCacRatio.toFixed(1) : "∞"}:1 LTV:CAC).`;
   } else if (metrics.verdictClass === 'viable') {
     summary = `This model shows promise. Growth rate is ${metrics.growthRate}% and unit economics are acceptable. Watch churn (${(metrics.annualChurn * 100).toFixed(1)}%) and margins (${metrics.netMarginPercent.toFixed(1)}%).`;
   } else if (metrics.verdictClass === 'at-risk') {
     summary = `This model has concerns. Rule of 40 score is ${metrics.ruleOf40.toFixed(1)} (target: >40). To improve: increase growth rate or reduce operating costs.`;
   } else {
     summary = `This model isn't viable as currently structured. Rule of 40 is ${metrics.ruleOf40.toFixed(1)} and LTV:CAC ratio is ${Number.isFinite(metrics.ltvCacRatio) ? metrics.ltvCacRatio.toFixed(2) : "∞"}. Major changes needed.`;
   }

   document.getElementById('statusSummary').textContent = summary;
   statusCard.className = `status-card show ${metrics.verdictClass}`;

   // Metrics Grid
   const metricsGrid = document.getElementById('metricsGrid');
   metricsGrid.innerHTML = '';

     const metricsToShow = [
       { name: 'Gross revenue', value: formatCurrency(grossRevenue), target: 'N/A', status: 'healthy' },
       { name: 'COGS costs', value: formatCurrency(metrics.cogsCosts), target: 'Low', status: 'healthy' },
       { name: 'Gross margin', value: `${metrics.grossMarginPercent.toFixed(1)}%`, target: 'N/A', status: 'healthy' },
       { name: 'Net revenue', value: formatCurrency(metrics.netRevenue), target: 'High', status: 'healthy' },
       { name: 'Operating costs', value: formatCurrency(metrics.operatingCosts), target: 'Low', status: 'healthy' },
       { name: 'Net margin', value: `${metrics.netMarginPercent.toFixed(1)}%`, target: '>10% ideal', status: metrics.netMarginPercent >= 10 ? 'healthy' : (metrics.netMarginPercent >= 0 ? 'warning' : 'danger') },
       //{ name: 'Net Income', value: formatCurrency(metrics.netIncome), target: 'Positive', status: metrics.netIncome > 0 ? 'healthy' : 'danger' },
       { name: 'Monthly churn', value: `${(metrics.monthlyChurn * 100).toFixed(2)}%`, target: '<1% ideal', status: metrics.monthlyChurn < 0.01 ? 'healthy' : (metrics.monthlyChurn < 0.02 ? 'warning' : 'danger') },
       { name: 'Customer lifetime', value: `${Math.round(metrics.customerLifetimeMonths)} mo`, target: '>24 months', status: metrics.customerLifetimeMonths > 24 ? 'healthy' : 'warning' },
       { name: 'LTV (per user)', value: formatCurrency(metrics.ltv), target: '>CAC', status: metrics.ltv > 0 ? 'healthy' : 'danger' },
       { name: 'CAC (per user)', value: formatCurrency(metrics.cacPerUser), target: 'Low', status: 'healthy' },
       { name: 'LTV:CAC ratio', value: metrics.ltvCacRatio === Infinity ? '∞' : metrics.ltvCacRatio.toFixed(2), target: '>3:1 ideal', status: metrics.ltvCacRatio >= 3 ? 'healthy' : (metrics.ltvCacRatio >= 1.5 ? 'warning' : 'danger') },
       { name: 'Payback period', value: Number.isFinite(metrics.paybackPeriodMonths) ? `${Math.round(metrics.paybackPeriodMonths)} mo` : 'No payback', target: '<12 mo', status: metrics.paybackPeriodMonths <= 12 ? 'healthy' : (metrics.paybackPeriodMonths <= 24 ? 'warning' : 'danger') },
       { name: 'Rule of 40', value: metrics.ruleOf40.toFixed(1), target: '>40 healthy', status: metrics.ruleOf40 >= 40 ? 'healthy' : (metrics.ruleOf40 >= 20 ? 'warning' : 'danger') }
     ];

  metricsToShow.forEach(metric => {
    const card = document.createElement('div');
    card.className = `metric-card ${metric.status}`;
    card.innerHTML = `
      <div class="metric-name">${metric.name}</div>
      <div class="metric-value">${metric.value}</div>
      <div class="metric-descriptor">Target: ${metric.target}</div>
    `;
    metricsGrid.appendChild(card);
  });

  document.getElementById('metricsSection').classList.add('show');
  document.getElementById('scenarioSection').classList.add('show');
  document.getElementById('detailsSection').classList.add('show');

  // Store for formulas
  window.currentCalculations = { inputs, metrics };
}

function updateScenario() {
  const scenarioGrowth = parseFloat(document.getElementById('scenarioGrowth').value);
  const scenarioCAC = parseFloat(document.getElementById('scenarioCAC').value);
  const scenarioChurn = parseFloat(document.getElementById('scenarioChurn').value);

  updateScenarioLabels({ growthRate: scenarioGrowth, cac: scenarioCAC, annualChurn: scenarioChurn });

  const scenarioInputs = {
    ...currentMetrics,
    growthRate: scenarioGrowth,
    cac: scenarioCAC,
    annualChurn: scenarioChurn
  };

  renderResults(scenarioInputs);
}

  function updateScenarioLabels(inputs) {
    document.getElementById('growthValue').textContent = `${inputs.growthRate}%`;
    document.getElementById('cacValue').textContent = `${inputs.cac}%`;
    document.getElementById('churnValue').textContent = `${inputs.annualChurn}%`;
  }

function toggleDetails() {
  const content = document.getElementById('formulasContent');
  const btn = document.querySelector('.show-formulas-btn');

  btn.setAttribute('aria-expanded', String(content.hidden));
  if (content.hidden) {
    content.hidden = false;
    btn.textContent = 'Hide formulas';
    renderFormulas();
  } else {
    content.hidden = true;
    btn.textContent = 'Show formulas';
  }
}

function renderFormulas() {
  const formulasList = document.getElementById('formulasList');
  formulasList.innerHTML = `
    <div class="formula-item">
      <div class="formula-name">Net revenue</div>
      <div class="formula-text">= Gross revenue × (1 - COGS%)</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Operating costs</div>
      <div class="formula-text">= Gross revenue × OpEx Ratio%</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Net Income</div>
      <div class="formula-text">= Net revenue - Operating costs</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Net margin %</div>
      <div class="formula-text">= (Net Income / Gross revenue) × 100</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Monthly churn</div>
      <div class="formula-text">= Annual Churn ÷ 12</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Customer lifetime (months)</div>
      <div class="formula-text">= 1 / Monthly churn (capped at 60 months)</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Customer lifetime value (LTV)</div>
      <div class="formula-text">= (Annual ARPU × Customer lifetime in months ÷ 12 × (1 - COGS%)) - CAC per user</div>
    </div>
     <div class="formula-item">
       <div class="formula-name">LTV:CAC ratio</div>
       <div class="formula-text">= LTV / CAC (∞ if CAC is £0)</div>
     </div>
    <div class="formula-item">
      <div class="formula-name">Payback period (months)</div>
      <div class="formula-text">= CAC / (ARPU × Gross margin% / 100 / 12)</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Rule of 40</div>
      <div class="formula-text">= Growth Rate % + Net margin %</div>
    </div>
    <div class="formula-item">
      <div class="formula-name">Unit Economics Score (0-100)</div>
      <div class="formula-text">Weighted combination of LTV:CAC ratio, payback period, and net margin</div>
    </div>
  `;
}

 function resetForm() {
   document.getElementById('totalUsers').value = defaults.totalUsers;
   document.getElementById('cogsPercent').value = defaults.cogsPercent;
   document.getElementById('cac').value = defaults.cac;
   document.getElementById('annualChurn').value = defaults.annualChurn;
   document.getElementById('arpu').value = defaults.arpu;
   document.getElementById('opexRatio').value = defaults.opexRatio;
   document.getElementById('growthRate').value = defaults.growthRate;

  document.getElementById('formError').textContent = '';
  document.getElementById('statusCard').classList.remove('show');
  document.getElementById('metricsSection').classList.remove('show');
  document.getElementById('scenarioSection').classList.remove('show');
  document.getElementById('detailsSection').classList.remove('show');
  document.getElementById('formulasContent').hidden = true;
  document.querySelector('.show-formulas-btn').textContent = 'Show formulas';
  document.querySelector('.show-formulas-btn').setAttribute('aria-expanded', 'false');
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
}

// Trigger analysis on Enter key
document.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && e.target.matches('.form-grid input')) {
    calculateMetrics();
  }
});

document.querySelector('.btn-primary').addEventListener('click', calculateMetrics);
document.querySelector('.btn-secondary').addEventListener('click', resetForm);
document.querySelector('.show-formulas-btn').addEventListener('click', toggleDetails);
document.querySelectorAll('.slider-group input').forEach(slider => {
  slider.addEventListener('input', updateScenario);
});
