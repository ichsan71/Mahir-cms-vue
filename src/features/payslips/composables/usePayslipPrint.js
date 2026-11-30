import { ref } from "vue";
import { useApolloClient } from "@vue/apollo-composable";
import { GET_PAYSLIP } from "../graphql/payslip.queries";
import { useToastStore } from "@/stores/toast.store";
import { SlipGaji, PAYSLIP_CSS } from "./slipGaji";

// Cetak/unduh slip gaji memakai modul `SlipGaji` (port dari MAHIR Mobile — lihat
// slipGaji.js).
//   print(payslip, employee)      → dialog cetak (admin)
//   download(payslip, employee)   → unduh PDF langsung via html2pdf (profil)
//   renderHtml(payslip, employee) → string HTML slip (untuk pratinjau di modal)
//
// Logo perusahaan di-host lintas-origin; html2canvas tak bisa MEMBACA pikselnya
// tanpa same-origin. Jadi logo dirутекан lewat `/media-proxy` (proxy di
// vite.config.js utk dev & nginx.conf utk prod), lalu di-fetch → base64 dan
// disematkan ke slip. Bila gagal (proxy belum ada/404), logo dibuang agar PDF
// tetap jadi.

// html2canvas gagal pada background linear-gradient setinggi 0.6pt (tingginya
// dibulatkan ke 0 → createPattern dipanggil dengan canvas 0-tinggi → error). Garis
// itu cuma hairline pemisah di atas "Total", jadi khusus render PDF diganti
// border-top biasa (tampilan sama). CSS cetak asli tak diubah.
const PDF_OVERRIDE_CSS =
  ".slip .slip-ledger .slip-sum{background:none !important;border-top:.6pt solid var(--rule);}";

function cleanMsg(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Modul membaca rekap kehadiran dari `employee.salaryDeductions.results` yang
// dicocokkan per periode, sedangkan di aplikasi ini rekap menempel langsung pada
// `payslip.deduction`. Adapter ini membentuk ulang agar zona Potongan Kehadiran
// dan Kehadiran ikut terbit tanpa mengubah modul.
function adaptEmployee(payslip, employee) {
  if (!employee) return null;
  const emp = { ...employee };
  // Modul memakai `bankAccounts.results[0]` sebagai rekening utama; query tidak
  // memfilter isPrimary, jadi urutkan rekening utama ke depan di sini.
  if (emp.bankAccounts?.results?.length) {
    const results = [...emp.bankAccounts.results].sort(
      (a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0),
    );
    emp.bankAccounts = { ...emp.bankAccounts, results };
  }
  const d = payslip?.deduction;
  if (d && !emp.salaryDeductions) {
    emp.salaryDeductions = {
      results: [
        {
          periodStart: payslip.periodStart,
          periodEnd: payslip.periodEnd,
          totalWorkDay: d.totalWorkDay,
          absentDays: d.absentDays,
          unpaidLeaveDays: d.unpaidLeaveDays,
          breakdown: d.breakdown ?? [],
        },
      ],
    };
  }
  return emp;
}

// Build view model lalu kembalikan HTML slip (tanpa @page agar aman di-embed di
// DOM aplikasi). Dipakai untuk pratinjau; logo tampil normal sebagai <img>.
function renderHtml(payslip, employee) {
  if (!payslip) return "";
  const emp = adaptEmployee(payslip, employee ?? payslip.employee ?? null);
  const slip = SlipGaji.build(payslip, emp);
  const css = PAYSLIP_CSS.replace(/@page\s*\{[^}]*\}/g, "");
  return `<style>${css}</style>${SlipGaji.render(slip, {
    apiHost: window.location.origin,
  })}`;
}

// Gambar lintas-origin dirутекан ke path same-origin `/media-proxy` (diatur di
// vite.config.js utk dev & nginx.conf utk prod) agar bisa di-fetch lalu dibaca ke
// canvas tanpa terkena CORS. Gambar yang sudah same-origin dibiarkan.
function viaProxy(url) {
  try {
    const u = new URL(url, window.location.origin);
    if (u.origin !== window.location.origin) return `/media-proxy${u.pathname}${u.search}`;
  } catch {
    /* URL tak valid → biarkan apa adanya */
  }
  return url;
}

// Ambil gambar → data-URI (base64); maks 10 dtk.
function urlToDataUrl(url) {
  return Promise.race([
    fetch(url, { mode: "cors" })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.blob();
      })
      .then(
        (blob) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          }),
      ),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 10000)),
  ]);
}

// Ubah logo di `.slip` menjadi data-URI; bila gagal (CORS/404), buang agar PDF
// tetap jadi.
async function inlineLogo(el) {
  const img = el.querySelector("img.slip-logo");
  if (!img) return;
  const src = img.getAttribute("src") || "";
  if (src.startsWith("data:")) return;
  try {
    img.setAttribute("src", await urlToDataUrl(viaProxy(src)));
  } catch {
    img.remove();
  }
}

