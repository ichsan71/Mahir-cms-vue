// Modul slip gaji — port VERBATIM dari artifact "Template Slip Gaji MAHIR"
// (berkas slip-gaji.js + slip-gaji.css). Dokumen A4, satuan pt, aksen navy
// #243B8F (primary MAHIR). Tanpa dependensi; aman terhadap data kosong ("-").
//
//   SlipGaji.build(payslip, employee)  → view model (node GraphQL apa adanya)
//   SlipGaji.render(slip, opts)        → HTML pratinjau (semua teks di-escape)
//   SlipGaji.html(slip, css, opts)     → dokumen HTML utuh (untuk iframe cetak)
//   SlipGaji.print(slip, cssText)      → unduh via dialog cetak browser
//
// CSS dokumen diekspor sebagai PAYSLIP_CSS (isi slip-gaji.css apa adanya). Kertas
// tidak punya mode gelap, jadi warnanya sengaja tetap terang.

export const PAYSLIP_CSS = `/* slip-gaji.css — dokumen A4, satuan pt. Angkanya sama dengan payslip_pdf.dart.
   Warna sengaja tetap: kertas tidak punya mode gelap. */
@page { size: A4; margin: 0 }

.slip {
  --ink: #1C2333; --muted: #5B6475; --rule: #D9DEE7;
  --tint: #F3F5F9; --accent: #243B8F; --danger: #B42318;
  box-sizing: border-box; width: 210mm; min-height: 296.8mm;
  padding: 36pt 40pt 32pt; display: flex; flex-direction: column;
  background: #fff; color: var(--ink);
  font: 400 9pt/1.15 Helvetica, Arial, "Liberation Sans", sans-serif;
  font-variant-numeric: tabular-nums;
  /* Tanpa ini browser membuang kotak biru dan latar identitas saat mencetak. */
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
  /* Slip yang sampai dua halaman tetap punya margin di halaman kedua. */
  -webkit-box-decoration-break: clone; box-decoration-break: clone;
}
.slip * { box-sizing: border-box }
.slip h1, .slip h2, .slip h3, .slip p { margin: 0; font: inherit; color: inherit }

/* Kop + judul */
.slip-head { display: flex; justify-content: space-between; gap: 16pt; padding-bottom: 10pt; border-bottom: 1.5pt solid var(--accent) }
.slip-org { flex: 1; min-width: 0 }
.slip .slip-logo { display: block; height: 40pt; max-width: 170pt; object-fit: contain; object-position: left center; margin-bottom: 8pt }
.slip .slip-company { font-size: 11pt; font-weight: 700 }
.slip .slip-contact { font-size: 8pt; color: var(--muted); margin-top: 2pt; white-space: pre-wrap }
.slip-title { text-align: right }
.slip .slip-title h1 { font-size: 16pt; font-weight: 700; letter-spacing: 1.2pt; color: var(--accent); margin-bottom: 4pt }
.slip .slip-month { font-size: 11pt; font-weight: 700 }
.slip .slip-range { font-size: 8.5pt; color: var(--muted) }

/* Identitas */
.slip-id { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16pt; margin-top: 14pt; padding: 8pt 12pt; background: var(--tint); border-radius: 4pt }
.slip-id div > div { display: flex; padding: 2pt 0 }
.slip-id span { flex: 0 0 72pt; font-size: 8.5pt; color: var(--muted) }
.slip-id b { font-weight: 400; min-width: 0; overflow-wrap: anywhere }

/* Dua buku besar. Grid menyamakan tinggi, jadi kedua total sejajar sendiri. */
.slip-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18pt; margin-top: 16pt }
.slip-ledger { display: flex; flex-direction: column; min-width: 0 }
.slip-ledger h2 { font-size: 8.5pt; font-weight: 700; letter-spacing: .8pt; color: var(--accent); padding-bottom: 4pt; border-bottom: 1pt solid var(--accent); margin-bottom: 3pt }
.slip-ledger .cap { font-size: 7.5pt; color: var(--muted); margin-bottom: 3pt }
.slip-ledger h3 { min-height: 15pt; display: flex; align-items: flex-end; padding-bottom: 2pt; font-size: 7pt; font-weight: 700; letter-spacing: .6pt; text-transform: uppercase; color: var(--muted); break-after: avoid }
.slip-row { display: flex; justify-content: space-between; align-items: center; gap: 6pt; min-height: 15pt; break-inside: avoid }
.slip-row > :first-child { min-width: 0; overflow-wrap: anywhere }
.slip-row > :last-child { flex: none; white-space: nowrap }
.slip-ledger .note { min-height: 11pt; font-size: 7.5pt; color: var(--muted) }
.slip-sum { display: flex; justify-content: space-between; gap: 6pt; margin-top: auto; padding-top: 3pt; font-weight: 700; break-inside: avoid }
.slip-ledger .slip-sum { background: linear-gradient(var(--rule), var(--rule)) 0 3pt / 100% .6pt no-repeat; padding-top: 8.6pt }
.slip .neg { color: var(--danger) }

/* Penyesuaian */
.slip-adj { margin-top: 10pt; padding: 7pt 12pt; border: .8pt solid var(--rule); border-radius: 4pt; display: grid; gap: 3pt; break-inside: avoid }
.slip-adj div { display: flex; justify-content: space-between; gap: 6pt }
.slip-adj b { white-space: nowrap }

/* Gaji bersih */
.slip-net { margin-top: 14pt; padding: 11pt 14pt; background: var(--accent); color: #fff; border-radius: 4pt; font-size: 8pt; break-inside: avoid }
.slip-net > div { display: flex; justify-content: space-between; align-items: center; gap: 12pt }
.slip .slip-net h2 { font-size: 9pt; font-weight: 700; letter-spacing: .8pt }
.slip .slip-net strong { font-size: 15pt; font-weight: 700; white-space: nowrap }
.slip-net > div + p { margin-top: 4pt }

/* Kaki */
.slip-foot { margin-top: auto; padding-top: 16pt; font-size: 7.5pt; color: var(--muted); display: grid; gap: 3pt; break-inside: avoid }
.slip-foot div { display: flex; justify-content: space-between; gap: 12pt; margin-top: 5pt; padding-top: 5pt; border-top: .6pt solid var(--rule) }`;

