import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_EMPLOYEE_SALARY_BULK,
  UPDATE_EMPLOYEE_SALARY_BULK,
} from "../graphql/salary.queries";
import { useToastStore } from "@/stores/toast.store";

function rawMessage(e) {
  return e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
}
// Buang prefix [GATEWAY ERROR] & "GraphQL error:".
function cleanMessage(raw) {
  return String(raw)
    .replace(/^\[GATEWAY ERROR\]\s*/i, "")
    .replace(/^GraphQL error:\s*/i, "")
    .trim();
}
// Parse pesan error per-baris backend "row N: pesan" (N 1-based di array items).
// Tangani pemisah newline maupun bentuk list-string. Regex ini mungkin perlu
// disesuaikan setelah dites di staging (format wrapping belum pasti).
function parseRowErrors(raw) {
  const out = [];
  const re = /row\s+(\d+):\s*(.*?)(?=\s*(?:row\s+\d+:|$))/gis;
  const s = String(raw);
  let m;
  while ((m = re.exec(s))) {
    const message = m[2].replace(/['"\],]+$/, "").trim();
    out.push({ row: Number(m[1]), message });
  }
  return out;
}

// Layer logika tulis struktur gaji massal gabungan: karyawan BELUM punya struktur
// → createEmployeeSalaryBulk (record baru), karyawan SUDAH punya → updateEmployeeSalaryBulk
// (tambah komponen ke record existing). Sesuai aturan backend:
//  - kirim HANYA field yang berubah (update kita cuma kirim {id, components-baru});
//  - `components` = INSERT (bukan replace) → pemanggil hanya kirim tipe komponen baru;
//  - validasi klien: maks 1000 baris & tak ada id duplikat (hemat round-trip);
//  - respons punya `queued` (true bila >50 baris → diproses async, hasil via notifikasi/
//    email + `requestId`) & `count`;
//  - error = all-or-nothing per mutation; pesan diawali "[GATEWAY ERROR]" + daftar
//    "row N: ...". `createLabels`/`updateLabels` (nama karyawan sejajar items) dipakai
//    untuk menamai baris yang gagal.
// Mengembalikan { created, updated, queued, requestId, rowErrors, failed } — atau null
// bila gagal validasi klien.
export function useBulkSalaryWrite() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate: createMut } = useMutation(CREATE_EMPLOYEE_SALARY_BULK);
  const { mutate: updateMut } = useMutation(UPDATE_EMPLOYEE_SALARY_BULK);

  async function runPhase(mut, items, labels, email, pick) {
    try {
      const res = await mut({ items, notifyEmail: email });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const d = pick(res);
      if (!d) throw new Error("Respons kosong dari server.");
      return { ok: true, data: d };
    } catch (e) {
      const raw = rawMessage(e);
      const rowErrors = parseRowErrors(raw).map((r) => ({
        ...r,
        label: labels[r.row - 1] ?? `baris ${r.row}`,
      }));
      return { ok: false, message: cleanMessage(raw), rowErrors };
    }
  }

  async function applyBulk({
    createItems = [],
    updateItems = [],
    createLabels = [],
    updateLabels = [],
    notifyEmail,
  }) {
    if (submitting.value) return null;
    const total = createItems.length + updateItems.length;
    if (!total) {
      toast.error("Tidak ada karyawan untuk diproses.");
      return null;
    }
    // Validasi klien (backend juga menolak, ini hanya hemat round-trip).
    if (total > 1000) {
      toast.error(`Terlalu banyak baris (${total}). Maksimal 1000 sekali kirim.`);
      return null;
    }
    const ids = updateItems.map((it) => it.id);
    const dupIdx = ids.findIndex((id, i) => ids.indexOf(id) !== i);
    if (dupIdx !== -1) {
      toast.error(
        `Struktur gaji "${updateLabels[dupIdx] ?? `id ${ids[dupIdx]}`}" terkirim ganda. Periksa daftar.`,
      );
      return null;
    }

    submitting.value = true;
    const email = notifyEmail?.trim() || null;
    try {
      let created = 0;
      let updated = 0;
      let queued = false;
      let requestId = null;
      let failed = false;
      const rowErrors = [];
      const headMsgs = [];

      if (createItems.length) {
        const r = await runPhase(createMut, createItems, createLabels, email, (res) => res?.data?.createEmployeeSalaryBulk?.data);
        if (r.ok) {
          created = r.data.count ?? createItems.length;
          queued = queued || !!r.data.queued;
          requestId = requestId || r.data.requestId || null;
        } else {
          failed = true;
          if (r.message) headMsgs.push(r.message);
          rowErrors.push(...r.rowErrors);
        }
      }

      if (updateItems.length) {
        const r = await runPhase(updateMut, updateItems, updateLabels, email, (res) => res?.data?.updateEmployeeSalaryBulk?.data);
        if (r.ok) {
          updated = r.data.count ?? updateItems.length;
          queued = queued || !!r.data.queued;
          requestId = requestId || r.data.requestId || null;
        } else {
          failed = true;
          if (r.message) headMsgs.push(r.message);
          rowErrors.push(...r.rowErrors);
        }
      }

      // Toast error (bila ada fase yang gagal).
      if (failed) {
        const rowLines = rowErrors.map((r) => `${r.label}: ${r.message}`);
        // Bila error sudah terurai per-baris, pakai head ringkas (hindari ulang teks penuh).
        const head = rowErrors.length
          ? "Sebagian baris ditolak server"
          : headMsgs[0] || "Gagal menyimpan struktur gaji.";
        const detail = rowLines.length
          ? ` — ${rowLines.slice(0, 4).join("; ")}${rowLines.length > 4 ? ` (+${rowLines.length - 4} lagi)` : ""}`
          : "";
        toast.error(`${head}${detail}`);
      }

      // Toast sukses (bila ada yang tersimpan / diantrikan).
      if (created || updated || queued) {
        const parts = [];
        if (created) parts.push(`${created} struktur dibuat`);
        if (updated) parts.push(`${updated} struktur diperbarui`);
        const summary = parts.join(" & ");
        if (queued) {
          toast.success(`${summary || "Perubahan"} sedang diproses — hasil dikirim via notifikasi/email.`);
        } else {
          toast.success(`Berhasil — ${summary}.`);
        }
      }

      // Null hanya bila benar-benar tak ada yang tersimpan & semuanya gagal.
      if (!created && !updated && !queued && failed) return null;
      return { created, updated, queued, requestId, rowErrors, failed };
    } finally {
      submitting.value = false;
    }
  }

  return { applyBulk, submitting };
}
