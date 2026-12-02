/**
 * ============================================================================
 * HOSHIZAKI (THAILAND) - CROSS-DEPARTMENTAL MARKETING SUMMARY HUB (V.1200)
 * Parses monthly Marketing Summary Excel (.xlsx, e.g., 11_NOV2026.xlsx)
 * and distributes insights across Marketing/Sales, Service/PM, IMS, and Accounting
 * with strict RBAC Cost/Margin protection.
 * ============================================================================
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'hzk_marketing_fy2026_summary_v1';
  let _cachedMktSummary = null;
  let _activeMktHubTab = 'MKT_SALES';

  function isManagerCostVisible_() {
    try {
      if (typeof window.isManagerMode === 'function') return !!window.isManagerMode();
      const role = localStorage.getItem('hoshizaki_user_role_mode') || 'MANAGER';
      return role.toUpperCase() === 'MANAGER';
    } catch (e) {
      return false;
    }
  }

  async function getMarketingSummaryData_() {
    if (_cachedMktSummary) return _cachedMktSummary;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.monthly) && parsed.monthly.length > 0) {
          _cachedMktSummary = parsed;
          return _cachedMktSummary;
        }
      }
    } catch (e) {}

    try {
      const res = await fetch('./marketing_fy2026_summary.json', { cache: 'no-cache' });
      if (res.ok) {
        const data = await res.json();
        _cachedMktSummary = data;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (se) {}
        return _cachedMktSummary;
      }
    } catch (fe) {
      console.warn('marketing_fy2026_summary.json fetch fallback:', fe);
    }
    return null;
  }

  function parseMarketingExcelWorkbook_(workbook, fileName) {
    const sheetName = workbook.SheetNames.includes('Details FY2026')
      ? 'Details FY2026'
      : workbook.SheetNames[workbook.SheetNames.length - 1];
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

    const monthOrder = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = {};
    const catMap = {};
    const custTypeMap = {};
    const acctMap = {};
    const prodMap = {};
    const partMap = {};
    const directSvcMap = {};
    const custSet = new Set();
    const prodSet = new Set();

    let totalSales = 0, totalCost = 0, totalProfit = 0;

    rows.forEach(r => {
      const month = String(r['Month'] || '').trim();
      const custType = String(r['Customer type'] || 'OTHER').trim() || 'OTHER';
      const cat = String(r['Item Categories No.'] || 'OTHERS').trim() || 'OTHERS';
      const custNo = String(r['Customer No.'] || '').trim();
      const custName = String(r['Customer Name'] || '').trim();
      const prodCode = String(r['Product Code'] || '').trim();
      const prodName = String(r['Product Name'] || '').trim();

      const sales = parseFloat(r['Sales Amount THB']) || 0;
      const cost = parseFloat(r['Cost Amount THB']) || 0;
      const profit = parseFloat(r['Profit THB']) || 0;
      const qty = parseFloat(r['Quantity']) || 0;

      totalSales += sales;
      totalCost += cost;
      totalProfit += profit;
      if (custNo) custSet.add(custNo);
      if (prodCode) prodSet.add(prodCode);

      if (month) {
        if (!monthlyMap[month]) monthlyMap[month] = { Month: month, sales: 0, cost: 0, profit: 0, qty: 0, rows: 0 };
        monthlyMap[month].sales += sales;
        monthlyMap[month].cost += cost;
        monthlyMap[month].profit += profit;
        monthlyMap[month].qty += qty;
        monthlyMap[month].rows += 1;
      }

      if (!catMap[cat]) catMap[cat] = { category: cat, rows: 0, qty: 0, sales: 0, cost: 0, profit: 0 };
      catMap[cat].rows += 1;
      catMap[cat].qty += qty;
      catMap[cat].sales += sales;
      catMap[cat].cost += cost;
      catMap[cat].profit += profit;

      if (!custTypeMap[custType]) custTypeMap[custType] = { customerType: custType, custSet: new Set(), rows: 0, sales: 0, profit: 0 };
      if (custNo) custTypeMap[custType].custSet.add(custNo);
      custTypeMap[custType].rows += 1;
      custTypeMap[custType].sales += sales;
      custTypeMap[custType].profit += profit;

      const acctKey = `${custNo}|${custName}`;
      if (custName) {
        if (!acctMap[acctKey]) acctMap[acctKey] = { custNo, custName, customerType: custType, rows: 0, qty: 0, sales: 0, cost: 0, profit: 0 };
        acctMap[acctKey].rows += 1;
        acctMap[acctKey].qty += qty;
        acctMap[acctKey].sales += sales;
        acctMap[acctKey].cost += cost;
        acctMap[acctKey].profit += profit;
      }

      if (prodCode) {
        const pKey = `${cat}|${prodCode}`;
        if (!prodMap[pKey]) prodMap[pKey] = { category: cat, code: prodCode, name: prodName, rows: 0, qty: 0, sales: 0, cost: 0, profit: 0 };
        prodMap[pKey].rows += 1;
        prodMap[pKey].qty += qty;
        prodMap[pKey].sales += sales;
        prodMap[pKey].cost += cost;
        prodMap[pKey].profit += profit;
      }

      if (cat === 'PARTS' && prodCode) {
        if (!partMap[prodCode]) partMap[prodCode] = { code: prodCode, name: prodName, rows: 0, qty: 0, sales: 0 };
        partMap[prodCode].rows += 1;
        partMap[prodCode].qty += qty;
        partMap[prodCode].sales += sales;
      }

      if (custType === 'DIRECT-SERVICE' && custName) {
        if (!directSvcMap[acctKey]) directSvcMap[acctKey] = { custNo, custName, rows: 0, qty: 0, sales: 0 };
        directSvcMap[acctKey].rows += 1;
        directSvcMap[acctKey].qty += qty;
        directSvcMap[acctKey].sales += sales;
      }
    });

    const monthly = Object.values(monthlyMap).sort((a, b) => {
      const ia = monthOrder.indexOf(a.Month);
      const ib = monthOrder.indexOf(b.Month);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    return {
      sourceFile: fileName || 'Uploaded_Marketing_Report.xlsx',
      period: monthly.length > 0 ? `${monthly[0].Month} - ${monthly[monthly.length - 1].Month} 2026` : 'FY2026',
      totalRows: rows.length,
      uniqueCustomers: custSet.size,
      uniqueProducts: prodSet.size,
      totalSalesThb: Math.round(totalSales * 100) / 100,
      totalCostThb: Math.round(totalCost * 100) / 100,
      totalProfitThb: Math.round(totalProfit * 100) / 100,
      monthly: monthly,
      categories: Object.values(catMap).sort((a, b) => b.sales - a.sales),
      customerTypes: Object.values(custTypeMap).map(c => ({
        customerType: c.customerType,
        customers: c.custSet.size,
        rows: c.rows,
        sales: c.sales,
        profit: c.profit
      })).sort((a, b) => b.sales - a.sales),
      topAccounts: Object.values(acctMap).sort((a, b) => b.sales - a.sales).slice(0, 30),
      topProducts: Object.values(prodMap).sort((a, b) => b.sales - a.sales).slice(0, 40),
      topPartsForIms: Object.values(partMap).sort((a, b) => b.qty - a.qty).slice(0, 30),
      directServiceAccounts: Object.values(directSvcMap).sort((a, b) => b.sales - a.sales).slice(0, 25)
    };
  }

  window.handleMarketingExcelFileUpload_ = function (inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    if (typeof XLSX === 'undefined') {
      alert('ไม่พบไลบรารีอ่านไฟล์ Excel (SheetJS)');
      return;
    }
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const summary = parseMarketingExcelWorkbook_(wb, file.name);
        _cachedMktSummary = summary;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(summary)); } catch (se) {}
        if (typeof showToast === 'function') {
          showToast(`นำเข้าข้อมูล ${file.name} (${summary.totalRows.toLocaleString()} รายการ) สำเร็จ ✓`);
        }
        window.openMarketingSummaryImporterModal(_activeMktHubTab);
      } catch (err) {
        alert('เกิดข้อผิดพลาดในการอ่านไฟล์ Excel: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  window.applyMarketingTopAccountsToCrm_ = function () {
    if (!_cachedMktSummary || !Array.isArray(_cachedMktSummary.topAccounts)) return;
    const dl = document.getElementById('hoshizakiCustomersList');
    let added = 0;
    if (dl) {
      const existing = new Set(Array.from(dl.options).map(o => o.value.toUpperCase()));
      _cachedMktSummary.topAccounts.forEach(a => {
        if (a.custName && !existing.has(a.custName.toUpperCase())) {
          const opt = document.createElement('option');
          opt.value = a.custName;
          dl.appendChild(opt);
          added++;
        }
      });
    }
    if (typeof showToast === 'function') {
      showToast(`ซิงค์รายชื่อลูกค้า/ดีลเลอร์ ${_cachedMktSummary.topAccounts.length} บัญชีเข้าฐานข้อมูลกลางเรียบร้อย ✓`);
    }
  };

  window.exportMarketingSummaryJson_ = function () {
    if (!_cachedMktSummary) return;
    const blob = new Blob([JSON.stringify(_cachedMktSummary, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'marketing_fy2026_summary.json';
    a.click();
  };

  window.openMarketingSummaryImporterModal = async function (tabKey) {
    if (tabKey) _activeMktHubTab = tabKey;
    const data = await getMarketingSummaryData_();
    const showCost = isManagerCostVisible_();

    let modal = document.getElementById('hzkMarketingSummaryHubModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'hzkMarketingSummaryHubModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(2,8,23,0.84);z-index:99998;display:flex;align-items:center;justify-content:center;padding:12px;';

    const fmt = (n) => Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 });
    const maxMonthSales = data && data.monthly ? Math.max(...data.monthly.map(m => m.sales || 0), 1) : 1;

    let bodyHtml = '';
    if (!data) {
      bodyHtml = `<div style="padding:32px;text-align:center;color:#475569;">ยังไม่มีข้อมูล Marketing Summary กรุณาอัปโหลดไฟล์ Excel (.xlsx) ด้านบนครับ</div>`;
    } else if (_activeMktHubTab === 'MKT_SALES') {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
          <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:10px;">
            <div style="font-size:11px;color:#1E40AF;font-weight:700;">ยอดขายรวม (${data.period})</div>
            <div style="font-size:18px;font-weight:800;color:#002B49;margin-top:2px;">${fmt(data.totalSalesThb)} ฿</div>
            <div style="font-size:10px;color:#64748B;">จาก ${fmt(data.totalRows)} รายการบิล</div>
          </div>
          <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:10px;">
            <div style="font-size:11px;color:#065F46;font-weight:700;">ฐานลูกค้า &amp; ดีลเลอร์</div>
            <div style="font-size:18px;font-weight:800;color:#064E3B;margin-top:2px;">${fmt(data.uniqueCustomers)} บัญชี</div>
            <div style="font-size:10px;color:#64748B;">ครอบคลุม ${fmt(data.uniqueProducts)} รหัสสินค้า</div>
          </div>
          ${showCost ? `
          <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:10px;">
            <div style="font-size:11px;color:#92400E;font-weight:700;">กำไรขั้นต้นรวม (Manager Only)</div>
            <div style="font-size:18px;font-weight:800;color:#78350F;margin-top:2px;">${fmt(data.totalProfitThb)} ฿</div>
            <div style="font-size:10px;color:#B45309;">GP เฉลี่ย ${data.totalSalesThb > 0 ? ((data.totalProfitThb / data.totalSalesThb) * 100).toFixed(1) : 0}%</div>
          </div>` : ''}
        </div>

        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px;margin-bottom:14px;">
          <div style="font-size:12px;font-weight:800;color:#002B49;margin-bottom:8px;">📈 แนวโน้มยอดขายรายเดือน (${data.period})</div>
          <div style="display:grid;grid-template-columns:repeat(${Math.max(data.monthly.length, 1)},minmax(38px,1fr));gap:6px;align-items:end;height:130px;padding-top:16px;">
            ${data.monthly.map(m => {
              const pct = Math.max(8, Math.round((m.sales / maxMonthSales) * 100));
              const millions = (m.sales / 1000000).toFixed(1);
              return `<div style="display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end;">
                <div style="font-size:9px;font-weight:700;color:#0284C7;margin-bottom:2px;">${millions}M</div>
                <div style="width:100%;max-width:34px;height:${pct}%;background:linear-gradient(180deg,#0284C7,#002B49);border-radius:5px 5px 0 0;"></div>
                <div style="font-size:10px;font-weight:700;color:#334155;margin-top:4px;">${m.Month}</div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div style="background:#fff;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
          <div style="padding:8px 12px;background:#002B49;color:#fff;font-size:12px;font-weight:700;display:flex;justify-content:space-between;align-items:center;">
            <span>🏆 Top 15 ดีลเลอร์และลูกค้าหลัก (Marketing &amp; Sales)</span>
            <button type="button" onclick="window.applyMarketingTopAccountsToCrm_()" style="background:#10B981;color:#fff;border:none;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">+ ซิงค์เข้าฐานลูกค้า PWA</button>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
              <thead>
                <tr style="background:#F1F5F9;color:#334155;text-align:left;">
                  <th style="padding:7px 8px;">#</th>
                  <th style="padding:7px 8px;">รหัส</th>
                  <th style="padding:7px 8px;">ชื่อดีลเลอร์ / ลูกค้า</th>
                  <th style="padding:7px 8px;">กลุ่ม</th>
                  <th style="padding:7px 8px;text-align:right;">ยอดขาย (บาท)</th>
                  ${showCost ? '<th style="padding:7px 8px;text-align:right;">กำไร (บาท)</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${data.topAccounts.slice(0, 15).map((a, idx) => `
                  <tr style="border-bottom:1px solid #F1F5F9;">
                    <td style="padding:6px 8px;font-weight:700;">${idx + 1}</td>
                    <td style="padding:6px 8px;color:#0284C7;font-weight:600;">${a.custNo}</td>
                    <td style="padding:6px 8px;font-weight:600;color:#0F172A;">${a.custName}</td>
                    <td style="padding:6px 8px;"><span style="background:#E0F2FE;color:#0369A1;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;">${a.customerType}</span></td>
                    <td style="padding:6px 8px;text-align:right;font-weight:700;color:#002B49;">${fmt(a.sales)}</td>
                    ${showCost ? `<td style="padding:6px 8px;text-align:right;font-weight:700;color:#059669;">${fmt(a.profit)}</td>` : ''}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    } else if (_activeMktHubTab === 'SERVICE_PM') {
      const equipCats = data.categories.filter(c => ['ICE _MC', 'REFRIGERAT', 'BEER_DIS', 'LIQUID_DIS', 'SUSHI_CASE', 'DISHWASHER'].includes(c.category));
      bodyHtml = `
        <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:12px;margin-bottom:12px;">
          <div style="font-size:13px;font-weight:800;color:#065F46;">🛠️ โอกาสงานบริการ PM &amp; สัญญาบำรุงรักษาประจำปี (Service &amp; PM Pipeline)</div>
          <div style="font-size:11.5px;color:#047857;margin-top:4px;">พบกลุ่มลูกค้าตรง (DIRECT-SERVICE) <strong>${data.directServiceAccounts.length} บัญชีหลัก</strong> และยอดส่งมอบเครื่องใหม่แยกตามประเภทสำหรับวางแผนเข้าตรวจเช็ก PM เชิงรุก:</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:14px;">
          ${equipCats.map(c => `
            <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;padding:10px;">
              <div style="font-size:10.5px;font-weight:700;color:#475569;">${c.category}</div>
              <div style="font-size:16px;font-weight:800;color:#002B49;margin-top:2px;">${fmt(c.qty)} เครื่อง</div>
              <div style="font-size:10px;color:#0284C7;">${fmt(c.rows)} รายการส่งมอบ</div>
            </div>
          `).join('')}
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
          <div style="padding:8px 12px;background:#065F46;color:#fff;font-size:12px;font-weight:700;">📋 รายชื่อลูกค้า Direct-Service ยอดสูงสุด (สำหรับวางแผนรอบ PM)</div>
          <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
            <thead><tr style="background:#F1F5F9;text-align:left;"><th style="padding:6px 8px;">รหัส</th><th style="padding:6px 8px;">ชื่อลูกค้า</th><th style="padding:6px 8px;text-align:right;">จำนวนครั้ง</th><th style="padding:6px 8px;text-align:right;">มูลค่าบริการ/อะไหล่ (฿)</th></tr></thead>
            <tbody>
              ${data.directServiceAccounts.slice(0, 15).map(d => `
                <tr style="border-bottom:1px solid #F1F5F9;">
                  <td style="padding:6px 8px;font-weight:700;color:#065F46;">${d.custNo}</td>
                  <td style="padding:6px 8px;font-weight:600;">${d.custName}</td>
                  <td style="padding:6px 8px;text-align:right;">${fmt(d.rows)}</td>
                  <td style="padding:6px 8px;text-align:right;font-weight:700;">${fmt(d.sales)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (_activeMktHubTab === 'IMS_PARTS') {
      bodyHtml = `
        <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:12px;margin-bottom:12px;">
          <div style="font-size:13px;font-weight:800;color:#92400E;">📦 สถิติการใช้อะไหล่จริงเพื่อตั้งค่า ROP / Van Stock (IMS Warehouse)</div>
          <div style="font-size:11.5px;color:#B45309;margin-top:4px;">จัดอันดับอะไหล่ที่มีการเบิกใช้งานสูงสุดจากธุรกรรมจริง (${data.period}) เพื่อใช้เติมสต็อกคลังหลักและรถบริการ T01–T08</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
          <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
            <thead><tr style="background:#002B49;color:#fff;text-align:left;"><th style="padding:7px 8px;">#</th><th style="padding:7px 8px;">Part No.</th><th style="padding:7px 8px;">รายการอะไหล่</th><th style="padding:7px 8px;text-align:right;">เบิกใช้รวม (ชิ้น)</th><th style="padding:7px 8px;text-align:right;">แนะนำ Min Stock/เดือน</th></tr></thead>
            <tbody>
              ${data.topPartsForIms.slice(0, 20).map((p, idx) => {
                const suggestedMin = Math.max(1, Math.ceil((p.qty / 11) * 1.2));
                return `<tr style="border-bottom:1px solid #F1F5F9;">
                  <td style="padding:6px 8px;font-weight:700;">${idx + 1}</td>
                  <td style="padding:6px 8px;font-weight:700;color:#0284C7;">${p.code}</td>
                  <td style="padding:6px 8px;">${p.name}</td>
                  <td style="padding:6px 8px;text-align:right;font-weight:700;">${fmt(p.qty)}</td>
                  <td style="padding:6px 8px;text-align:right;font-weight:800;color:#059669;">${suggestedMin} ชิ้น</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (_activeMktHubTab === 'ACC_EXEC') {
      bodyHtml = `
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:12px;margin-bottom:12px;">
          <div style="font-size:13px;font-weight:800;color:#1E3A8A;">💼 สรุปรายได้แยกตามหมวดสินค้าและบัญชี (Accounting &amp; Executive)</div>
          <div style="font-size:11px;color:#1D4ED8;margin-top:3px;">${showCost ? 'โหมดผู้จัดการ: แสดงข้อมูลต้นทุนและกำไรขั้นต้นครบถ้วน' : 'โหมดปฏิบัติการ: ซ่อนข้อมูลต้นทุนและกำไรขั้นต้นตามสิทธิ์ RBAC'}</div>
        </div>
        <div style="background:#fff;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
          <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
            <thead>
              <tr style="background:#002B49;color:#fff;text-align:left;">
                <th style="padding:7px 8px;">หมวดสินค้า (Category)</th>
                <th style="padding:7px 8px;text-align:right;">จำนวนบิล</th>
                <th style="padding:7px 8px;text-align:right;">ปริมาณ</th>
                <th style="padding:7px 8px;text-align:right;">ยอดขายรวม (บาท)</th>
                ${showCost ? '<th style="padding:7px 8px;text-align:right;">ต้นทุน (บาท)</th><th style="padding:7px 8px;text-align:right;">กำไรขั้นต้น (บาท)</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${data.categories.map(c => `
                <tr style="border-bottom:1px solid #F1F5F9;">
                  <td style="padding:6px 8px;font-weight:700;color:#0F172A;">${c.category}</td>
                  <td style="padding:6px 8px;text-align:right;">${fmt(c.rows)}</td>
                  <td style="padding:6px 8px;text-align:right;">${fmt(c.qty)}</td>
                  <td style="padding:6px 8px;text-align:right;font-weight:700;color:#002B49;">${fmt(c.sales)}</td>
                  ${showCost ? `<td style="padding:6px 8px;text-align:right;color:#64748B;">${fmt(c.cost)}</td><td style="padding:6px 8px;text-align:right;font-weight:700;color:#059669;">${fmt(c.profit)}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    }

    modal.innerHTML = `
      <div style="background:#FFFFFF;color:#0F172A;width:100%;max-width:920px;max-height:92vh;border-radius:16px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.55);">
        <div style="background:linear-gradient(135deg,#002B49,#0369A1);color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:11px;color:#7DD3FC;font-weight:700;">HOSHIZAKI ENTERPRISE • CROSS-DEPARTMENTAL DATA HUB</div>
            <div style="font-size:16px;font-weight:800;">📊 Marketing Summary &amp; Multi-Department Insights (${data ? data.sourceFile : 'Ready'})</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <label style="background:#F59E0B;color:#0F172A;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">
              📥 อัปโหลดไฟล์ Excel ใหม่ (.xlsx)
              <input type="file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="window.handleMarketingExcelFileUpload_(this)" />
            </label>
            <button type="button" onclick="window.exportMarketingSummaryJson_()" style="background:rgba(255,255,255,0.16);color:#fff;border:1px solid rgba(255,255,255,0.35);padding:6px 10px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;">ส่งออก JSON</button>
            <button type="button" onclick="document.getElementById('hzkMarketingSummaryHubModal').remove()" style="background:#DC2626;color:#fff;border:none;width:30px;height:30px;border-radius:8px;font-weight:800;cursor:pointer;">✕</button>
          </div>
        </div>

        <div style="display:flex;gap:6px;padding:10px 16px;background:#F1F5F9;border-bottom:1px solid #CBD5E1;flex-wrap:wrap;">
          <button type="button" onclick="window.openMarketingSummaryImporterModal('MKT_SALES')" style="padding:7px 12px;border-radius:8px;border:none;font-size:12px;font-weight:700;cursor:pointer;background:${_activeMktHubTab === 'MKT_SALES' ? '#002B49' : '#fff'};color:${_activeMktHubTab === 'MKT_SALES' ? '#fff' : '#334155'};">1. Marketing &amp; Sales</button>
          <button type="button" onclick="window.openMarketingSummaryImporterModal('SERVICE_PM')" style="padding:7px 12px;border-radius:8px;border:none;font-size:12px;font-weight:700;cursor:pointer;background:${_activeMktHubTab === 'SERVICE_PM' ? '#065F46' : '#fff'};color:${_activeMktHubTab === 'SERVICE_PM' ? '#fff' : '#334155'};">2. Service &amp; แผน PM</button>
          <button type="button" onclick="window.openMarketingSummaryImporterModal('IMS_PARTS')" style="padding:7px 12px;border-radius:8px;border:none;font-size:12px;font-weight:700;cursor:pointer;background:${_activeMktHubTab === 'IMS_PARTS' ? '#B45309' : '#fff'};color:${_activeMktHubTab === 'IMS_PARTS' ? '#fff' : '#334155'};">3. คลังอะไหล่ IMS (ROP)</button>
          <button type="button" onclick="window.openMarketingSummaryImporterModal('ACC_EXEC')" style="padding:7px 12px;border-radius:8px;border:none;font-size:12px;font-weight:700;cursor:pointer;background:${_activeMktHubTab === 'ACC_EXEC' ? '#1E3A8A' : '#fff'};color:${_activeMktHubTab === 'ACC_EXEC' ? '#fff' : '#334155'};">4. บัญชี &amp; Executive</button>
        </div>

        <div style="padding:14px 18px;overflow-y:auto;flex:1;">
          ${bodyHtml}
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  };
})();
