/**
 * HOSHIZAKI (THAILAND) - Enterprise V.1198 Unified Extension
 * 1. Unified Serial Number 360° Cross-Department Hub (Sales, Service, Spare Parts/IMS, Quotations)
 * 2. Automatic Job Report -> Quotation Context Bridge (Zero re-typing of S/N, Model, Customer, Parts)
 * 3. Two-Tier Department & Personal UI Customizer + Admin Live View-As Switcher
 */
(function () {
  if (window.__HZK_V1198_UNIFIED_SN360_INSTALLED__) return;
  window.__HZK_V1198_UNIFIED_SN360_INSTALLED__ = true;

  // =========================================================================
  // PART 1: UNIFIED SERIAL NUMBER 360° AGGREGATOR (ข้ามทุกแผนกในหมายเลขเดียว)
  // =========================================================================
  window.getUnifiedSerial360Record = function (rawSn) {
    const sn = String(rawSn || '').trim().toUpperCase();
    const result = {
      serial: sn,
      found: false,
      model: '',
      productType: '',
      salesRecords: [],
      serviceJobs: [],
      quotations: [],
      partsHistory: [],
      custodians: [],
      primaryCustomer: '',
      primaryContact: '',
      primaryAddress: ''
    };
    if (!sn) return result;

    const custodianSet = new Map();
    const addCustodian = (name, role, contact, address) => {
      const cleanName = String(name || '').trim();
      if (!cleanName || cleanName === '-') return;
      const key = cleanName.toUpperCase();
      if (!custodianSet.has(key)) {
        custodianSet.set(key, { name: cleanName, role: role || 'ลูกค้า', contact: contact || '', address: address || '' });
      } else {
        const existing = custodianSet.get(key);
        if (!existing.contact && contact) existing.contact = contact;
        if (!existing.address && address) existing.address = address;
      }
    };

    // 1. ค้นหาจากฐานข้อมูลการขาย (BUILTIN_SERIAL_ROWS + localStorage updates)
    try {
      const customUpdates = JSON.parse(localStorage.getItem('hoshizaki_serial_updates') || '[]');
      customUpdates.forEach(u => {
        if (!u.deleted && String(u.serial || '').trim().toUpperCase() === sn) {
          result.found = true;
          result.model = result.model || u.model || '';
          result.productType = result.productType || u.productType || '';
          result.salesRecords.push({
            date: u.dateOut || '-',
            invoiceNo: u.invoiceNo || '-',
            poNo: u.poNo || '-',
            customer: u.customer || '-',
            model: u.model || '-'
          });
          addCustodian(u.customer, 'ผู้ซื้อ / ดีลเลอร์ตามทะเบียนขาย', u.contact || '', u.address || '');
        }
      });

      if (typeof BUILTIN_SERIAL_ROWS !== 'undefined' && Array.isArray(BUILTIN_SERIAL_ROWS)) {
        BUILTIN_SERIAL_ROWS.forEach(r => {
          if (String(r[0] || '').trim().toUpperCase() === sn) {
            result.found = true;
            result.model = result.model || r[2] || '';
            result.productType = result.productType || r[1] || '';
            result.salesRecords.push({
              date: r[3] || '-',
              invoiceNo: r[4] || '-',
              poNo: r[6] || '-',
              customer: r[5] || '-',
              model: r[2] || '-'
            });
            addCustodian(r[5], 'ผู้ซื้อ / ดีลเลอร์ตามทะเบียนขาย', '', '');
          }
        });
      }
    } catch (e) {}

    // 2. ค้นหาจากประวัติงานบริการ & ประวัติเก่า 4-5 ปี (Service Jobs + Legacy Archive)
    try {
      const jobs = typeof getJobHistorySync === 'function'
        ? getJobHistorySync()
        : JSON.parse(localStorage.getItem('hoshizaki_job_history') || '[]');
      const legacy = JSON.parse(localStorage.getItem('hoshizaki_legacy_service_history') || '[]');
      [...jobs, ...legacy].forEach(j => {
        if (String(j.serial || '').trim().toUpperCase() === sn) {
          result.found = true;
          result.model = result.model || j.model || '';
          const partsList = Array.isArray(j.parts) ? j.parts.filter(p => p && (p.desc || p.partNo)) : [];
          result.serviceJobs.push({
            jobNo: j.jobNo || j.id || '-',
            date: j.date || '-',
            status: j.jobStatus || 'Completed',
            tech: j.responsibleTech || (Array.isArray(j.selectedTechs) ? j.selectedTechs.join(', ') : '-'),
            customer: j.store || '-',
            symptom: j.symptom || '-',
            action: j.action || '-',
            parts: partsList
          });
          addCustodian(j.store, 'สถานที่ติดตั้ง / ผู้แจ้งซ่อม', j.contact || '', j.address || '');
          if (j.dealer) addCustodian(j.dealer, 'ดีลเลอร์ผู้ดูแล', '', '');

          partsList.forEach(p => {
            result.partsHistory.push({
              date: j.date || '-',
              refDoc: j.jobNo || '-',
              source: 'ใบงานบริการ (Job Report)',
              partDesc: p.desc || p.partNo || '-',
              qty: Number(p.qty || 1),
              unitPrice: Number(p.price || p.unitPrice || 0)
            });
          });
        }
      });
    } catch (e2) {}

    // 3. ค้นหาจากประวัติใบเสนอราคาทั้งหมด (Saved Quotations + Archive 4,000+ ฉบับ)
    try {
      const savedQts = JSON.parse(localStorage.getItem('hoshizaki_saved_quotations') || '[]');
      const archiveQts = Array.isArray(window.HOSHIZAKI_QUOTATION_ARCHIVE) ? window.HOSHIZAKI_QUOTATION_ARCHIVE : [];
      [...savedQts, ...archiveQts].forEach(q => {
        const qSn = String(q.serial || q.sn || '').trim().toUpperCase();
        const rawText = JSON.stringify(q).toUpperCase();
        if (qSn === sn || (sn.length >= 5 && rawText.includes(sn))) {
          result.found = true;
          result.model = result.model || q.model || '';
          const qItems = Array.isArray(q.items) ? q.items : [];
          result.quotations.push({
            offerNo: q.offerNo || q.qtNo || '-',
            date: q.date || '-',
            customer: q.customer || q.customerName || '-',
            total: Number(q.grandTotal || q.total || 0),
            status: q.status || 'Issued',
            items: qItems
          });
          addCustodian(q.customer || q.customerName, 'ผู้รับใบเสนอราคา', q.contact || '', q.address || '');

          qItems.forEach(it => {
            if (it && (it.desc || it.partNo)) {
              result.partsHistory.push({
                date: q.date || '-',
                refDoc: q.offerNo || q.qtNo || '-',
                source: 'ใบเสนอราคา (Quotation)',
                partDesc: (it.partNo ? it.partNo + ' - ' : '') + (it.desc || ''),
                qty: Number(it.qty || 1),
                unitPrice: Number(it.unitPrice || 0)
              });
            }
          });
        }
      });
    } catch (e3) {}

    result.custodians = Array.from(custodianSet.values());
    if (result.custodians.length > 0) {
      result.primaryCustomer = result.custodians[0].name;
      result.primaryContact = result.custodians[0].contact;
      result.primaryAddress = result.custodians[0].address;
    }
    return result;
  };

  // =========================================================================
  // PART 2: เชื่อมข้อมูล JOB REPORT -> ใบเสนอราคาอัตโนมัติ
  // =========================================================================
  function syncCurrentJobToQuotationModal_() {
    const jobSerial = (document.getElementById('eqSerial')?.value || '').trim().toUpperCase();
    const jobModel = (document.getElementById('eqModel')?.value || '').trim();
    const jobStore = (document.getElementById('custStore')?.value || '').trim();
    const jobContact = (document.getElementById('custContact')?.value || '').trim();
    const jobAddress = (document.getElementById('custAddress')?.value || '').trim();

    if (!jobSerial && !jobStore && !jobModel) return;

    const snEl = document.getElementById('qtQuickSnInput');
    const custEl = document.getElementById('qtQuickCustInput');
    const modelEl = document.getElementById('qtQuickModelInput');
    const contactEl = document.getElementById('qtQuickContactInput');
    const addrEl = document.getElementById('qtQuickAddressInput');

    if (snEl && jobSerial) snEl.value = jobSerial;
    if (custEl && jobStore) custEl.value = jobStore;
    if (modelEl && jobModel) modelEl.value = jobModel;
    if (contactEl && jobContact) contactEl.value = jobContact;
    if (addrEl && jobAddress) addrEl.value = jobAddress;

    if (window.HZK_STANDALONE_QT_STATE) {
      window.HZK_STANDALONE_QT_STATE.isStandaloneMode = false;
      window.HZK_STANDALONE_QT_STATE.serial = jobSerial;
      window.HZK_STANDALONE_QT_STATE.customer = jobStore;
      window.HZK_STANDALONE_QT_STATE.model = jobModel;
      window.HZK_STANDALONE_QT_STATE.contact = jobContact;
      window.HZK_STANDALONE_QT_STATE.address = jobAddress;
    }

    if (jobSerial) {
      const rec360 = window.getUnifiedSerial360Record(jobSerial);
      renderMultiCustodianSelector_(rec360);
    }

    if (typeof renderReceiptDocument === 'function') renderReceiptDocument();
  }

  function renderMultiCustodianSelector_(rec360) {
    const bar = document.getElementById('qtMultiCustodianOptionBar');
    const sel = document.getElementById('qtMultiCustodianSelect');
    if (!bar || !sel) return;
    if (rec360 && rec360.custodians.length > 1) {
      sel.innerHTML = rec360.custodians.map((c, idx) =>
        `<option value="${idx}">${c.name} [${c.role}]</option>`
      ).join('');
      sel._custodianList = rec360.custodians;
      bar.classList.remove('hidden');
    } else {
      bar.classList.add('hidden');
    }
  }

  const origGenerateReceiptModal = window.generateReceiptModal;
  if (typeof origGenerateReceiptModal === 'function') {
    window.generateReceiptModal = function (openNewTabDirectly) {
      origGenerateReceiptModal.apply(this, arguments);
      setTimeout(syncCurrentJobToQuotationModal_, 60);
    };
  }

  window.autoFillQuotationFromSystemSn = function () {
    const sn = (document.getElementById('qtQuickSnInput')?.value || document.getElementById('eqSerial')?.value || '').trim().toUpperCase();
    if (!sn) {
      if (typeof showToast === 'function') showToast('⚠️ กรุณาระบุ Serial Number (S/N) ก่อนกดดึงข้อมูลครับ');
      return;
    }
    const rec = window.getUnifiedSerial360Record(sn);
    if (!rec.found) {
      if (typeof showToast === 'function') showToast('ไม่พบข้อมูล S/N: ' + sn + ' ในฐานข้อมูล (สามารถพิมพ์ข้อมูลใหม่ได้ทันที)');
      return;
    }

    if (window.HZK_STANDALONE_QT_STATE) {
      window.HZK_STANDALONE_QT_STATE.isStandaloneMode = true;
      window.HZK_STANDALONE_QT_STATE.serial = sn;
      window.HZK_STANDALONE_QT_STATE.customer = rec.primaryCustomer;
      window.HZK_STANDALONE_QT_STATE.model = rec.model;
      window.HZK_STANDALONE_QT_STATE.contact = rec.primaryContact;
      window.HZK_STANDALONE_QT_STATE.address = rec.primaryAddress;
    }

    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('qtQuickSnInput', sn);
    setVal('qtQuickCustInput', rec.primaryCustomer);
    setVal('qtQuickModelInput', rec.model);
    setVal('qtQuickContactInput', rec.primaryContact);
    setVal('qtQuickAddressInput', rec.primaryAddress);

    renderMultiCustodianSelector_(rec);
    if (typeof renderReceiptDocument === 'function') renderReceiptDocument();

    const summaryMsg = `✅ S/N ${sn} (${rec.model || '-'}): พบประวัติขาย ${rec.salesRecords.length} | ซ่อม ${rec.serviceJobs.length} | ใบเสนอราคา ${rec.quotations.length} | อะไหล่ ${rec.partsHistory.length} รายการ`;
    if (typeof showToast === 'function') showToast(summaryMsg);
  };

  // =========================================================================
  // PART 3: หน้าต่างดูข้อมูล S/N 360° ทุกแผนก (ขาย · ซ่อม · อะไหล่ · ใบเสนอราคา)
  // =========================================================================
  window.openUnifiedSerial360HubModal = function (presetSn) {
    const sn = String(presetSn || document.getElementById('eqSerial')?.value || document.getElementById('qtQuickSnInput')?.value || '').trim().toUpperCase();
    let modal = document.getElementById('hzkUnifiedSn360Modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hzkUnifiedSn360Modal';
      modal.className = 'no-print fixed inset-0 bg-black/75 backdrop-blur-sm z-[130] flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
      modal.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl max-w-5xl w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92vh] flex flex-col border border-sky-200">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h2 class="text-base sm:text-lg font-extrabold text-[#002B49] flex items-center gap-2">
                <i class="fa-solid fa-barcode text-[#00A3E0]"></i>
                <span>ศูนย์ข้อมูล Serial Number 360° เชื่อมโยงทุกแผนก</span>
              </h2>
              <p class="text-xs text-slate-500">ตรวจสอบประวัติการขาย · ประวัติการซ่อม · รายการเบิก/สั่งซื้ออะไหล่ · ใบเสนอราคาตรวจเช็ก ในหมายเลขเดียว</p>
            </div>
            <button type="button" onclick="document.getElementById('hzkUnifiedSn360Modal').classList.add('hidden')" class="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-extrabold">ปิดหน้าต่าง</button>
          </div>
          <div class="flex flex-wrap gap-2">
            <input type="text" id="sn360HubSearchInput" list="hoshizakiSerialsList" placeholder="พิมพ์หรือสแกน Serial Number..." class="flex-1 min-w-[200px] border-2 border-sky-300 rounded-xl px-3 py-2 text-sm font-mono font-bold uppercase text-[#002B49]">
            <button type="button" onclick="renderUnifiedSerial360HubBody_(document.getElementById('sn360HubSearchInput').value)" class="bg-[#002B49] hover:bg-[#0082C8] text-white font-bold px-4 py-2 rounded-xl text-xs">
              <i class="fa-solid fa-magnifying-glass mr-1"></i> ค้นหาประวัติ 360°
            </button>
            <button type="button" onclick="applySn360ToActiveJobAndQuote_()" class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-sm">
              <i class="fa-solid fa-share-from-square mr-1"></i> นำไปใช้ในใบงาน &amp; ใบเสนอราคาทันที
            </button>
          </div>
          <div id="sn360HubContentArea" class="flex-1 overflow-y-auto space-y-3 text-xs pr-1"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');
    const inp = document.getElementById('sn360HubSearchInput');
    if (inp) inp.value = sn;
    window.renderUnifiedSerial360HubBody_(sn);
  };

  window.renderUnifiedSerial360HubBody_ = function (rawSn) {
    const area = document.getElementById('sn360HubContentArea');
    if (!area) return;
    const rec = window.getUnifiedSerial360Record(rawSn);
    area._currentRec = rec;

    if (!rec.serial) {
      area.innerHTML = `<div class="p-8 text-center text-slate-500 font-semibold">กรุณาระบุหมายเลข Serial Number ด้านบนเพื่อดูประวัติเชื่อมโยงทุกแผนก</div>`;
      return;
    }

    area.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div class="bg-sky-50 border border-sky-200 rounded-xl p-3">
          <div class="text-[11px] text-sky-700 font-bold">ประวัติการขาย / ส่งมอบ</div>
          <div class="text-xl font-black text-[#002B49]">${rec.salesRecords.length} <span class="text-xs font-normal">รายการ</span></div>
        </div>
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3">
          <div class="text-[11px] text-amber-800 font-bold">ประวัติการซ่อม / PM</div>
          <div class="text-xl font-black text-amber-900">${rec.serviceJobs.length} <span class="text-xs font-normal">ครั้ง</span></div>
        </div>
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <div class="text-[11px] text-emerald-800 font-bold">ใบเสนอราคาตรวจเช็ก/ซ่อม</div>
          <div class="text-xl font-black text-emerald-900">${rec.quotations.length} <span class="text-xs font-normal">ฉบับ</span></div>
        </div>
        <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3">
          <div class="text-[11px] text-indigo-800 font-bold">ประวัติสั่งซื้อ/เบิกอะไหล่</div>
          <div class="text-xl font-black text-indigo-900">${rec.partsHistory.length} <span class="text-xs font-normal">รายการ</span></div>
        </div>
      </div>

      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div class="font-extrabold text-[#002B49] mb-1">ข้อมูลเครื่อง &amp; ผู้เกี่ยวข้อง: ${rec.serial} | รุ่น: ${rec.model || '-'}</div>
        <div class="text-slate-700">ลูกค้า/ดีลเลอร์ที่พบในระบบ: <b>${rec.custodians.map(c => `${c.name} (${c.role})`).join(' • ') || '-'}</b></div>
      </div>

      <div class="space-y-2">
        <h3 class="font-extrabold text-[#002B49] border-b pb-1">1. ประวัติการขาย (Sales &amp; Delivery)</h3>
        ${rec.salesRecords.length ? rec.salesRecords.map(s => `
          <div class="p-2.5 rounded-lg border border-sky-200 bg-white flex flex-wrap justify-between gap-2">
            <span><b>วันที่ส่ง:</b> ${s.date} | <b>ลูกค้า/ดีลเลอร์:</b> ${s.customer}</span>
            <span class="font-mono text-sky-800"><b>INV:</b> ${s.invoiceNo} | <b>PO:</b> ${s.poNo}</span>
          </div>
        `).join('') : '<div class="text-slate-400 italic">ไม่พบข้อมูลในทะเบียนขาย</div>'}

        <h3 class="font-extrabold text-[#002B49] border-b pb-1 pt-2">2. ประวัติการซ่อม &amp; ตรวจเช็ก (Service History)</h3>
        ${rec.serviceJobs.length ? rec.serviceJobs.map(j => `
          <div class="p-2.5 rounded-lg border border-amber-200 bg-white space-y-1">
            <div class="flex flex-wrap justify-between font-bold text-amber-950">
              <span>Job: ${j.jobNo} (${j.date}) — ${j.customer}</span>
              <span>ช่าง: ${j.tech} | สถานะ: ${j.status}</span>
            </div>
            <div class="text-slate-600"><b>อาการ:</b> ${j.symptom} | <b>การแก้ไข:</b> ${j.action}</div>
          </div>
        `).join('') : '<div class="text-slate-400 italic">ไม่พบประวัติงานซ่อม</div>'}

        <h3 class="font-extrabold text-[#002B49] border-b pb-1 pt-2">3. ใบเสนอราคาตรวจเช็ก / ซ่อม (Quotations)</h3>
        ${rec.quotations.length ? rec.quotations.map(q => `
          <div class="p-2.5 rounded-lg border border-emerald-200 bg-white flex flex-wrap justify-between gap-2">
            <span><b>เลขที่:</b> ${q.offerNo} (${q.date}) — ${q.customer}</span>
            <span class="font-bold text-emerald-800">ยอดรวม: ${Number(q.total || 0).toLocaleString()} บาท (${q.status})</span>
          </div>
        `).join('') : '<div class="text-slate-400 italic">ไม่พบประวัติใบเสนอราคา</div>'}

        <h3 class="font-extrabold text-[#002B49] border-b pb-1 pt-2">4. รายละเอียดการเบิก / สั่งซื้ออะไหล่ (Spare Parts Log)</h3>
        ${rec.partsHistory.length ? rec.partsHistory.map(p => `
          <div class="p-2 rounded-lg border border-indigo-200 bg-white flex flex-wrap justify-between gap-2">
            <span><b>${p.partDesc}</b> (x${p.qty}) — จาก ${p.source} (${p.refDoc})</span>
            <span class="font-mono text-indigo-800">${p.date} | ${Number(p.unitPrice || 0).toLocaleString()} ฿</span>
          </div>
        `).join('') : '<div class="text-slate-400 italic">ไม่พบประวัติการสั่งซื้อ/เบิกอะไหล่</div>'}
      </div>
    `;
  };

  window.applySn360ToActiveJobAndQuote_ = function () {
    const rec = document.getElementById('sn360HubContentArea')?._currentRec;
    if (!rec || !rec.serial) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('eqSerial', rec.serial);
    setVal('eqModel', rec.model);
    setVal('custStore', rec.primaryCustomer);
    setVal('custContact', rec.primaryContact);
    setVal('custAddress', rec.primaryAddress);
    syncCurrentJobToQuotationModal_();
    document.getElementById('hzkUnifiedSn360Modal')?.classList.add('hidden');
    if (typeof showToast === 'function') showToast(`✅ นำข้อมูล S/N ${rec.serial} เติมลงใบงานและใบเสนอราคาเรียบร้อย`);
  };

  // =========================================================================
  // PART 4: ระบบปรับแต่งหน้าจอ 2 ชั้น (Department Template + Personal Workspace)
  //         และแถบสลับดูหน้าจอรายแผนก/รายบุคคลสำหรับผู้ดูแลระบบ (Admin View-As)
  // =========================================================================
  const DEPT_UI_TEMPLATES = {
    ALL:       { label: 'ผู้บริหาร / Admin (เห็นทุกแผนก)', groups: ['SERVICE', 'DOCS', 'STOCK_PM', 'MANUAL_TEAM', 'IMS_INVENTORY', 'HR_WORKFLOW', 'SALE_MARKETING'] },
    FIELD_TECH:{ label: 'ช่างภาคสนาม (T01–T08)', groups: ['SERVICE', 'STOCK_PM', 'MANUAL_TEAM'] },
    SERVICE_ADM:{ label: 'ธุรการบริการ & จ่ายงาน', groups: ['SERVICE', 'DOCS', 'STOCK_PM', 'IMS_INVENTORY'] },
    IMS_STORE: { label: 'ศูนย์บริการ & คลังอะไหล่ (IMS)', groups: ['IMS_INVENTORY', 'STOCK_PM', 'SERVICE'] },
    SALES_JPC: { label: 'ฝ่ายขายในประเทศ & JPC', groups: ['SALE_MARKETING', 'DOCS', 'MANUAL_TEAM'] },
    ACCOUNTING:{ label: 'บัญชี & การเงิน (NAV ERP)', groups: ['DOCS', 'IMS_INVENTORY', 'HR_WORKFLOW'] },
    HR_MKT:    { label: 'บุคคล (HR) & การตลาด', groups: ['HR_WORKFLOW', 'SALE_MARKETING'] }
  };

  window.applyDepartmentAndPersonalLayout = function (deptKey, userId) {
    const tpl = DEPT_UI_TEMPLATES[deptKey] || DEPT_UI_TEMPLATES.ALL;
    const personalKey = 'hzk_personal_ui_' + (userId || 'DEFAULT');
    let personalPrefs = {};
    try { personalPrefs = JSON.parse(localStorage.getItem(personalKey) || '{}'); } catch (e) {}

    const activeGroups = Array.isArray(personalPrefs.groups) && personalPrefs.groups.length
      ? personalPrefs.groups
      : tpl.groups;

    document.querySelectorAll('[data-tb-group]').forEach(sec => {
      const grp = sec.getAttribute('data-tb-group');
      if (activeGroups.includes(grp)) {
        sec.classList.remove('hidden');
      } else {
        sec.classList.add('hidden');
      }
    });

    localStorage.setItem('hzk_active_dept_layout', deptKey);
    const badge = document.getElementById('hzkActiveDeptLayoutBadge');
    if (badge) badge.textContent = tpl.label;
  };

  window.openPersonalUiCustomizerModal = function () {
    const currentDept = localStorage.getItem('hzk_active_dept_layout') || 'ALL';
    const userId = localStorage.getItem('hzk_active_tech_code') || 'DEFAULT';
    let modal = document.getElementById('hzkPersonalUiCustomizerModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hzkPersonalUiCustomizerModal';
      modal.className = 'no-print fixed inset-0 bg-black/70 backdrop-blur-sm z-[135] flex items-center justify-center p-3';
      modal.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 space-y-4 border border-sky-200">
          <div class="flex items-center justify-between border-b pb-2.5">
            <h3 class="font-extrabold text-[#002B49] text-base"><i class="fa-solid fa-sliders text-[#00A3E0] mr-1.5"></i>ปรับแต่งหน้าจอการทำงาน (แผนก + ส่วนตัว)</h3>
            <button type="button" onclick="document.getElementById('hzkPersonalUiCustomizerModal').classList.add('hidden')" class="bg-red-600 text-white px-2.5 py-1 rounded-lg text-xs font-bold">ปิด</button>
          </div>
          <div class="space-y-2 text-xs">
            <label class="block font-bold text-slate-700">1. เลือกเทมเพลตมาตรฐานประจำแผนก (Department Master Template):</label>
            <select id="uiCustDeptSelect" onchange="applyDepartmentAndPersonalLayout(this.value, '${userId}'); renderUiCustGroupCheckboxes_(this.value);" class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold text-[#002B49]">
              ${Object.entries(DEPT_UI_TEMPLATES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
            </select>
            <label class="block font-bold text-slate-700 pt-2">2. ปรับแต่งพื้นที่ทำงานส่วนตัว (เลือกเปิด/ปิดหมวดเมนูที่ใช้งานบ่อย):</label>
            <div id="uiCustGroupCheckboxes" class="grid grid-cols-1 gap-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200"></div>
          </div>
          <div class="flex flex-wrap justify-between gap-2 pt-2 border-t text-xs">
            <button type="button" onclick="resetPersonalUiToDeptDefault_()" class="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-3 py-2 rounded-xl">รีเซ็ตตามมาตรฐานแผนก</button>
            <button type="button" onclick="savePersonalUiCustomizer_()" class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2 rounded-xl">บันทึกการตั้งค่าหน้าจอของฉัน</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    const sel = document.getElementById('uiCustDeptSelect');
    if (sel) sel.value = currentDept;
    window.renderUiCustGroupCheckboxes_(currentDept);
    modal.classList.remove('hidden');
  };

  window.renderUiCustGroupCheckboxes_ = function (deptKey) {
    const box = document.getElementById('uiCustGroupCheckboxes');
    if (!box) return;
    const labels = {
      SERVICE: '1. งานบริการ & ตารางช่าง (Service & Job)',
      DOCS: '2. เอกสารการเงิน, ใบเสนอราคา & เคลม',
      STOCK_PM: '3. งาน PM, บำรุงรักษา & ตรวจรับเครื่อง',
      MANUAL_TEAM: '4. คู่มือช่าง, สเปกเครื่อง & ระบบ',
      IMS_INVENTORY: '5. ระบบคลังสินค้า & อะไหล่ (IMS)',
      HR_WORKFLOW: '6. ระบบบุคคล ตอกบัตร & เบิกจ่าย',
      SALE_MARKETING: '7. ฝ่ายขาย & การตลาด (Sales & CRM)'
    };
    const active = (DEPT_UI_TEMPLATES[deptKey] || DEPT_UI_TEMPLATES.ALL).groups;
    box.innerHTML = Object.entries(labels).map(([gKey, gLabel]) => `
      <label class="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
        <input type="checkbox" value="${gKey}" class="ui-cust-grp-chk w-4 h-4 rounded" ${active.includes(gKey) ? 'checked' : ''}>
        <span>${gLabel}</span>
      </label>
    `).join('');
  };

  window.savePersonalUiCustomizer_ = function () {
    const deptKey = document.getElementById('uiCustDeptSelect')?.value || 'ALL';
    const userId = localStorage.getItem('hzk_active_tech_code') || 'DEFAULT';
    const selected = Array.from(document.querySelectorAll('.ui-cust-grp-chk:checked')).map(el => el.value);
    localStorage.setItem('hzk_personal_ui_' + userId, JSON.stringify({ groups: selected }));
    window.applyDepartmentAndPersonalLayout(deptKey, userId);
    document.getElementById('hzkPersonalUiCustomizerModal')?.classList.add('hidden');
    if (typeof showToast === 'function') showToast('✅ บันทึกการจัดหน้าจอส่วนตัวเรียบร้อย (ไม่กระทบมาตรฐานแผนก)');
  };

  window.resetPersonalUiToDeptDefault_ = function () {
    const deptKey = document.getElementById('uiCustDeptSelect')?.value || 'ALL';
    const userId = localStorage.getItem('hzk_active_tech_code') || 'DEFAULT';
    localStorage.removeItem('hzk_personal_ui_' + userId);
    window.applyDepartmentAndPersonalLayout(deptKey, userId);
    window.renderUiCustGroupCheckboxes_(deptKey);
    if (typeof showToast === 'function') showToast('🔄 ซิงก์หน้าจอกลับสู่ค่ามาตรฐานของแผนกแล้ว');
  };


  // =========================================================================
  // PART 4: HTH ASSISTANT DEMO SANDBOX CONTROL & 1-CLICK PROMOTE TO PRODUCTION
  // =========================================================================
  window.openDemoBotSandboxControlModal = async function () {
    let modal = document.getElementById('hzkDemoBotControlModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'hzkDemoBotControlModal';
      modal.className = 'fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3';
      modal.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
          <div class="bg-[#002B49] text-white px-5 py-3.5 flex items-center justify-between">
            <div>
              <div class="text-[11px] text-amber-300 font-extrabold tracking-wide">🤖 DUAL LINE OA &amp; SANDBOX CONTROL (v1201)</div>
              <h3 class="text-base font-black">ควบคุมระบบทดสอบ HTH Assistant Demo &amp; นำขึ้นใช้งานจริง</h3>
            </div>
            <button type="button" onclick="document.getElementById('hzkDemoBotControlModal').classList.add('hidden')" class="bg-white/15 hover:bg-white/25 text-white px-3 py-1 rounded-lg text-xs font-bold">✕ ปิด</button>
          </div>
          <div class="p-4 overflow-y-auto space-y-4 text-xs text-slate-800">
            <!-- Status & Master Switch -->
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="font-black text-slate-900 text-sm" id="demoBotStatusTitle">⏳ กำลังตรวจสอบสถานะ HTH Assistant Demo...</div>
                <div class="text-[11px] text-slate-500 mt-0.5" id="demoBotLastPromotedText">อัปเดตขึ้นระบบจริงล่าสุด: -</div>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" onclick="toggleDemoBotSandboxState_(true)" class="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-3.5 py-2 rounded-xl shadow-xs">
                  🧪 เปิดโหมดทดสอบ (DEMO ON)
                </button>
                <button type="button" onclick="toggleDemoBotSandboxState_(false)" class="bg-rose-600 hover:bg-rose-700 text-white font-black px-3.5 py-2 rounded-xl shadow-xs">
                  🛑 ปิดทดสอบ (DEMO OFF)
                </button>
              </div>
            </div>

            <!-- Department LINE Group Routing Overview -->
            <div class="bg-sky-50/70 border border-sky-200 rounded-xl p-3.5 space-y-2">
              <div class="font-black text-[#002B49] text-xs">📡 เส้นทางการส่งแจ้งเตือนเข้ากลุ่ม LINE แยกตามแผนก (Active Routing v1201):</div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                <div class="bg-white p-2.5 rounded-lg border border-sky-200">
                  <div class="font-bold text-sky-900">🛠️ ฝ่ายบริการ / อะไหล่ / ล้าง PM</div>
                  <div class="text-slate-600 mt-0.5">กลุ่ม: <b>HTH Bot Service Team</b></div>
                  <div class="font-mono text-[10px] text-slate-500">Group ID: C0a03d14ed8b4b41549e927402b875fd5</div>
                </div>
                <div class="bg-white p-2.5 rounded-lg border border-amber-200">
                  <div class="font-bold text-amber-900">❄️ ฝ่ายขายและการตลาด (เครื่องใหม่/โปรโมชัน)</div>
                  <div class="text-slate-600 mt-0.5">กลุ่ม: <b>HTH Bot Sale &amp; Marketing Team</b></div>
                  <div class="font-mono text-[10px] text-slate-500">Group ID: C231553a5ddef981e6b8194bb12a033c9</div>
                </div>
              </div>
            </div>

            <!-- Staging Rules Editor -->
            <div class="border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div class="font-black text-[#002B49]">📝 ปรับแต่งข้อความต้อนรับ / กติกาบอทในโหมดทดสอบ (Staging Rules):</div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">ข้อความแจ้งเตือนเวลาทำการ (Business Hours Note):</label>
                <input id="demoStagingHoursInput" type="text" value="จันทร์ - ศุกร์ 08:30 - 17:30 น. (นอกเวลาทำการฝากข้อความ/รูปป้ายเครื่องได้ 24 ชม.)" class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">หมายเหตุพิเศษสำหรับทีมแอดมิน / ช่าง (Staging Custom Prompt):</label>
                <textarea id="demoStagingNotesInput" rows="2" placeholder="เช่น เน้นขอรูปป้ายเนมเพลท S/N ชัดๆ และตรวจสอบไส้กรองน้ำ 4HC-H..." class="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"></textarea>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button type="button" onclick="saveDemoBotStagingRules_()" class="bg-sky-600 hover:bg-sky-700 text-white font-bold px-3.5 py-2 rounded-xl">
                  💾 บันทึกลงโหมดทดสอบ (Save Staging)
                </button>
                <button type="button" onclick="promoteDemoBotToProductionNow_()" class="bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-95 text-slate-950 font-black px-4 py-2 rounded-xl shadow-sm">
                  🚀 นำข้อมูลจาก Demo ขึ้นใช้งานจริงทันที (PROMOTE DEMO)
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');
    await refreshDemoBotSandboxStatus_();
  };

  window.refreshDemoBotSandboxStatus_ = async function () {
    const titleEl = document.getElementById('demoBotStatusTitle');
    const promoEl = document.getElementById('demoBotLastPromotedText');
    const gasUrl = (typeof getGasWebAppUrl === 'function') ? getGasWebAppUrl() : (localStorage.getItem('hoshizaki_gas_url') || '');
    if (!gasUrl) {
      if (titleEl) titleEl.textContent = '⚠️ กรุณาตั้งค่า Google Apps Script Web App URL ก่อนเชื่อมต่อ';
      return;
    }
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'GET_DEMO_BOT_STATUS' })
      });
      const data = await res.json();
      if (data && data.status === 'OK') {
        if (titleEl) {
          titleEl.innerHTML = data.demoEnabled
            ? '<span class="text-emerald-700">🟢 สถานะ HTH Assistant Demo: เปิดใช้งานทดสอบอยู่ (DEMO ON)</span>'
            : '<span class="text-rose-700">🔴 สถานะ HTH Assistant Demo: ปิดชั่วคราว (DEMO OFF — ระบบจริงทำงาน 100%)</span>';
        }
        if (promoEl) promoEl.textContent = 'นำขึ้นระบบจริง (Production) ล่าสุด: ' + (data.lastPromotedAt || '-');
        if (data.stagingRules) {
          if (data.stagingRules.hoursNote && document.getElementById('demoStagingHoursInput')) {
            document.getElementById('demoStagingHoursInput').value = data.stagingRules.hoursNote;
          }
          if (data.stagingRules.customNotes && document.getElementById('demoStagingNotesInput')) {
            document.getElementById('demoStagingNotesInput').value = data.stagingRules.customNotes;
          }
        }
      }
    } catch (err) {
      if (titleEl) titleEl.textContent = '⚠️ ไม่สามารถดึงสถานะ Demo Bot ได้ (' + err.message + ')';
    }
  };

  window.toggleDemoBotSandboxState_ = async function (enableFlag) {
    const gasUrl = (typeof getGasWebAppUrl === 'function') ? getGasWebAppUrl() : (localStorage.getItem('hoshizaki_gas_url') || '');
    if (!gasUrl) return;
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'SET_DEMO_BOT_ENABLED', enabled: enableFlag })
      });
      const data = await res.json();
      if (typeof showToast === 'function') showToast(data.message || 'อัปเดตสถานะ Demo Bot เรียบร้อย');
      await refreshDemoBotSandboxStatus_();
    } catch (e) {
      if (typeof showToast === 'function') showToast('❌ เกิดข้อผิดพลาด: ' + e.message);
    }
  };

  window.saveDemoBotStagingRules_ = async function () {
    const gasUrl = (typeof getGasWebAppUrl === 'function') ? getGasWebAppUrl() : (localStorage.getItem('hoshizaki_gas_url') || '');
    if (!gasUrl) return;
    const rules = {
      hoursNote: document.getElementById('demoStagingHoursInput')?.value || '',
      customNotes: document.getElementById('demoStagingNotesInput')?.value || '',
      serviceGroupId: 'C0a03d14ed8b4b41549e927402b875fd5',
      salesMktGroupId: 'C231553a5ddef981e6b8194bb12a033c9'
    };
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'SAVE_DEMO_BOT_STAGING_RULES', rules })
    });
    const data = await res.json();
    if (typeof showToast === 'function') showToast('💾 ' + (data.message || 'บันทึก Staging เรียบร้อย'));
  };

  window.promoteDemoBotToProductionNow_ = async function () {
    if (!confirm('ยืนยันนำการตั้งค่าและข้อมูลทดสอบจาก HTH Assistant Demo ขึ้นใช้งานจริงบน Hoshizaki_Th และ ServiceBot ทันทีหรือไม่?')) return;
    const gasUrl = (typeof getGasWebAppUrl === 'function') ? getGasWebAppUrl() : (localStorage.getItem('hoshizaki_gas_url') || '');
    if (!gasUrl) return;
    await saveDemoBotStagingRules_();
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'PROMOTE_DEMO_BOT_TO_PROD' })
    });
    const data = await res.json();
    if (typeof showToast === 'function') showToast(data.message || '🚀 Promote ขึ้นระบบจริงสำเร็จ');
    await refreshDemoBotSandboxStatus_();
  };

  function mountUnifiedBar_() {
    const workspaceBar = document.getElementById('myDailyRoleWorkspaceBar');
    if (!workspaceBar || document.getElementById('hzkV1198UnifiedBar')) return;

    const bar = document.createElement('div');
    bar.id = 'hzkV1198UnifiedBar';
    bar.className = 'mt-2 pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px]';
    bar.innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="text-amber-300 font-extrabold"><i class="fa-solid fa-eye mr-1"></i>มุมมองแผนก:</span>
        <select onchange="applyDepartmentAndPersonalLayout(this.value)" class="bg-[#002B49] text-white border border-sky-300/50 rounded-lg px-2 py-1 font-bold text-[11px]">
          ${Object.entries(DEPT_UI_TEMPLATES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
        <button type="button" onclick="openPersonalUiCustomizerModal()" class="bg-white/15 hover:bg-white/25 text-white border border-white/30 px-2.5 py-1 rounded-lg font-bold">
          <i class="fa-solid fa-sliders text-amber-300 mr-1"></i>ปรับแต่งหน้าจอฉัน
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" onclick="openDemoBotSandboxControlModal()" class="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-3 py-1 rounded-lg shadow-xs">
          <i class="fa-solid fa-robot mr-1"></i>ควบคุม Demo Bot &amp; Promote
        </button>
        <button type="button" onclick="openUnifiedSerial360HubModal()" class="bg-gradient-to-r from-sky-500 to-emerald-500 hover:opacity-95 text-slate-950 font-black px-3 py-1 rounded-lg shadow-xs">
          <i class="fa-solid fa-barcode mr-1"></i>S/N 360° ทุกแผนก (ขาย · ซ่อม · อะไหล่ · QT)
        </button>
      </div>
    `;
    workspaceBar.appendChild(bar);
  }

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(mountUnifiedBar_, 600);
  });
})();
