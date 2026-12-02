/**
 * ============================================================================
 * HOSHIZAKI (THAILAND) - 360° INTERACTIVE SPEC & DRAWING VIEWER ADDON (V.1199)
 * Syncs with sales_crm_master_db_y2026.json, live_stock_snapshot_y2026.json,
 * and Google Apps Script ?action=specFullScreen&model=...
 * ============================================================================
 */
(function () {
  'use strict';

  const GAS_SPEC_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycby_coDZUVdP0Cc5dwsY5SMuIHngvnPlRUddmsCsahTkgyKmBmpOIgB551ym8fu1W6Ix/exec';

  const MODEL_HOOKUP_PRESETS = {
    'DCM-120KE': {
      category: 'Cubelet Ice & Water Dispenser',
      dimensions: 'W: 350 × D: 585 × H: 815 mm',
      clearance: 'ซ้าย/ขวา 150 mm | หลัง 150 mm | บน 300 mm',
      waterInlet: '1/2" NPT Female (0.05–0.8 MPa)',
      drainOutlet: '3/4" FPT Female',
      powerSpec: '1 Phase 220-240V 50Hz | 0.40 kW (3.2A)',
      capacity: '125 kg / 24h',
      storage: '4.0 kg',
      refrigerant: 'R134a (0.21 kg)',
      weight: '57 kg (Gross 66 kg)'
    },
    'IM-130NE': {
      category: 'Cube Ice Maker (Self-Contained)',
      dimensions: 'W: 704 × D: 506 × H: 1,200 mm',
      clearance: 'ซ้าย/ขวา 150 mm | หลัง 150 mm | บน 300 mm',
      waterInlet: 'G 1/2" Male (0.07–0.78 MPa)',
      drainOutlet: 'R 3/4" Male',
      powerSpec: '1 Phase 220-240V 50Hz | 0.65 kW (4.3A)',
      capacity: '115–130 kg / 24h',
      storage: '50 kg',
      refrigerant: 'R404A / R290',
      weight: '76 kg (Gross 86 kg)'
    },
    'RT-158MA-S-ML': {
      category: 'Commercial Undercounter Refrigerator',
      dimensions: 'W: 1,500 × D: 750 × H: 800 mm',
      clearance: 'ซ้าย 100 mm | หลัง 50 mm',
      waterInlet: 'ไม่ต้องต่อท่อน้ำเข้า (Auto Evaporation)',
      drainOutlet: 'ถาดระเหยน้ำอัตโนมัติ',
      powerSpec: '1 Phase 220-240V 50Hz | 0.24 kW (1.8A)',
      capacity: 'Temp: -2°C ถึง +12°C',
      storage: '412 Liters (2 ประตู)',
      refrigerant: 'R134a / R290',
      weight: '92 kg'
    },
    'HF-128MA-S': {
      category: 'Commercial Upright Freezer (4-Door)',
      dimensions: 'W: 1,200 × D: 800 × H: 2,050 mm',
      clearance: 'บน 300 mm | หลัง 100 mm',
      waterInlet: 'ไม่ต้องต่อท่อน้ำเข้า',
      drainOutlet: 'ท่อน้ำทิ้งละลายน้ำแข็ง 1/2"',
      powerSpec: '1 Phase 220-240V 50Hz | 0.58 kW (3.6A)',
      capacity: 'Temp: -23°C ถึง -7°C',
      storage: '1,033 Liters (4 ประตู)',
      refrigerant: 'R404A / R290',
      weight: '158 kg'
    },
    'HNC-180BE-R-B': {
      category: 'Refrigerated Sushi Display Case',
      dimensions: 'W: 1,800 × D: 345 × H: 270 mm',
      clearance: 'ขวา 150 mm | หลัง 100 mm',
      waterInlet: 'ไม่ต้องต่อท่อน้ำเข้า',
      drainOutlet: 'ท่อระบายน้ำทิ้ง Ø 12 mm',
      powerSpec: '1 Phase 220-240V 50Hz | 0.17 kW (1.4A)',
      capacity: 'Temp: +4°C ถึง +5°C',
      storage: '72 Liters (กระจกโค้ง)',
      refrigerant: 'R134a / R600a',
      weight: '42 kg'
    },
    'JW-400FUF': {
      category: 'Undercounter Commercial Dishwasher',
      dimensions: 'W: 600 × D: 600 × H: 850 mm',
      clearance: 'ซ้าย/ขวา 50 mm | หลัง 100 mm',
      waterInlet: 'G 3/4" Male (0.1–0.5 MPa)',
      drainOutlet: 'สายยางน้ำทิ้ง Ø 28 mm (มีปั๊มเดรน)',
      powerSpec: '1 Phase 220-240V 50Hz | 3.45 kW (16A)',
      capacity: '40 Racks / Hour',
      storage: 'Rack 500 × 500 mm',
      refrigerant: 'Rinse Booster 82°C',
      weight: '62 kg'
    }
  };

  function resolveModelSpecData_(modelCode) {
    const clean = String(modelCode || '').trim().toUpperCase() || 'DCM-120KE';
    let base = MODEL_HOOKUP_PRESETS[clean] ? Object.assign({}, MODEL_HOOKUP_PRESETS[clean]) : null;

    // Search loaded master DB in window if available (331 models)
    const masterList = (window.HZK_SALES_CRM_MASTER_DB && window.HZK_SALES_CRM_MASTER_DB.products) ||
      window.BUILTIN_PRODUCT_CATALOG || [];
    let dbMatch = null;
    if (Array.isArray(masterList)) {
      dbMatch = masterList.find(p => String(p.model || p.code || '').trim().toUpperCase() === clean);
    }

    if (!base) {
      const isFridge = /^(RT|HF|HR|FT|HNC|RTM|RFT|DBF)/i.test(clean);
      const isDish = /^JW/i.test(clean);
      base = {
        category: (dbMatch && (dbMatch.category || dbMatch.name)) || (isFridge ? 'HOSHIZAKI Commercial Refrigeration' : (isDish ? 'HOSHIZAKI Commercial Dishwasher' : 'HOSHIZAKI Commercial Ice Machine')),
        dimensions: (dbMatch && dbMatch.dimensions) ? dbMatch.dimensions : 'ตรวจสอบตามแบบแปลน Drawing',
        clearance: 'ซ้าย/ขวา 150 mm | หลัง 150 mm | บน 300 mm',
        waterInlet: isFridge ? 'ไม่ต้องต่อท่อน้ำเข้า (Auto Evaporation)' : '1/2" NPT / G 1/2" Male',
        drainOutlet: isFridge ? 'ถาดระเหยน้ำอัตโนมัติ' : '3/4" FPT / R 3/4" Male',
        powerSpec: (dbMatch && dbMatch.power) || '1 Phase 220-240V 50Hz',
        capacity: (dbMatch && dbMatch.capacity) || 'ตาม Spec Sheet ฉบับเต็ม',
        storage: (dbMatch && dbMatch.storage) || 'ตามรุ่นมาตรฐาน',
        refrigerant: (dbMatch && dbMatch.refrigerant) || 'R134a / R290 / R404A',
        weight: (dbMatch && dbMatch.weight) || 'ดูใน Spec Sheet'
      };
    } else if (dbMatch && dbMatch.dimensions) {
      base.dimensions = dbMatch.dimensions;
    }

    base.model = clean;
    return base;
  }

  window.openInteractive360SpecModal = function (modelInput, initialTab) {
    const activeInputEl = document.getElementById('eqModel') || document.getElementById('qtQuickModelInput');
    const chosenModel = String(modelInput || (activeInputEl && activeInputEl.value) || 'DCM-120KE').trim().toUpperCase();
    const spec = resolveModelSpecData_(chosenModel);
    const fullScreenUrl = `${GAS_SPEC_WEB_APP_URL}?action=specFullScreen&tab=sheet&model=${encodeURIComponent(spec.model)}`;

    let modal = document.getElementById('hzk360SpecViewerModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'hzk360SpecViewerModal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(2,8,23,0.86);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;';

    modal.innerHTML = `
      <div style="background:#0A192F;color:#F8FAFC;width:100%;max-width:760px;max-height:92vh;border-radius:16px;border:1px solid #1E3A5F;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
        <div style="padding:14px 18px;background:linear-gradient(135deg,#002B5B,#0F2537);border-bottom:1px solid #1E3A5F;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <div style="font-size:11px;color:#38BDF8;font-weight:700;letter-spacing:0.5px;">🔄 HOSHIZAKI 360° INTERACTIVE SPEC & DRAWINGS</div>
            <div style="font-size:16px;font-weight:800;color:#FFFFFF;margin-top:2px;">MODEL: ${spec.model} <span style="font-size:12px;font-weight:500;color:#94A3B8;">(${spec.category})</span></div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <input id="hzk360ModelSearchInput" type="text" value="${spec.model}" placeholder="พิมพ์รุ่น เช่น IM-130NE" style="background:#16324A;border:1px solid #38BDF8;color:#fff;padding:6px 10px;border-radius:8px;font-size:12px;width:140px;text-transform:uppercase;" />
            <button type="button" onclick="window.openInteractive360SpecModal(document.getElementById('hzk360ModelSearchInput').value)" style="background:#0284C7;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">ค้นหารุ่น</button>
            <button type="button" onclick="document.getElementById('hzk360SpecViewerModal').remove()" style="background:#334155;color:#fff;border:none;width:30px;height:30px;border-radius:8px;font-weight:700;cursor:pointer;">✕</button>
          </div>
        </div>

        <div style="padding:14px 18px;overflow-y:auto;flex:1;">
          <div style="background:radial-gradient(circle at center,#13314A 0%,#081421 100%);border:1px solid #1E3A5F;border-radius:12px;padding:14px;text-align:center;position:relative;">
            <span id="hzk360AngleBadge" style="position:absolute;top:10px;right:12px;background:rgba(2,132,199,0.25);border:1px solid #38BDF8;color:#38BDF8;font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;">มุมมอง: 0° (Front)</span>
            <svg viewBox="0 0 360 220" width="100%" style="max-height:205px;">
              <ellipse cx="180" cy="196" rx="110" ry="13" fill="none" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.7"/>
              <g id="hzk360UnitBody">
                <rect x="122" y="24" width="116" height="162" rx="9" fill="#94A3B8" stroke="#E2E8F0" stroke-width="2"/>
                <rect x="134" y="36" width="92" height="26" rx="4" fill="#0F172A"/>
                <text x="180" y="53" font-size="9" fill="#38BDF8" text-anchor="middle" font-weight="bold">HOSHIZAKI</text>
                <rect id="hzk360FrontBox" x="140" y="74" width="80" height="62" rx="5" fill="#0A192F" stroke="#38BDF8" stroke-width="1.5"/>
                <g id="hzk360BackPorts" opacity="0">
                  <circle cx="215" cy="116" r="6" fill="#38BDF8"/><text x="226" y="119" font-size="9" fill="#38BDF8" font-weight="bold">Water In</text>
                  <circle cx="215" cy="142" r="6" fill="#34D399"/><text x="226" y="145" font-size="9" fill="#34D399" font-weight="bold">Drain Out</text>
                  <circle cx="215" cy="166" r="6" fill="#FDE047"/><text x="226" y="169" font-size="9" fill="#FDE047" font-weight="bold">Power</text>
                </g>
              </g>
              <text x="180" y="214" font-size="11" fill="#38BDF8" text-anchor="middle" font-weight="bold">📐 ${spec.dimensions}</text>
            </svg>
            <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
              <span style="font-size:11px;color:#94A3B8;">0°</span>
              <input id="hzk360RangeSlider" type="range" min="0" max="360" value="0" style="flex:1;accent-color:#38BDF8;" oninput="window.rotateHzk360Unit_(this.value)" />
              <span style="font-size:11px;color:#94A3B8;">360°</span>
            </div>
            <div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap;">
              <button type="button" onclick="window.rotateHzk360Unit_(0,true)" style="background:#16324A;color:#E2E8F0;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;">Front (0°)</button>
              <button type="button" onclick="window.rotateHzk360Unit_(90,true)" style="background:#16324A;color:#E2E8F0;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;">Side (90°)</button>
              <button type="button" onclick="window.rotateHzk360Unit_(180,true)" style="background:#16324A;color:#E2E8F0;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;">Back Hookups (180°)</button>
              <button type="button" onclick="window.rotateHzk360Unit_(270,true)" style="background:#16324A;color:#E2E8F0;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;">Side (270°)</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:12px;">
            <div style="background:#0F2537;border:1px solid #1E3A5F;border-radius:10px;padding:12px;">
              <div style="font-size:12px;font-weight:700;color:#34D399;margin-bottom:6px;">🔌 สเปกจุดเชื่อมต่อหน้างาน (Hookups)</div>
              <div style="font-size:12px;line-height:1.6;color:#E2E8F0;">
                • <strong>ขนาด (W×D×H):</strong> ${spec.dimensions}<br/>
                • <strong>ระยะเว้นระบายอากาศ:</strong> ${spec.clearance}<br/>
                • <strong>ท่อน้ำเข้า:</strong> ${spec.waterInlet}<br/>
                • <strong>ท่อน้ำทิ้ง:</strong> ${spec.drainOutlet}<br/>
                • <strong>ระบบไฟฟ้า:</strong> ${spec.powerSpec}
              </div>
            </div>
            <div style="background:#0F2537;border:1px solid #1E3A5F;border-radius:10px;padding:12px;">
              <div style="font-size:12px;font-weight:700;color:#38BDF8;margin-bottom:6px;">📊 สเปกโดยรวม (General Specifications)</div>
              <div style="font-size:12px;line-height:1.6;color:#E2E8F0;">
                • <strong>กำลังผลิต/ช่วงเย็น:</strong> ${spec.capacity}<br/>
                • <strong>ความจุถัง/ตู้:</strong> ${spec.storage}<br/>
                • <strong>สารทำความเย็น:</strong> ${spec.refrigerant}<br/>
                • <strong>น้ำหนักเครื่อง:</strong> ${spec.weight}<br/>• <strong>ข้อมูลราคา:</strong> <span style="color:#FDE047;">ติดต่อพนักงานฝ่ายขายโดยตรงเท่านั้น</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Sticky Bottom Action Bar -->
        <div style="padding:12px 16px;background:#07131E;border-top:1px solid #1E3A5F;display:flex;gap:8px;flex-wrap:wrap;">
          <a href="${fullScreenUrl}" target="_blank" style="flex:1;min-width:150px;background:#0D9488;color:#fff;padding:10px 12px;border-radius:8px;font-weight:700;font-size:12px;text-align:center;text-decoration:none;">📄 เปิดไฟล์ Spec Sheet เต็มหน้า</a>
          <button type="button" onclick="window.copySpecShareLink_('${spec.model}')" style="flex:1;min-width:140px;background:#0284C7;color:#fff;border:none;padding:10px 12px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">🔗 คัดลอกลิงก์ส่งลูกค้า/เซลล์</button>
          <button type="button" onclick="window.applySpecModelToJobOrQuote_('${spec.model}')" style="flex:1;min-width:140px;background:#1B8754;color:#fff;border:none;padding:10px 12px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">✅ ดึงรุ่นลงใบงาน / ใบเสนอราคา</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  };

  window.rotateHzk360Unit_ = function (degVal, syncSlider) {
    const deg = Number(degVal) || 0;
    if (syncSlider) {
      const sl = document.getElementById('hzk360RangeSlider');
      if (sl) sl.value = deg;
    }
    const rad = deg * Math.PI / 180;
    const scaleX = Math.max(0.45, Math.abs(Math.cos(rad)));
    const body = document.getElementById('hzk360UnitBody');
    if (body) {
      body.setAttribute('transform', 'translate(' + (180 * (1 - scaleX)) + ',0) scale(' + scaleX + ',1)');
    }
    const isBack = (deg > 110 && deg < 250);
    const fb = document.getElementById('hzk360FrontBox');
    const bp = document.getElementById('hzk360BackPorts');
    if (fb) fb.setAttribute('opacity', isBack ? '0.15' : '1');
    if (bp) bp.setAttribute('opacity', isBack ? '1' : '0');
    const badge = document.getElementById('hzk360AngleBadge');
    if (badge) {
      let side = 'Front';
      if (deg >= 45 && deg < 135) side = 'Right Side';
      else if (deg >= 135 && deg < 225) side = 'Back (Utility Hookups)';
      else if (deg >= 225 && deg < 315) side = 'Left Side';
      badge.textContent = 'มุมมอง: ' + deg + '° (' + side + ')';
    }
  };

  window.copySpecShareLink_ = function (modelCode) {
    const url = `${GAS_SPEC_WEB_APP_URL}?action=specFullScreen&tab=360&model=${encodeURIComponent(modelCode)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url);
    }
    alert('คัดลอกลิงก์ 360° Spec & Full-Screen Sheet สำหรับรุ่น ' + modelCode + ' เรียบร้อยแล้ว:\n' + url);
  };

  window.applySpecModelToJobOrQuote_ = function (modelCode) {
    const eqModel = document.getElementById('eqModel');
    if (eqModel) eqModel.value = modelCode;
    const qtModel = document.getElementById('qtQuickModelInput');
    if (qtModel) qtModel.value = modelCode;
    const modal = document.getElementById('hzk360SpecViewerModal');
    if (modal) modal.remove();
  };
})();
