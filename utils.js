/**
 * Utility helpers: XSS-safe escaping, formatting, Toast, Modal, CSV/Excel & Print export
 */
window.Utils = (function () {
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function currency(val) {
    const sym = (window.AppState && window.AppState.branding && window.AppState.branding.currency_symbol) || window.APP_CONFIG.DEFAULT_CURRENCY || '₹';
    const num = Number(val) || 0;
    return sym + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  }

  function todayYMD() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function statusBadge(status) {
    const s = String(status || '').trim();
    const map = {
      'New': 'badge-new',
      'Pending': 'badge-pending',
      'Confirmed': 'badge-confirmed',
      'Preparing': 'badge-preparing',
      'Ready': 'badge-ready',
      'Out for Delivery': 'badge-delivery',
      'Delivered': 'badge-delivered',
      'Paid': 'badge-paid',
      'Active': 'badge-active',
      'Rejected': 'badge-rejected',
      'Cancelled': 'badge-cancelled',
      'Delivery Failed': 'badge-failed',
      'Inactive': 'badge-inactive',
      'Urgent': 'badge-urgent',
      'High': 'badge-high'
    };
    return `<span class="badge ${map[s] || 'badge-pending'}">${esc(s || 'Unknown')}</span>`;
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => { el.remove(); }, 4000);
  }

  function setLoading(show, text = 'Syncing with server...') {
    const el = document.getElementById('global-loader');
    const txt = document.getElementById('loader-text');
    if (!el) return;
    if (txt) txt.textContent = text;
    el.classList.toggle('hidden', !show);
  }

  function openModal(title, bodyHtml, footerHtml = '') {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml;
    document.getElementById('modal-backdrop').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  function downloadBlob(blob, filename, mimeType) {
    // Native Android WebView bridge support
    if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === 'function') {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = String(reader.result || '').split(',')[1] || '';
        window.AndroidBridge.saveBase64File(base64, filename, mimeType || blob.type || 'application/octet-stream');
      };
      reader.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 5000);
  }

  function exportCSV(filename, headers, rows) {
    const escapeCell = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const lines = [headers.map(escapeCell).join(',')];
    rows.forEach((r) => lines.push(r.map(escapeCell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const outName = filename.endsWith('.csv') ? filename : filename + '.csv';
    downloadBlob(blob, outName, 'text/csv');
    toast('Downloaded ' + outName, 'success');
  }

  function fileToBase64(file, maxWidth = 480) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function printHtml(title, bodyHtml) {
    const win = window.open('', '_blank', 'width=820,height=700');
    if (!win) {
      toast('Popup blocked. Please allow popups to print.', 'warning');
      return;
    }
    win.document.write(`<!DOCTYPE html><html><head><title>${esc(title)}</title>
      <style>
        body { font-family: Inter, Arial, sans-serif; padding: 24px; color: #0F172A; font-size: 13px; }
        h1, h2, h3 { margin: 0 0 8px; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; }
        th, td { border: 1px solid #CBD5E1; padding: 7px 10px; text-align: left; }
        th { background: #F1F5F9; }
        .text-right { text-align: right; }
        .footer { margin-top: 20px; font-size: 11px; color: #64748B; text-align: center; }
      </style>
    </head><body>${bodyHtml}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }

  function normalizeImgUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    // Google Drive share links -> direct thumbnail endpoint
    let m = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) m = raw.match(/drive\.google\.com\/(?:open|uc)\?[^#]*id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800`;
    // Dropbox share links -> raw image
    if (raw.includes('dropbox.com/')) {
      return raw.replace(/[?&]dl=0\b/, '?raw=1');
    }
    return raw;
  }

  async function generateReceiptModal(o, b) {
    if (!o) return;
    b = b || (window.AppState && window.AppState.branding) || {};
    setLoading(true, 'Generating Thermal Receipt...');
    try {
      const items = o.items || [];
      const W = 580;
      const PAD = 32;
      const CONTENT_W = W - PAD * 2;

      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = W;
      tmpCanvas.height = 100;
      const mctx = tmpCanvas.getContext('2d');

      const wrapText = (ctx, text, maxW) => {
        const words = String(text || '').trim().split(/\s+/).filter(Boolean);
        if (!words.length) return [];
        const lines = [];
        let line = words[0];
        for (let i = 1; i < words.length; i++) {
          const test = line + ' ' + words[i];
          if (ctx.measureText(test).width <= maxW) {
            line = test;
          } else {
            lines.push(line);
            line = words[i];
          }
        }
        lines.push(line);
        return lines;
      };

      const loadImg = (src) => new Promise((res) => {
        if (!src) { res(null); return; }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = src;
      });

      const customLogo = normalizeImgUrl(b.business_logo_url);
      let logoImg = customLogo ? await loadImg(customLogo) : null;
      if (!logoImg) logoImg = await loadImg('default-logo.svg');

      mctx.font = 'bold 26px "Courier New", Courier, monospace';
      const titleLines = wrapText(mctx, (b.business_name || 'TIFFIN SERVICE').toUpperCase(), CONTENT_W);

      mctx.font = '15px "Courier New", Courier, monospace';
      const taglineLines = b.business_tagline ? wrapText(mctx, b.business_tagline, CONTENT_W) : [];
      const addrLines = b.business_address ? wrapText(mctx, b.business_address, CONTENT_W) : [];
      const phoneLine = b.contact_number ? 'Ph: ' + b.contact_number : '';

      const orderDateStr = o.order_date || (o.created_at ? String(o.created_at).slice(0, 10) : '');
      const metaRows = [
        ['Receipt No', String(o.order_id || '')],
        ['Date', orderDateStr],
        ['Meal', String(o.meal_type || '') + (o.delivery_slot ? ' (' + o.delivery_slot + ')' : '')],
        ['Customer', String(o.customer_name || '')]
      ];
      if (o.customer_mobile) metaRows.push(['Mobile', String(o.customer_mobile)]);
      if (o.delivery_address) metaRows.push(['Address', String(o.delivery_address)]);
      if (o.special_instructions) metaRows.push(['Note', String(o.special_instructions)]);

      mctx.font = '15px "Courier New", Courier, monospace';
      const wrappedMeta = metaRows.map(([k, v]) => {
        const label = k + ': ';
        const lw = mctx.measureText(label).width;
        const lines = wrapText(mctx, v, CONTENT_W - lw);
        return { label, lw, lines: lines.length ? lines : ['—'] };
      });

      const ITEM_MAX_W = 245;
      mctx.font = 'bold 15px "Courier New", Courier, monospace';
      const wrappedItems = items.map((it) => ({
        lines: wrapText(mctx, it.food_name || 'Item', ITEM_MAX_W),
        qty: String(it.quantity || 1),
        rate: currency(it.unit_price),
        total: currency(it.line_total)
      }));

      mctx.font = '14px "Courier New", Courier, monospace';
      const footerLines = wrapText(mctx, b.invoice_footer || 'Thank you for ordering with us!', CONTENT_W);

      let H = 36;
      if (logoImg) H += 94;
      H += titleLines.length * 30 + 6;
      H += taglineLines.length * 20;
      H += addrLines.length * 20;
      if (phoneLine) H += 20;
      H += 26 + 28;
      wrappedMeta.forEach((m) => { H += m.lines.length * 22; });
      H += 26 + 26 + 14;
      wrappedItems.forEach((it) => { H += Math.max(1, it.lines.length) * 22 + 6; });
      H += 22 + 26 + 26 + 18 + 34 + 26 + 24;
      H += footerLines.length * 20 + 44;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      const drawDash = (yPos) => {
        ctx.save();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(PAD, yPos);
        ctx.lineTo(W - PAD, yPos);
        ctx.stroke();
        ctx.restore();
      };

      let y = 32;
      if (logoImg) {
        ctx.drawImage(logoImg, (W - 76) / 2, y, 76, 76);
        y += 94;
      }

      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "Courier New", Courier, monospace';
      titleLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 30; });
      y += 4;

      ctx.font = '15px "Courier New", Courier, monospace';
      ctx.fillStyle = '#1E293B';
      taglineLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 20; });
      addrLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 20; });
      if (phoneLine) { ctx.fillText(phoneLine, W / 2, y); y += 20; }

      y += 10;
      drawDash(y); y += 24;
      ctx.font = 'bold 17px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText('*** ORDER RECEIPT ***', W / 2, y);
      y += 14;
      drawDash(y); y += 24;

      ctx.textAlign = 'left';
      ctx.font = '15px "Courier New", Courier, monospace';
      wrappedMeta.forEach((m) => {
        ctx.fillStyle = '#334155';
        ctx.fillText(m.label, PAD, y);
        ctx.fillStyle = '#000000';
        m.lines.forEach((ln, idx) => {
          ctx.fillText(ln, PAD + m.lw, y + idx * 22);
        });
        y += m.lines.length * 22;
      });

      y += 6;
      drawDash(y); y += 22;

      const X_QTY = 335;
      const X_RATE = 435;
      const X_AMT = W - PAD;
      ctx.font = 'bold 15px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left'; ctx.fillText('ITEM', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText('QTY', X_QTY, y);
      ctx.fillText('RATE', X_RATE, y);
      ctx.fillText('AMT', X_AMT, y);
      y += 10;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
      y += 20;

      wrappedItems.forEach((it) => {
        ctx.font = '15px "Courier New", Courier, monospace';
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        it.lines.forEach((ln, idx) => {
          ctx.fillText(ln, PAD, y + idx * 22);
        });
        ctx.textAlign = 'right';
        ctx.fillText(it.qty, X_QTY, y);
        ctx.fillText(it.rate, X_RATE, y);
        ctx.font = 'bold 15px "Courier New", Courier, monospace';
        ctx.fillText(it.total, X_AMT, y);
        y += Math.max(1, it.lines.length) * 22 + 6;
      });

      drawDash(y); y += 24;

      ctx.font = '16px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left'; ctx.fillText('Subtotal', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText(currency(o.subtotal), X_AMT, y);
      y += 26;

      ctx.textAlign = 'left'; ctx.fillText('Delivery Charge', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText(currency(o.delivery_charge), X_AMT, y);
      y += 14;

      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
      y += 28;

      ctx.font = 'bold 21px "Courier New", Courier, monospace';
      ctx.textAlign = 'left'; ctx.fillText('GRAND TOTAL', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText(currency(o.grand_total), X_AMT, y);
      y += 26;

      ctx.font = '14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'left';
      ctx.fillText(`Payment: ${o.payment_method || 'COD'} (${o.payment_status || 'Pending'})`, PAD, y);
      y += 16;

      drawDash(y); y += 24;

      ctx.textAlign = 'center';
      ctx.font = 'bold 14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      footerLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 20; });
      y += 6;
      ctx.font = '13px "Courier New", Courier, monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText('*** THANK YOU • VISIT AGAIN ***', W / 2, y);

      const filename = `Receipt_${o.order_id}.png`;
      const dataUrl = canvas.toDataURL('image/png');

      if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === 'function') {
        window.AndroidBridge.saveBase64File(dataUrl.split(',')[1], filename, 'image/png');
      } else {
        await new Promise((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) downloadBlob(blob, filename, 'image/png');
            resolve();
          }, 'image/png');
        });
      }

      openModal(`Receipt — ${o.order_id}`, `
        <div class="text-center">
          <p class="text-muted mb-12" style="font-size:12px;">Saved to Downloads! You can also press &amp; hold the receipt image below.</p>
          <img src="${dataUrl}" style="max-width:340px;width:100%;border:1px solid var(--border);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,0.08);" />
        </div>
      `, `
        <button class="btn btn-outline" onclick="Utils.closeModal()">← Back</button>
        <a class="btn btn-primary" href="${dataUrl}" download="${esc(filename)}">⬇ Save Again</a>
      `);
    } catch (err) {
      toast('Receipt error: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return {
    esc, normalizeImgUrl, currency, formatDateTime, todayYMD, statusBadge,
    toast, setLoading, openModal, closeModal, downloadBlob, exportCSV, fileToBase64, printHtml, generateReceiptModal
  };
})();
