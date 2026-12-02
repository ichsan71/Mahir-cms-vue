<script setup>
// Section "Pajak" pada halaman Ubah Massal. Info pajak 1:1 per karyawan → KARTU
// PER-KARYAWAN (satu kartu tiap karyawan terpilih, tidak bisa tambah). Kartu
// di-PREFILL dari info pajak existing sehingga data lama langsung tampil & bisa
// diedit. Simpan: karyawan sudah punya info pajak → updateEmployeeTaxInfoBulk (id
// record); belum → createEmployeeTaxInfoBulk. Hanya kartu yang BERUBAH / baru-terisi
// yang disimpan. `picked` dari induk.
import { ref, computed, watch } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { DocumentTextIcon, ArrowPathIcon } from "@heroicons/vue/24/outline";
import { useBulkTaxInfoWrite } from "../../composables/useBulkTaxInfoWrite";
import { LIST_EMPLOYEE_TAX_INFO_SUMMARY } from "../../graphql/taxInfo.queries";

const props = defineProps({
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { applyBulk, submitting } = useBulkTaxInfoWrite();

// Status PTKP & metode pajak umum (String bebas di backend) — samakan dgn EmployeeTaxInfoCard.
const PTKP_STATUSES = [
  "TK/0", "TK/1", "TK/2", "TK/3",
  "K/0", "K/1", "K/2", "K/3",
  "K/I/0", "K/I/1", "K/I/2", "K/I/3",
];
const TAX_METHODS = [
  { value: "GROSS", label: "Gross (pajak ditanggung karyawan)" },
  { value: "GROSS_UP", label: "Gross Up (tunjangan pajak)" },
  { value: "NETT", label: "Nett (pajak ditanggung perusahaan)" },
];

// ── Info pajak existing karyawan terpilih ───────────────────────────────────
const pickedIdNums = computed(() =>
  props.picked.map((p) => Number(p.id)).filter((n) => Number.isInteger(n) && n > 0),
);
const { result, loading, refetch } = useQuery(
  LIST_EMPLOYEE_TAX_INFO_SUMMARY,
  () => ({ params: { employeeIds: pickedIdNums.value, page: 1, pageSize: 500 } }),
  () => ({ enabled: pickedIdNums.value.length > 0, fetchPolicy: "cache-and-network" }),
);
// Peta employeeId → info pajak (1:1, ambil record pertama).
const taxByEmp = computed(() => {
  const map = {};
  for (const t of result.value?.listEmployeeTaxInfo?.data?.results ?? []) {
    const eid = Number(t.employee?.id);
    if (Number.isInteger(eid) && !map[eid]) map[eid] = t;
  }
  return map;
});

// ── Form per karyawan (prefill dari existing) ───────────────────────────────
const rowsByEmp = ref({});
const seededEmp = ref(new Set());

const dateOnly = (v) => (v ? String(v).slice(0, 10) : "");
function rowFromTax(t) {
  return {
    npwp: t?.npwp ?? "",
    npwpRegisteredDate: dateOnly(t?.npwpRegisteredDate),
    isNpwpActive: t ? t.isNpwpActive ?? true : true,
    ptkpStatus: t?.ptkpStatus ?? "",
    taxMethod: t?.taxMethod ?? "GROSS",
    ptkpDependents: t?.ptkpDependents ?? "",
    existingId: t?.id ?? null,
    orig: null,
  };
}
const snap = (r) =>
  JSON.stringify({
    npwp: r.npwp,
    npwpRegisteredDate: r.npwpRegisteredDate,
    isNpwpActive: r.isNpwpActive,
    ptkpStatus: r.ptkpStatus,
    taxMethod: r.taxMethod,
    ptkpDependents: r.ptkpDependents,
  });

// Seed HANYA saat data settle (loading selesai), dipicu perubahan data / loading
// (BUKAN `picked`, agar karyawan baru tak di-seed dari data lama sebelum query tuntas).
watch(
  [taxByEmp, loading],
  () => {
    if (loading.value) return;
    for (const p of props.picked) {
      if (seededEmp.value.has(p.id)) continue;
      const row = rowFromTax(taxByEmp.value[p.id]);
      if (row.existingId) row.orig = snap(row);
      rowsByEmp.value[p.id] = row;
      seededEmp.value.add(p.id);
    }
  },
  { immediate: true },
);

// Reconcile saat pilihan berubah: bersihkan penanda seed karyawan yang dilepas.
watch(
  () => props.picked,
  () => {
    const pickedSet = new Set(props.picked.map((p) => p.id));
    for (const id of [...seededEmp.value]) if (!pickedSet.has(id)) seededEmp.value.delete(id);
  },
);

// ── Validitas & ringkasan ───────────────────────────────────────────────────
// "Ada data" untuk record BARU: NPWP / tgl / status PTKP / tanggungan terisi
// (taxMethod & isNpwpActive punya default → tak memicu create sendirian).
function rowHasData(r) {
  return !!(
    String(r.npwp).trim() ||
    r.npwpRegisteredDate ||
    String(r.ptkpStatus).trim() ||
    String(r.ptkpDependents).trim()
  );
}
function actionableFor(id) {
  const r = rowsByEmp.value[id];
  if (!r) return false;
  return r.existingId ? snap(r) !== r.orig : rowHasData(r);
}
const actionable = computed(() => props.picked.filter((p) => actionableFor(p.id)));
const createCount = computed(() => actionable.value.filter((p) => !rowsByEmp.value[p.id]?.existingId).length);
const updateCount = computed(() => actionable.value.filter((p) => rowsByEmp.value[p.id]?.existingId).length);

const notifyEmail = ref("");
const canApply = computed(() => !submitting.value && actionable.value.length > 0);

function fieldsOf(r) {
  const dep = Number(r.ptkpDependents);
  return {
    npwp: String(r.npwp).trim() || null,
    npwpRegisteredDate: r.npwpRegisteredDate || null,
    isNpwpActive: !!r.isNpwpActive,
    ptkpStatus: String(r.ptkpStatus).trim() || null,
    taxMethod: String(r.taxMethod).trim() || null,
    ptkpDependents:
      Number.isFinite(dep) && String(r.ptkpDependents).trim() !== "" ? dep : null,
  };
}

async function onApply() {
  if (!canApply.value) return;
  const createItems = [];
  const updateItems = [];
  for (const p of props.picked) {
    if (!actionableFor(p.id)) continue;
    const r = rowsByEmp.value[p.id];
    if (r.existingId) updateItems.push({ id: Number(r.existingId), ...fieldsOf(r) });
    else createItems.push({ employeeId: Number(p.id), ...fieldsOf(r) });
  }

  const res = await applyBulk({ createItems, updateItems, notifyEmail: notifyEmail.value });
  if (res) {
    rowsByEmp.value = {};
    seededEmp.value = new Set();
    notifyEmail.value = "";
    await refetch();
    emit("applied", res);
  }
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-2.5 py-1.5 text-[13px] focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const miniLabelCls = "mb-0.5 block text-[11px] font-medium text-slate-400";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <div class="space-y-6">
    <!-- Intro info-card -->
    <div class="flex items-start gap-3 rounded-xl border border-mahir-border bg-mahir-primary-soft/40 px-4 py-3.5">
      <span class="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-mahir-primary-soft text-mahir-primary">
        <DocumentTextIcon class="h-5 w-5" />
      </span>
      <div class="min-w-0 text-[12.5px] leading-relaxed">
        <p class="mb-1.5 font-semibold text-slate-700">Perbarui info pajak banyak karyawan sekaligus</p>
        <ol class="space-y-1 text-slate-600">
          <li><b class="font-semibold text-mahir-primary">1.</b> Pilih karyawan di kolom atas — info pajak mereka tampil otomatis (terisi) di bawah.</li>
          <li><b class="font-semibold text-mahir-primary">2.</b> Ubah kartu yang perlu (tiap karyawan punya satu info pajak).</li>
          <li><b class="font-semibold text-mahir-primary">3.</b> Klik <b class="font-semibold text-slate-700">Terapkan</b> — hanya kartu yang berubah / baru terisi yang disimpan.</li>
        </ol>
      </div>
    </div>

    <!-- Daftar kartu pajak -->
    <div>
      <div class="mb-2 flex items-center gap-2">
        <h4 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Info pajak per karyawan</h4>
        <span v-if="picked.length" class="text-[11px] text-slate-400">({{ picked.length }})</span>
        <ArrowPathIcon v-if="loading" class="h-3.5 w-3.5 animate-spin text-slate-300" />
      </div>

      <p
        v-if="!picked.length"
        class="rounded-xl border border-dashed border-mahir-border px-4 py-8 text-center text-[13px] text-slate-400"
      >
        Pilih karyawan dulu di atas.
      </p>

      <div v-else class="max-h-[34rem] space-y-3 overflow-y-auto">
        <div
          v-for="p in picked"
          :key="p.id"
          class="rounded-xl border border-mahir-border p-3.5"
        >
          <div class="mb-2.5 flex items-center justify-between gap-2">
            <span class="text-[13.5px] font-semibold text-slate-800">{{ p.name }}</span>
            <span
              v-if="rowsByEmp[p.id]?.existingId"
              class="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-600"
            >perbarui data</span>
            <span
              v-else
              class="inline-flex items-center rounded-full bg-mahir-primary-soft/70 px-2 py-0.5 text-[11px] font-medium text-mahir-primary"
            >data baru</span>
          </div>

          <template v-if="rowsByEmp[p.id]">
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div class="col-span-2">
                <span :class="miniLabelCls">NPWP</span>
                <input v-model="rowsByEmp[p.id].npwp" type="text" placeholder="Nomor NPWP" :class="fieldCls" />
              </div>
              <div>
                <span :class="miniLabelCls">Tgl Terdaftar</span>
                <input v-model="rowsByEmp[p.id].npwpRegisteredDate" type="date" :class="fieldCls" />
              </div>
              <label class="flex items-center gap-1.5 self-end pb-1.5 text-[12.5px] text-slate-600">
                <input v-model="rowsByEmp[p.id].isNpwpActive" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-mahir-primary focus:ring-mahir-primary" />
                NPWP aktif
              </label>
              <div>
                <span :class="miniLabelCls">Status PTKP</span>
                <select v-model="rowsByEmp[p.id].ptkpStatus" :class="fieldCls">
                  <option value="">—</option>
                  <option v-for="s in PTKP_STATUSES" :key="s" :value="s">{{ s }}</option>
                </select>
              </div>
              <div>
                <span :class="miniLabelCls">Tanggungan</span>
                <input v-model="rowsByEmp[p.id].ptkpDependents" type="number" min="0" placeholder="0" :class="fieldCls" />
              </div>
              <div class="col-span-2">
                <span :class="miniLabelCls">Metode Pajak</span>
                <select v-model="rowsByEmp[p.id].taxMethod" :class="fieldCls">
                  <option v-for="m in TAX_METHODS" :key="m.value" :value="m.value">{{ m.label }}</option>
                </select>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Notifikasi -->
    <div class="border-t border-mahir-border pt-4">
      <label :class="labelCls">
        Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
      </label>
      <div class="sm:max-w-sm">
        <input v-model="notifyEmail" type="email" placeholder="nama@perusahaan.com" :class="fieldCls" />
      </div>
    </div>

    <!-- Aksi -->
    <div class="flex items-center justify-between gap-3">
      <p v-if="!picked.length" class="text-[12.5px] text-slate-500">Pilih karyawan dulu di atas.</p>
      <p v-else-if="!actionable.length" class="text-[12.5px] text-slate-500">Belum ada perubahan untuk disimpan.</p>
      <span v-else class="text-[12.5px] text-slate-400">
        <template v-if="createCount">{{ createCount }} dibuat</template>
        <template v-if="createCount && updateCount"> · </template>
        <template v-if="updateCount">{{ updateCount }} diperbarui</template>
      </span>
      <button
        type="button"
        :disabled="!canApply"
        class="inline-flex flex-none items-center gap-1.5 rounded-lg bg-mahir-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        @click="onApply"
      >
        <ArrowPathIcon v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ submitting ? "Menyimpan…" : (actionable.length ? `Terapkan (${actionable.length})` : "Terapkan") }}
      </button>
    </div>
  </div>
</template>
