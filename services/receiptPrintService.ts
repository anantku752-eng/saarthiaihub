export interface PrintableReceiptData {
  receiptTitle: string;
  receiptSubtitle?: string;
  receiptId: string;
  amountInr: number;
  serviceTitle: string;
  workerName: string;
  paymentMode: string;
  timestamp: string;
  convenienceFeeInr?: number;
  statusLabel?: string;
  extraRows?: Array<{ label: string; value: string }>;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableReceiptHtml(data: PrintableReceiptData): string {
  const safeTitle = escapeHtml(data.receiptTitle);
  const safeSubtitle = escapeHtml(data.receiptSubtitle || 'Reserve Bank of India (RBI) & NPCI Compliant Receipt');
  const safeId = escapeHtml(data.receiptId);
  const safeService = escapeHtml(data.serviceTitle);
  const safeWorker = escapeHtml(data.workerName);
  const safeMode = escapeHtml(data.paymentMode);
  const safeTime = escapeHtml(data.timestamp);
  const safeStatus = escapeHtml(data.statusLabel || 'PAYMENT VERIFIED');

  const extraRowsHtml = (data.extraRows || [])
    .map(
      (r) => `
      <div class="row">
        <span class="label">${escapeHtml(r.label)}</span>
        <span class="val">${escapeHtml(r.value)}</span>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Saarthi_Receipt_${safeId}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
      margin: 0;
      padding: 24px 16px;
    }
    .receipt {
      max-width: 520px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 20px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    .header {
      background: linear-gradient(135deg, #0b2447, #0d9488);
      color: #ffffff;
      padding: 22px 24px;
    }
    .badge {
      display: inline-block;
      background: #10b981;
      color: #ffffff;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 4px 10px;
      border-radius: 999px;
      text-transform: uppercase;
    }
    .header h1 {
      margin: 10px 0 4px;
      font-size: 20px;
      font-weight: 900;
    }
    .header p {
      margin: 0;
      font-size: 12px;
      color: #cbd5e1;
    }
    .amount-box {
      padding: 20px 24px;
      text-align: center;
      background: #f0fdf4;
      border-bottom: 1px dashed #86efac;
    }
    .amount-box .amt {
      font-size: 34px;
      font-weight: 900;
      color: #065f46;
      margin: 4px 0;
    }
    .amount-box .svc {
      font-size: 13px;
      color: #334155;
      font-weight: 600;
    }
    .rows {
      padding: 18px 24px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 9px 0;
      border-bottom: 1px solid #f1f5f9;
    }
    .row:last-child { border-bottom: none; }
    .label { color: #64748b; }
    .val { color: #0f172a; font-weight: 700; text-align: right; }
    .footer {
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 14px 24px;
      font-size: 11px;
      color: #475569;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .print-bar {
      max-width: 520px;
      margin: 14px auto 0;
      text-align: center;
    }
    .print-btn {
      background: #0b2447;
      color: #fff;
      border: none;
      border-radius: 12px;
      padding: 12px 22px;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .receipt { box-shadow: none; border: 1px solid #94a3b8; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <span class="badge">${safeStatus}</span>
      <h1>${safeTitle}</h1>
      <p>${safeSubtitle}</p>
    </div>
    <div class="amount-box">
      <div class="amt">&#8377;${data.amountInr.toLocaleString('en-IN')}</div>
      <div class="svc">Paid to Saarthi for ${safeService}</div>
    </div>
    <div class="rows">
      <div class="row">
        <span class="label">Transaction UTR / Ref:</span>
        <span class="val">${safeId}</span>
      </div>
      <div class="row">
        <span class="label">Time Stamp:</span>
        <span class="val">${safeTime}</span>
      </div>
      <div class="row">
        <span class="label">Payment Mode:</span>
        <span class="val">${safeMode}</span>
      </div>
      <div class="row">
        <span class="label">Assigned Worker:</span>
        <span class="val">${safeWorker}</span>
      </div>
      ${
        typeof data.convenienceFeeInr === 'number'
          ? `<div class="row">
              <span class="label">Platform / Safety Fee:</span>
              <span class="val">&#8377;${data.convenienceFeeInr} (0% Worker Cut)</span>
            </div>`
          : ''
      }
      ${extraRowsHtml}
    </div>
    <div class="footer">
      <span><strong>SAARTHI HUB</strong> &bull; Verified Digital Receipt</span>
      <span>100% Direct Artisan Settlement</span>
    </div>
  </div>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
</body>
</html>`;
}

export function buildReceiptPlainText(data: PrintableReceiptData): string {
  return [
    `SAARTHI DIGITAL PAYMENT RECEIPT`,
    `Status: ${data.statusLabel || 'PAYMENT VERIFIED'}`,
    `Amount Paid: Rs.${data.amountInr}`,
    `Service: ${data.serviceTitle}`,
    `Assigned Worker: ${data.workerName}`,
    `Transaction UTR: ${data.receiptId}`,
    `Time Stamp: ${data.timestamp}`,
    `Payment Mode: ${data.paymentMode}`,
    `Security: Secured by UPI • RBI Compliant`
  ].join('\n');
}

export function downloadReceiptHtmlFile(data: PrintableReceiptData): string {
  const safeSlug = (data.receiptId || 'UPI').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Saarthi_Receipt_${safeSlug}.html`;
  const html = buildPrintableReceiptHtml(data);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

/**
 * Triggers isolated iframe printing (works without window.open popups) AND
 * downloads a printable HTML receipt copy as a guaranteed fallback inside sandboxed iframes / mobile Chrome.
 */
export async function printAndSaveReceipt(
  data: PrintableReceiptData
): Promise<{ filename: string; iframePrintAttempted: boolean }> {
  const html = buildPrintableReceiptHtml(data);
  let iframePrintAttempted = false;

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.srcdoc = html;
    document.body.appendChild(iframe);

    await new Promise<void>((resolve) => {
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          iframePrintAttempted = true;
        } catch {
          try {
            window.print();
            iframePrintAttempted = true;
          } catch {}
        }
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          resolve();
        }, 1200);
      };
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        resolve();
      }, 2200);
    });
  } catch {
    try {
      window.print();
      iframePrintAttempted = true;
    } catch {}
  }

  // Always save a standalone printable receipt copy so mobile/iframe users never get stuck if Chrome blocks window.print()
  const filename = downloadReceiptHtmlFile(data);
  return { filename, iframePrintAttempted };
}

export interface PrintableDietChartData {
  title: string;
  healthSummary: string;
  region: string;
  dietPreference: string;
  targetProfile: string;
  language: string;
  targetCalories: number;
  targetProtein: number;
  totalEstimatedDailyCost: number;
  meals: Array<{
    time: string;
    mealName: string;
    dishes: string[];
    calories: number;
    protein: number;
    ironMg: number;
    estimatedCostRupees: number;
    tip: string;
  }>;
  weeklyGroceryTips: string[];
  extraSuggestions?: string[];
}

export function buildPrintableDietChartHtml(data: PrintableDietChartData): string {
  const totalCalories = data.meals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
  const totalProtein = data.meals.reduce((s, m) => s + (Number(m.protein) || 0), 0);
  const totalIron = data.meals.reduce((s, m) => s + (Number(m.ironMg) || 0), 0).toFixed(1);
  const totalCost = data.meals.reduce((s, m) => s + (Number(m.estimatedCostRupees) || 0), 0) || data.totalEstimatedDailyCost;

  const mealsHtml = data.meals
    .map(
      (m) => `
      <div class="meal-card">
        <div class="meal-head">
          <div>
            <span class="meal-time">${escapeHtml(m.time)}</span>
            <h3>${escapeHtml(m.mealName)}</h3>
          </div>
          <span class="cost-pill">~&#8377;${m.estimatedCostRupees}</span>
        </div>
        <ul>
          ${m.dishes.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
        </ul>
        <div class="macros">
          <span>${m.calories} kcal</span>
          <span>${m.protein}g Protein</span>
          <span>${m.ironMg}mg Iron</span>
        </div>
        <div class="tip"><strong>Suggestion:</strong> ${escapeHtml(m.tip)}</div>
      </div>`
    )
    .join('');

  const groceryHtml = (data.weeklyGroceryTips || [])
    .map((tip) => `<li>${escapeHtml(tip)}</li>`)
    .join('');

  const extraHtml = (data.extraSuggestions || [])
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Saarthi_Custom_Thali_${escapeHtml(data.region.replace(/\s+/g, '_'))}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      margin: 0;
      padding: 20px;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
    }
    .header {
      background: linear-gradient(135deg, #0f172a, #0f766e);
      color: #fff;
      padding: 20px 24px;
    }
    .badge {
      display: inline-block;
      background: #f59e0b;
      color: #0f172a;
      font-size: 11px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 999px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .header h1 { margin: 8px 0 4px; font-size: 20px; font-weight: 900; }
    .header p { margin: 0; font-size: 12px; color: #cbd5e1; }
    .meta-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      padding: 14px 24px;
      background: #f0fdfa;
      border-bottom: 1px solid #ccfbf1;
      font-size: 11px;
    }
    .meta-cell strong { display: block; font-size: 13px; color: #0f172a; margin-top: 2px; }
    .totals {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      padding: 14px 24px;
      background: #fffbeb;
      border-bottom: 1px solid #fde68a;
      text-align: center;
    }
    .tot-box {
      background: #fff;
      border: 1px solid #fcd34d;
      border-radius: 10px;
      padding: 8px;
    }
    .tot-box span { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; display: block; }
    .tot-box strong { font-size: 16px; color: #0f172a; font-family: ui-monospace, monospace; }
    .meals {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
      padding: 18px 24px;
    }
    .meal-card {
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 14px;
      background: #ffffff;
      page-break-inside: avoid;
    }
    .meal-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .meal-time { font-size: 10px; font-weight: 800; color: #0f766e; text-transform: uppercase; font-family: ui-monospace, monospace; }
    .meal-card h3 { margin: 2px 0 8px; font-size: 13px; font-weight: 800; }
    .cost-pill { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-weight: 800; font-size: 11px; padding: 2px 8px; border-radius: 8px; }
    .meal-card ul { margin: 0 0 10px; padding-left: 16px; font-size: 11.5px; color: #334155; }
    .meal-card li { margin-bottom: 4px; }
    .macros {
      display: flex;
      justify-content: space-between;
      background: #f8fafc;
      padding: 6px 10px;
      border-radius: 8px;
      font-size: 10.5px;
      font-weight: 800;
      font-family: ui-monospace, monospace;
      margin-bottom: 8px;
    }
    .tip {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      padding: 7px 9px;
      font-size: 10.5px;
      color: #78350f;
    }
    .section {
      padding: 14px 24px;
      border-top: 1px solid #e2e8f0;
      background: #f8fafc;
    }
    .section h4 { margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; }
    .section ul { margin: 0; padding-left: 18px; font-size: 11.5px; color: #334155; }
    .section li { margin-bottom: 4px; }
    .print-bar { text-align: center; margin: 16px auto; }
    .print-btn { background: #0f766e; color: #fff; border: none; padding: 10px 20px; border-radius: 10px; font-weight: 800; cursor: pointer; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; border: 1px solid #94a3b8; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <span class="badge">SAARTHI CUSTOM THALI & NUTRITION SHEET</span>
      <h1>${escapeHtml(data.title)}</h1>
      <p>${escapeHtml(data.healthSummary)}</p>
    </div>
    <div class="meta-row">
      <div class="meta-cell">Region<strong>${escapeHtml(data.region)}</strong></div>
      <div class="meta-cell">Diet Type<strong>${escapeHtml(data.dietPreference)}</strong></div>
      <div class="meta-cell">Profile<strong>${escapeHtml(data.targetProfile)}</strong></div>
      <div class="meta-cell">Language<strong>${escapeHtml(data.language)}</strong></div>
    </div>
    <div class="totals">
      <div class="tot-box"><span>Daily Calories</span><strong>${totalCalories || data.targetCalories} kcal</strong></div>
      <div class="tot-box"><span>Daily Protein</span><strong>${totalProtein || data.targetProtein}g</strong></div>
      <div class="tot-box"><span>Daily Iron</span><strong>${totalIron} mg</strong></div>
      <div class="tot-box"><span>Est. Thali Cost</span><strong>&#8377;${totalCost}/day</strong></div>
    </div>
    <div class="meals">${mealsHtml}</div>
    ${
      extraHtml
        ? `<div class="section"><h4>Custom Thali Hydration, Pairing & Iron Suggestions</h4><ul>${extraHtml}</ul></div>`
        : ''
    }
    <div class="section">
      <h4>Pocket-Friendly Indian Kirana & Weekly Grocery Suggestions</h4>
      <ul>${groceryHtml}</ul>
    </div>
  </div>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Print / Save Diet Chart PDF</button>
  </div>
</body>
</html>`;
}

export function downloadDietChartHtml(data: PrintableDietChartData): string {
  const slug = data.region.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Saarthi_Custom_Thali_${slug}.html`;
  const html = buildPrintableDietChartHtml(data);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

export async function printDietChartSheet(
  data: PrintableDietChartData
): Promise<{ filename: string; iframePrintAttempted: boolean }> {
  const html = buildPrintableDietChartHtml(data);
  let iframePrintAttempted = false;

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.srcdoc = html;
    document.body.appendChild(iframe);

    await new Promise<void>((resolve) => {
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          iframePrintAttempted = true;
        } catch {
          try {
            window.print();
            iframePrintAttempted = true;
          } catch {}
        }
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          resolve();
        }, 1200);
      };
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        resolve();
      }, 2200);
    });
  } catch {
    try {
      window.print();
      iframePrintAttempted = true;
    } catch {}
  }

  const filename = downloadDietChartHtml(data);
  return { filename, iframePrintAttempted };
}