// slip-gaji.js — port dari lib/features/payslip (MAHIR Mobile). Tanpa dependensi.
//
//   const slip = SlipGaji.build(payslip, employee);   // node GraphQL apa adanya
//   el.innerHTML = SlipGaji.render(slip);             // pratinjau
//   await SlipGaji.print(slip, cssText);              // unduh lewat dialog cetak
export const SlipGaji = (() => {
  // Nama bulan ditulis sendiri: singkatan Intl berbeda antar-versi browser (Agu/Agt).
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const KINDS = ['EARNING', 'DEDUCTION', 'BPJS_EMPLOYEE', 'BPJS_EMPLOYER', 'TAX', 'ADJUSTMENT'];
  const BPJS = {
    kesehatan: 'BPJS Kesehatan', jht: 'BPJS JHT (Jaminan Hari Tua)',
    jp: 'BPJS JP (Jaminan Pensiun)', jkk: 'BPJS JKK (Kecelakaan Kerja)',
    jkm: 'BPJS JKM (Kematian)',
  };
  const BPJS_ORDER = Object.keys(BPJS);

  // ── Nilai ────────────────────────────────────────────────────────────────
  const text = (v) => (v == null ? '' : String(v).trim());
  // Decimal datang sebagai string ("1.09E+7") atau angka; kosong tetap null.
  const num = (v) => {
    const s = text(v);
    const n = s === '' ? NaN : Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const sum = (list) => list.reduce((t, i) => t + (i.amount ?? 0), 0);
  // Semua teks dari server wajib lewat sini; catatan HR adalah teks bebas.
  const esc = (v) => String(v)
    .replace(/[–—−]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/•/g, '*').replace(/…/g, '...')
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  // "2026-10-20" dibaca sebagai tanggal lokal; new Date("2026-10-20") adalah
  // UTC dan bisa mundur sehari. Cap waktu dibaca di zona waktu pengguna.
  const date = (v) => {
    const s = text(v);
    const m = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(s);
    if (!m) return null;
    const d = m[4] ? new Date(s.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1'))
      : new Date(+m[1], +m[2] - 1, +m[3]);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const day = (d, year = true) => d &&
    `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)}${year ? ` ${d.getFullYear()}` : ''}`;
  const period = (d) => d ? `${BULAN[d.getMonth()]} ${d.getFullYear()}` : 'Periode tidak diketahui';
  const range = (a, b) => a && b
    ? `${day(a, a.getFullYear() !== b.getFullYear())} - ${day(b)}` : null;

  const money = (v, currency) => {
    if (v == null) return '-';
    const code = text(currency).toUpperCase();
    if (code && code !== 'IDR') return `${code} ${v.toLocaleString('id-ID')}`;
    const n = Math.abs(v).toLocaleString('id-ID', { maximumFractionDigits: 0 });
    return `${v < 0 && n !== '0' ? '-' : ''}Rp ${n}`;
  };
  const days = (v) => `${(v ?? 0).toLocaleString('id-ID')} hari`;
  const label = (code, name) => text(name) || text(code || '-').split(/[_\s]+/).filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');

  const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh',
    'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const eja = (n) => {
    const f = Math.floor;
    const join = (unit, base) => `${eja(f(n / base))} ${unit} ${eja(n % base)}`.trim();
    if (n < 12) return SATUAN[n];
    if (n < 20) return `${eja(n - 10)} belas`;
    if (n < 100) return join('puluh', 10);
    if (n < 200) return `seratus ${eja(n - 100)}`.trim();
    if (n < 1e3) return join('ratus', 100);
    if (n < 2e3) return `seribu ${eja(n - 1e3)}`.trim();
    if (n < 1e6) return join('ribu', 1e3);
    if (n < 1e9) return join('juta', 1e6);
    if (n < 1e12) return join('miliar', 1e9);
    return join('triliun', 1e12);
  };
  const terbilang = (v) => {
    const n = Math.round(Math.abs(v));
    return n === 0 ? 'nol rupiah' : `${v < 0 ? 'minus ' : ''}${eja(n)} rupiah`;
  };

  // ── Data ─────────────────────────────────────────────────────────────────
  /** payslip: satu baris `payslips.results`; employee: `getEmployee.data` (boleh null). */
  function build(payslip, employee) {
    const items = (payslip.items ?? [])
      .map((i) => ({ ...i, kind: text(i.kind).toUpperCase(), amount: num(i.amount) }))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const of = (kind) => items.filter((i) => i.kind === kind);
    const names = new Map((employee?.salaries?.results ?? [])
      .flatMap((s) => s.components ?? []).map((c) => c.componentType)
      .filter((t) => t && text(t.name)).map((t) => [t.id, text(t.name)]));
    const nameOf = (i) => names.get(i.componentTypeId);

    const all = of('EARNING').map((i) => ({
      label: label(i.code, nameOf(i)), typeId: i.componentTypeId ?? null, amount: i.amount,
      basic: i.category === 'BASIC', paidDays: i.paidDays ?? null, dailyRate: num(i.dailyRate),
    }));
    const earnings = [...all.filter((e) => e.basic), ...all.filter((e) => !e.basic)];

    // Kode yang sama dijumlahkan, bukan saling menimpa.
    const bpjs = new Map();
    for (const side of ['EMPLOYEE', 'EMPLOYER']) {
      for (const i of of(`BPJS_${side}`)) {
        const key = text(i.code).toLowerCase();
        if (!key) continue;
        const row = bpjs.get(key) ?? { key, EMPLOYEE: 0, EMPLOYER: 0 };
        row[side] += i.amount ?? 0;
        bpjs.set(key, row);
      }
    }
    const rank = (k) => (BPJS_ORDER.indexOf(k) + 1 || 99);
    const programs = [...bpjs.values()].sort((a, b) => rank(a.key) - rank(b.key));
    const bpjsSide = (side) => programs.filter((b) => b[side] !== 0)
      .map((b) => ({ label: BPJS[b.key] ?? `BPJS ${b.key.toUpperCase()}`, amount: b[side] }));

    const deductions = of('DEDUCTION').map((i) => {
      const attendance = text(i.code).toUpperCase() === 'ATTENDANCE';
      return {
        attendance, amount: i.amount,
        label: attendance && !text(i.note) ? 'Potongan kehadiran' : label(i.code, i.note),
      };
    });
    const totalDeduction = num(payslip.totalDeduction);
    const docked = deductions.length
      ? sum(deductions.filter((d) => d.attendance)) : (totalDeduction ?? 0);

    // Rekap dicocokkan lewat periode, lalu hanya dipakai bila jumlahnya sama
    // dengan yang benar-benar dipotong slip (toleransi < Rp 2).
    const same = (a, b) => text(a).slice(0, 10) === text(b).slice(0, 10);
    const recap = (employee?.salaryDeductions?.results ?? []).find((r) =>
      same(r.periodStart, payslip.periodStart) && same(r.periodEnd, payslip.periodEnd) &&
      Math.abs((r.breakdown ?? []).reduce((t, i) => t + (num(i.amount) ?? 0), 0) - docked) < 2);

    let attendance = null;
    if (recap) {
      const unpaid = num(recap.unpaidLeaveDays);
      const word = (unpaid ?? 0) > 0 ? 'Tidak hadir/cuti tak dibayar' : 'Tidak hadir';
      const order = earnings.map((e) => e.typeId);
      const at = (i) => { const k = order.indexOf(i.componentTypeId); return k < 0 ? order.length : k; };
      attendance = {
        scheduled: recap.totalWorkDay ?? null, absent: num(recap.absentDays), unpaid,
        items: (recap.breakdown ?? []).map((i) => ({ ...i, amount: num(i.amount) }))
          .filter((i) => (i.amount ?? 0) !== 0).sort((a, b) => at(a) - at(b))
          .map((i) => ({
            label: label(i.code, nameOf(i)), amount: i.amount,
            reason: [
              i.unpaidDays > 0 && `${word} ${i.unpaidDays} hari`,
              i.lateForfeitDays > 0 && `Terlambat ${i.lateForfeitDays} hari`,
            ].filter(Boolean).join(' · '),
          })),
      };
    }
    const itemised = (attendance?.items.length ?? 0) > 0;

    const company = employee?.companies?.[0];
    const bank = employee?.bankAccounts?.results?.[0];
    const account = text(bank?.accountNumber);
    const masked = !account ? '' : account.length <= 4 ? '••••' : `•••• ${account.slice(-4)}`;
    const status = text(payslip.status).toUpperCase();
    const bpjsEmployee = num(payslip.bpjsEmployee);
    const pph21 = num(payslip.pph21);

    return {
      id: payslip.id, ownerId: payslip.employee?.id ?? null, currency: payslip.currency,
      isFinal: status ? status === 'FINAL' : !!payslip.finalizedAt,
      start: date(payslip.periodStart), end: date(payslip.periodEnd),
      finalizedAt: date(payslip.finalizedAt),
      gross: num(payslip.gross), net: num(payslip.netPay), pph21, totalDeduction,
      bpjsEmployee, bpjsEmployer: num(payslip.bpjsEmployer),
      allDeductions: (bpjsEmployee ?? 0) + (pph21 ?? 0) + (totalDeduction ?? 0),
      proration: num(payslip.prorationFactor),
      earnings, deductions, attendance,
      paidBpjs: bpjsSide('EMPLOYEE'), companyBpjs: bpjsSide('EMPLOYER'),
      plain: deductions.filter((d) => (d.amount ?? 0) !== 0 && !(itemised && d.attendance)),
      // Ditampilkan per baris bila ≠ 0, bukan bila totalnya ≠ 0.
      adjustments: of('ADJUSTMENT').filter((i) => (i.amount ?? 0) !== 0)
        .map((i) => ({ label: label(i.code, i.note), amount: i.amount })),
      unknownKinds: [...new Set(items.map((i) => i.kind).filter((k) => !KINDS.includes(k)))],
      holder: {
        code: text(employee?.code), name: text(employee?.fullName), role: text(employee?.roleName),
        unit: text(employee?.units?.[0]?.name), branch: text(employee?.branch?.name),
        ptkp: text(employee?.taxInfo?.ptkpStatus),
        payout: text(bank?.bankName) ? [text(bank.bankName), masked].filter(Boolean).join(' ') : '',
      },
      company: company ? {
        name: text(company.legalName) || text(company.name), logo: text(company.logo),
        contact: [company.email, company.phone, company.website].map(text).filter(Boolean),
      } : null,
    };
  }

  // ── Dokumen ──────────────────────────────────────────────────────────────
  const title = (s) => `Slip Gaji ${period(s.end)}${s.holder.code ? ` - ${s.holder.code}` : ''}`;

  /** opts.apiHost: awalan untuk `Company.logo` relatif. opts.printedAt: Date. */
  function render(s, { printedAt = new Date(), apiHost = '' } = {}) {
    const rp = (v) => esc(money(v, s.currency));
    const signed = (v) => v === 0 ? rp(0) : `${v > 0 ? '+' : '-'}${rp(Math.abs(v))}`;
    const row = (l, v) => `<div class="slip-row"><span>${esc(l)}</span><span>${rp(v)}</span></div>`;
    const note = (l) => l ? `<p class="note">${esc(l)}</p>` : '';
    const rows = (list) => list.map((i) => row(i.label, i.amount)).join('');
    const ledger = (zone, name, body, total = '', cap = '') =>
      `<section class="slip-ledger" data-zone="${zone}"><h2>${name}</h2>${cap}${body}${total}</section>`;
    const total = (l, v, cls = '') =>
      `<div class="slip-sum"><span>${l}</span><span class="${cls}">${rp(v)}</span></div>`;
    const ident = (list) => `<div>${list.map(([l, v]) =>
      `<div><span>${l}</span><b>${esc(v || '-')}</b></div>`).join('')}</div>`;

    const logo = !s.company?.logo ? '' : /^(https?:|data:image\/)/.test(s.company.logo)
      ? s.company.logo : apiHost + (s.company.logo.startsWith('/') ? '' : '/') + s.company.logo;
    const span = range(s.start, s.end);
    const h = s.holder;

    const earn = '<h3>Gaji &amp; tunjangan</h3>' + (s.earnings.length
      ? s.earnings.map((e) => row(e.label, e.amount) + (e.paidDays != null && e.dailyRate != null
        ? note(`${days(e.paidDays)} × ${money(e.dailyRate, s.currency)}`) : '')).join('')
      : row('Gaji kotor', s.gross)) +
      (s.proration != null && s.proration < 1
        ? note(`Dibayar prorata ${Math.round(s.proration * 100)}%`) : '');

    const dockedItems = s.attendance?.items ?? [];
    const cut = '<h3>BPJS &amp; pajak</h3>' +
      (!s.paidBpjs.length && (s.bpjsEmployee ?? 0) !== 0
        ? row('BPJS (bagian karyawan)', s.bpjsEmployee) : rows(s.paidBpjs)) +
      row('PPh 21', s.pph21) +
      (dockedItems.length ? '<h3>Potongan kehadiran</h3>' +
        dockedItems.map((i) => row(i.label, i.amount) + note(i.reason)).join('') : '') +
      (s.plain.length ? `<h3>Lainnya</h3>${rows(s.plain)}`
        : !s.deductions.length && !dockedItems.length && (s.totalDeduction ?? 0) !== 0
          ? `<h3>Lainnya</h3>${row('Potongan lain', s.totalDeduction)}` : '');

    const adj = !s.adjustments.length ? '' : `<section class="slip-adj" data-zone="F">${
      [...s.adjustments.map((a) => [`Penyesuaian - ${a.label}`, a.amount, 'span']),
        ...(s.adjustments.length > 1 ? [['Total penyesuaian', sum(s.adjustments), 'b']] : [])]
        .map(([l, v, tag]) => `<div><${tag}>${esc(l)}</${tag}><b class="${v < 0 ? 'neg' : ''}">${signed(v)}</b></div>`)
        .join('')}</section>`;

    const idr = (text(s.currency).toUpperCase() || 'IDR') === 'IDR';
    const employer = s.companyBpjs.length ? rows(s.companyBpjs)
      : (s.bpjsEmployer ?? 0) !== 0 ? row('BPJS (bagian perusahaan)', s.bpjsEmployer) : '';
    const a = s.attendance;
    const dayRow = (l, v) => `<div class="slip-row"><span>${l}</span><span>${v}</span></div>`;
    const lower = !employer && !a ? '' : `<div class="slip-pair">${
      employer ? ledger('H', 'KONTRIBUSI PERUSAHAAN', employer, total('Total kontribusi', s.bpjsEmployer),
        '<p class="cap">Dibayar perusahaan, tidak memotong gaji.</p>') : '<div></div>'}${
      a ? ledger('I', 'KEHADIRAN',
        dayRow('Hari kerja terjadwal', a.scheduled == null ? '-' : days(a.scheduled)) +
        dayRow('Tidak hadir', days(a.absent)) +
        dayRow('Cuti tidak dibayar', days(a.unpaid))) : ''}</div>`;
    const two = (n) => String(n).padStart(2, '0');

    return `<article class="slip" lang="id">
<header class="slip-head">
<div class="slip-org" data-zone="A">${logo ? `<img class="slip-logo" src="${esc(logo)}" alt="">` : ''}${
  s.company?.name ? `<p class="slip-company">${esc(s.company.name)}</p>` : ''}${
  s.company?.contact.length ? `<p class="slip-contact">${esc(s.company.contact.join('  |  '))}</p>` : ''}</div>
<div class="slip-title" data-zone="B"><h1>SLIP GAJI</h1><p class="slip-month">${period(s.end)}</p>${
  span ? `<p class="slip-range">Periode ${span}</p>` : ''}</div>
</header>
<section class="slip-id" data-zone="C">${
  ident([['Nama', h.name], ['ID Karyawan', h.code], ['Jabatan', h.role]])}${
  ident([['Departemen', h.unit], ['Cabang', h.branch], ['Status PTKP', h.ptkp]])}</section>
<div class="slip-pair">${ledger('D', 'PENDAPATAN', earn, total('Total pendapatan', s.gross))}${
  ledger('E', 'POTONGAN', cut, total('Total potongan', s.allDeductions, 'neg'))}</div>
${adj}
<section class="slip-net" data-zone="G"><div><h2>GAJI BERSIH (TAKE HOME PAY)</h2><strong>${rp(s.net)}</strong></div>${
  s.net != null && idr ? `<p><i>Terbilang: ${terbilang(s.net)}</i></p>` : ''}${
  h.payout ? `<p>Ditransfer ke ${esc(h.payout)}</p>` : ''}</section>
${lower}
<footer class="slip-foot" data-zone="J">
<p>Slip gaji ini dibuat oleh sistem dan sah tanpa tanda tangan.</p>
<p>Isi slip gaji ini bersifat rahasia. Jangan membagikannya kecuali diminta untuk keperluan pajak, hukum, atau instansi pemerintah. Pelanggaran kerahasiaan dapat dikenai tindakan disiplin.</p>
<div><span>Dicetak dari MAHIR pada ${day(printedAt)}, ${two(printedAt.getHours())}.${two(printedAt.getMinutes())}</span>${
  s.finalizedAt ? `<span>Difinalisasi HR pada ${day(s.finalizedAt)}</span>` : ''}</div>
</footer>
</article>`;
  }

  /** HTML utuh — untuk iframe cetak, atau Chromium headless di server. */
  const html = (s, css, opts) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${
    esc(title(s))}</title><style>html,body{margin:0}${css}</style></head><body>${render(s, opts)}</body></html>`;

  // ── Unduh ────────────────────────────────────────────────────────────────
  let busy = false;
  /** Membuka dialog cetak dengan nama berkas terisi. Melempar bila gagal. */
  async function print(s, css, opts) {
    if (busy) return;
    if (!s.isFinal) throw new Error('Slip belum final.');
    busy = true;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    const pageTitle = document.title;
    const done = () => { document.title = pageTitle; frame.remove(); };
    try {
      document.body.append(frame);
      const doc = frame.contentDocument;
      doc.open(); doc.write(html(s, css, opts)); doc.close();
      // Logo hanya hiasan: gagal atau lebih dari 10 detik, slip tetap jadi.
      await Promise.all([...doc.images].map((img) => Promise.race([
        img.decode(), new Promise((_, no) => setTimeout(no, 10000)),
      ]).catch(() => img.remove())));
      // Nama berkas mengikuti judul halaman induk di sebagian browser.
      document.title = title(s);
      frame.contentWindow.addEventListener('afterprint', done, { once: true });
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (e) { done(); throw e; } finally { busy = false; }
  }

  // ── Pemeriksaan ──────────────────────────────────────────────────────────
  /** Setiap daftar harus berjumlah sama dengan total server (selisih < Rp 2). */
  function check(s) {
    const near = (name, got, want) => ({ name, ok: Math.abs(got - (want ?? 0)) < 2, got, want: want ?? 0 });
    const list = [near('Gaji bersih', (s.gross ?? 0) - s.allDeductions + sum(s.adjustments), s.net)];
    if (s.earnings.length) list.push(near('Pendapatan', sum(s.earnings), s.gross));
    if (s.paidBpjs.length) list.push(near('BPJS karyawan', sum(s.paidBpjs), s.bpjsEmployee));
    if (s.companyBpjs.length) list.push(near('BPJS perusahaan', sum(s.companyBpjs), s.bpjsEmployer));
    if (s.deductions.length) list.push(near('Potongan lain', sum(s.deductions), s.totalDeduction));
    list.push({ name: 'Jenis item dikenal', ok: !s.unknownKinds.length, text: s.unknownKinds.join(', ') || 'semua' });
    list.push({ name: 'Status final', ok: s.isFinal, text: s.isFinal ? 'ya' : 'tidak, jangan ditampilkan' });
    return list;
  }

  return { build, render, html, print, check, title, terbilang, money };
})();

export default SlipGaji;
