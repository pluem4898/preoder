const ORDER_UI_POLICY = Object.freeze({
  preorderDeadline: Date.parse('2026-11-30T23:59:00+07:00'),
  get preordersOpen() { return Date.now() < this.preorderDeadline; },
  get paymentsOpen() { return this.preordersOpen; },
  editDeadline: Date.parse('2026-12-03T00:00:00+07:00'),
  canEdit(now = Date.now()) { return now < this.editDeadline; }
});

function getPreorderCountdown(now = Date.now()) {
  const remaining = Math.max(0, Math.ceil((ORDER_UI_POLICY.preorderDeadline - now) / 1000));
  const pad = value => String(value).padStart(2, '0');
  const duration = ORDER_UI_POLICY.preorderDeadline - Date.parse('2026-11-30T00:00:00+07:00');
  return {
    remaining,
    hours: pad(Math.floor(remaining / 3600)),
    minutes: pad(Math.floor(remaining / 60) % 60),
    seconds: pad(remaining % 60),
    percent: Math.max(0, Math.min(100, (ORDER_UI_POLICY.preorderDeadline - now) / duration * 100))
  };
}

document.addEventListener('DOMContentLoaded', () => {
  const notice = document.getElementById('preorderClosedNotice');
  const openNotice = () => { if (!notice.open) notice.showModal(); };
  document.getElementById('btnShowClosedNotice').addEventListener('click', openNotice);
  notice.addEventListener('click', event => { if (event.target === notice) notice.close(); });

  let boundaryTimer;
  let previouslyOpen = ORDER_UI_POLICY.preordersOpen;
  const renderCountdown = () => {
    const time = getPreorderCountdown();
    for (const key of ['hours', 'minutes', 'seconds']) {
      document.querySelectorAll(`[data-countdown-${key}]`).forEach(element => { element.textContent = time[key]; });
    }
    document.querySelectorAll('[data-preorder-time-label]').forEach(element => {
      element.textContent = time.remaining ? `เหลือ ${time.hours}:${time.minutes}:${time.seconds}` : 'ปิดรับพรีออเดอร์แล้ว';
    });
    const energy = document.querySelector('.preorder-energy');
    energy.style.setProperty('--energy-remaining', `${time.percent}%`);
    energy.setAttribute('aria-valuenow', String(Math.round(time.percent)));
    energy.setAttribute('aria-valuetext', time.remaining ? `เหลือ ${time.hours} ชั่วโมง ${time.minutes} นาที ${time.seconds} วินาที` : 'ปิดรับพรีออเดอร์แล้ว');
    energy.classList.toggle('is-ended', !time.remaining);
    document.querySelector('.preorder-countdown').classList.toggle('is-ended', !time.remaining);
  };
  const refresh = () => {
    renderCountdown();
    const editable = ORDER_UI_POLICY.canEdit();
    const paymentsOpen = ORDER_UI_POLICY.paymentsOpen;
    document.documentElement.classList.toggle('payments-closed', !paymentsOpen);
    document.getElementById('slipUploadSection').hidden = !paymentsOpen;
    document.querySelector('.payments-closed-message').hidden = paymentsOpen;
    document.querySelectorAll('[data-preorder-cutoff-title]').forEach(element => {
      element.textContent = ORDER_UI_POLICY.preordersOpen ? 'เหลือเวลาพรีออเดอร์อีก' : 'ปิดรับพรีออเดอร์แล้ว';
    });
    document.querySelectorAll('#btnOpenQrModal, #btnCopyAccount, #btnViewSlipFullscreen').forEach(element => {
      element.disabled = !paymentsOpen;
      element.setAttribute('aria-disabled', String(!paymentsOpen));
    });
    const qrImage = document.getElementById('qrPromptPayImage');
    if (paymentsOpen) qrImage.src = qrImage.dataset.paymentSrc;
    else {
      qrImage.removeAttribute('src');
      const qrDialog = document.getElementById('qrPromptPayModal');
      if (qrDialog.open) qrDialog.close();
    }
    document.querySelectorAll('#qrPromptPayModal a').forEach(element => {
      if (paymentsOpen) { element.href = element.dataset.paymentHref; element.download = 'Authong-SCB-QR.jpg'; }
      else { element.removeAttribute('href'); element.removeAttribute('download'); }
      element.setAttribute('aria-disabled', String(!paymentsOpen));
    });
    if (typeof renderSlipPreview === 'function') renderSlipPreview();
    if (!ORDER_UI_POLICY.preordersOpen && typeof AppState !== 'undefined' && AppState.mode !== 'edit') {
      document.getElementById('btnSubmit').disabled = true;
      document.getElementById('btnSubmitText').textContent = 'ปิดรับออเดอร์ใหม่แล้ว';
    }
    document.querySelectorAll('[data-edit-deadline-message]').forEach(element => {
      element.textContent = editable
        ? 'ออเดอร์เดิมแก้ไขชื่อสกรีน เบอร์ และไซส์ได้ถึง 2 ธันวาคม 2569 เวลา 23:59 น.'
        : 'สิ้นสุดระยะเวลาแก้ไขข้อมูลเสื้อแล้ว สามารถตรวจสอบรายการเดิมได้';
    });
    document.querySelectorAll('[data-collection-action]').forEach(element => {
      const existing = element.closest('.collection-card')?.classList.contains('has-existing-order');
      element.textContent = existing && editable ? 'แก้ไขข้อมูล' : ORDER_UI_POLICY.preordersOpen ? 'PREORDER' : 'ปิดรับแล้ว';
    });
    if (!editable) {
      document.querySelectorAll('.customer-order-edit, #btnSubmit, #inputScreenName, #inputScreenNumber, .size-btn, [data-order-football-model]')
        .forEach(element => { element.disabled = true; });
    }
    window.clearTimeout(boundaryTimer);
    const nextBoundary = [ORDER_UI_POLICY.preorderDeadline, ORDER_UI_POLICY.editDeadline].find(time => time > Date.now());
    if (nextBoundary) boundaryTimer = window.setTimeout(refresh, nextBoundary - Date.now() + 10);
  };
  document.addEventListener('storefront-page-change', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.setInterval(refresh, 30000);
  window.setInterval(() => {
    renderCountdown();
    if (previouslyOpen !== ORDER_UI_POLICY.preordersOpen) {
      previouslyOpen = ORDER_UI_POLICY.preordersOpen;
      refresh();
    }
  }, 1000);
  refresh();
  openNotice();
});