// Tunggu semua <img> termuat (maks 10 dtk); yang gagal dibuang agar tidak
// menggagalkan render PDF.
function waitImages(el) {
  return Promise.all(
    [...el.querySelectorAll("img")].map((img) =>
      img.complete && img.naturalWidth
        ? Promise.resolve()
        : Promise.race([
            new Promise((res) => {
              img.onload = res;
              img.onerror = () => {
                img.remove();
                res();
              };
            }),
            new Promise((res) =>
              setTimeout(() => {
                img.remove();
                res();
              }, 10000),
            ),
          ]),
    ),
  );
}

// Render `.slip` di luar layar lalu unduh sebagai PDF A4 via html2pdf (lazy-import
// agar tak membebani bundle utama). Tampilan identik pratinjau (markup + CSS sama).
async function renderAndDownload(payslip, employee) {
  const emp = adaptEmployee(payslip, employee);
  const slip = SlipGaji.build(payslip, emp);
  if (!slip.isFinal) throw new Error("Slip belum final.");

  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-99999px;top:0;background:#fff;";
  holder.innerHTML = `<style>${PAYSLIP_CSS}${PDF_OVERRIDE_CSS}</style>${SlipGaji.render(
    slip,
    { apiHost: window.location.origin },
  )}`;
  document.body.append(holder);
  const el = holder.querySelector(".slip");
  try {
    await inlineLogo(el);
    await waitImages(el);
    const mod = await import("html2pdf.js");
    const html2pdf = mod.default || mod;
    await html2pdf()
      .set({
        filename: `${SlipGaji.title(slip)}.pdf`,
        margin: 0,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] },
      })
      .from(el)
      .save();
  } finally {
    holder.remove();
  }
}

export function usePayslipPrint() {
  const toast = useToastStore();
  const { client } = useApolloClient();
  const printing = ref(false);

  // Bangun view model lalu buka dialog cetak (iframe). Melempar bila gagal.
  async function renderAndPrint(payslip, employee) {
    const emp = adaptEmployee(payslip, employee);
    const slip = SlipGaji.build(payslip, emp);
    await SlipGaji.print(slip, PAYSLIP_CSS, { apiHost: window.location.origin });
  }

  // `employee` opsional: slip admin membawa `payslip.employee`; slip milik sendiri
  // (Profil Saya) tidak, jadi diteruskan terpisah dari GET_MY_PAYSLIPS.
  async function print(payslip, employee) {
    if (!payslip || printing.value) return false;
    printing.value = true;
    try {
      await renderAndPrint(payslip, employee ?? payslip.employee ?? null);
      return true;
    } catch (e) {
      toast.error(cleanMsg(e) || "Gagal menyiapkan slip gaji.");
      return false;
    } finally {
      printing.value = false;
    }
  }

  async function printById(id) {
    if (printing.value) return false;
    printing.value = true;
    try {
      const res = await client.query({
        query: GET_PAYSLIP,
        variables: { id: Number(id) },
        fetchPolicy: "network-only",
      });
      const data = res?.data?.getPayslip?.data;
      if (!data) {
        toast.error("Data slip tidak ditemukan.");
        return false;
      }
      await renderAndPrint(data, data.employee ?? null);
      return true;
    } catch (e) {
      toast.error(cleanMsg(e) || "Gagal memuat slip.");
      return false;
    } finally {
      printing.value = false;
    }
  }

  // Unduh PDF langsung (tanpa dialog cetak).
  async function download(payslip, employee) {
    if (!payslip || printing.value) return false;
    printing.value = true;
    try {
      await renderAndDownload(payslip, employee ?? payslip.employee ?? null);
      return true;
    } catch (e) {
      toast.error(cleanMsg(e) || "Gagal mengunduh slip gaji.");
      return false;
    } finally {
      printing.value = false;
    }
  }

  async function downloadById(id) {
    if (printing.value) return false;
    printing.value = true;
    try {
      const res = await client.query({
        query: GET_PAYSLIP,
        variables: { id: Number(id) },
        fetchPolicy: "network-only",
      });
      const data = res?.data?.getPayslip?.data;
      if (!data) {
        toast.error("Data slip tidak ditemukan.");
        return false;
      }
      await renderAndDownload(data, data.employee ?? null);
      return true;
    } catch (e) {
      toast.error(cleanMsg(e) || "Gagal memuat slip.");
      return false;
    } finally {
      printing.value = false;
    }
  }

  return { print, printById, download, downloadById, renderHtml, printing };
}

export { renderHtml };
