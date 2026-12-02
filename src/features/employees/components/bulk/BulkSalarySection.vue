<script setup>
// Section "Struktur Gaji" pada halaman Ubah Massal. BUAT struktur gaji baru untuk
// banyak karyawan sekaligus via createEmployeeSalaryBulk (nilai sama ke semua).
// Tiap karyawan terpilih dibuatkan 1 record struktur gaji dengan isian form +
// daftar komponen yang sama. Catatan: ini MENAMBAH record baru, bukan mengganti
// struktur lama. Karyawan terpilih diterima lewat prop `picked` dari induk.
import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { BanknotesIcon, PlusIcon, TrashIcon, ArrowPathIcon, ExclamationTriangleIcon } from "@heroicons/vue/24/outline";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useSalaryComponentTypeSearch } from "@/features/salaryComponentTypes/composables/useSalaryComponentTypeSearch";
import { categoryLabel, categoryBadgeClass } from "@/features/salaryComponentTypes/constants";
import { useBulkSalaryWrite } from "../../composables/useBulkSalaryWrite";
import { LIST_EMPLOYEE_SALARY_SUMMARY } from "../../graphql/salary.queries";
import { formatDate } from "@/shared/utils/format";

const props = defineProps({
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { applyBulk, submitting } = useBulkSalaryWrite();

// ── Kondisi awal: struktur gaji AKTIF karyawan terpilih ─────────────────────
const pickedIdNums = computed(() =>
  props.picked.map((p) => Number(p.id)).filter((n) => Number.isInteger(n) && n > 0),
);
// Ambil SEMUA struktur (aktif & tidak aktif/lewat) agar user tetap melihat
// struktur lama meski tidak aktif — jangan filter isActive di sini.
const { result: salaryResult, loading: salaryLoading, refetch: refetchSalary } = useQuery(
  LIST_EMPLOYEE_SALARY_SUMMARY,
  () => ({ params: { employeeIds: pickedIdNums.value, page: 1, pageSize: 500 } }),
  () => ({ enabled: pickedIdNums.value.length > 0, fetchPolicy: "cache-and-network" }),
);
// Peta employeeId → semua struktur miliknya.
const salariesByEmp = computed(() => {
  const map = {};
  for (const s of salaryResult.value?.listEmployeeSalary?.data?.results ?? []) {
    const eid = Number(s.employee?.id);
    if (Number.isInteger(eid)) (map[eid] ||= []).push(s);
  }
  return map;
});
// Struktur yang ditampilkan per karyawan: utamakan yang AKTIF; bila tak ada,
// ambil yang effectiveDate terbaru (sebagai "struktur terakhir, tidak aktif").
function pickDisplay(list) {
  if (!list?.length) return { salary: null, active: false };
  const active = list.find((s) => s.isActive);
  if (active) return { salary: active, active: true };
  const latest = [...list].sort((a, b) =>
    String(b.effectiveDate || "").localeCompare(String(a.effectiveDate || "")),
  )[0];
  return { salary: latest ?? null, active: false };
}
const currentSalaryRows = computed(() =>
  props.picked.map((p) => {
    const d = pickDisplay(salariesByEmp.value[Number(p.id)]);
    return { id: p.id, name: p.name, salary: d.salary, active: d.active };
  }),
);
// Mode aksi:
//  'add' = tambah komponen ke struktur AKTIF yang ada (karyawan tanpa struktur
//          aktif tetap dibuatkan baru). GAGAL bila struktur terkunci periode
//          payroll yang sudah submitted/finalized (backend menolak edit).
//  'new' = buat struktur effective-dated BARU untuk SEMUA karyawan terpilih
//          (tak ada update) — selalu aman, dipakai saat struktur aktif terkunci
//          atau memang ingin memulai periode gaji baru.
const mode = ref("add");
const updateTargets = computed(() =>
  mode.value === "new" ? [] : currentSalaryRows.value.filter((r) => r.active),
);
const createTargets = computed(() =>
  mode.value === "new"
    ? currentSalaryRows.value
    : currentSalaryRows.value.filter((r) => !r.active),
);
// Apakah baris ini akan DIBUATKAN struktur baru (bukan ditambah ke struktur aktif).
const willCreate = (row) => mode.value === "new" || !row.active;
// Karyawan yang punya struktur TAPI tidak aktif (lama/lewat) — untuk info.
const inactiveOnlyCount = computed(
  () => currentSalaryRows.value.filter((r) => !r.active && r.salary).length,
);

// Periode pembayaran — String bebas di backend; daftar ini sekadar pilihan UI
// (samakan dgn EmployeeSalaryCard).
const PAY_PERIODS = [
  { value: "MONTHLY", label: "Bulanan" },
  { value: "WEEKLY", label: "Mingguan" },
  { value: "DAILY", label: "Harian" },
];

const blankForm = () => ({
  effectiveDate: "",
  payPeriod: "MONTHLY",
  currency: "IDR",
  paymentMethod: "",
  isActive: true,
  notes: "",
});
const form = ref(blankForm());

// ── Baris komponen ──────────────────────────────────────────────────────────
const { options: componentOptions, loading: componentLoading, setSearch: setComponentSearch } =
  useSalaryComponentTypeSearch();

function blankRow() {
  return { componentTypeId: "", value: "", notes: "" };
}
const rows = ref([blankRow()]);
function addRow() {
  rows.value.push(blankRow());
}
function removeRow(i) {
  rows.value.splice(i, 1);
  if (!rows.value.length) rows.value = [blankRow()];
}

// Komponen valid (siap kirim).
const validComponents = computed(() =>
  rows.value
    .filter((r) => r.componentTypeId && String(r.value).trim() !== "")
    .map((r) => ({
      componentTypeId: Number(r.componentTypeId),
      value: Number(r.value),
      notes: r.notes?.trim() || null,
    })),
);
const estimatedTotal = computed(() =>
  validComponents.value.reduce((sum, c) => (Number.isFinite(c.value) ? sum + c.value : sum), 0),
);

// Konflik tipe (hanya relevan di mode 'add' / update): komponen baru yang tipenya
// SUDAH ADA di struktur aktif karyawan — backend tak bisa menambah ganda (unique
// constraint), jadi komponen itu akan dilewati. Dipakai untuk peringatan di UI.
const typeConflicts = computed(() => {
  if (mode.value === "new") return [];
  const newTypeIds = validComponents.value.map((c) => c.componentTypeId);
  if (!newTypeIds.length) return [];
  const out = [];
  for (const r of updateTargets.value) {
    const existing = new Set(
      (r.salary.components ?? []).map((c) => Number(c.componentType?.id)).filter(Boolean),
    );
    const dup = newTypeIds.filter((id) => existing.has(id)).length;
    if (dup) out.push({ name: r.name, count: dup });
  }
  return out;
});

// ── Submit ──────────────────────────────────────────────────────────────────
const notifyEmail = ref("");
// Error per-baris dari backend (all-or-nothing per fase) — ditampilkan sbg banner
// + dipakai menandai kartu karyawan yang gagal; editan dipertahankan utk diperbaiki.
const lastRowErrors = ref([]);
const failedNames = computed(() => new Set(lastRowErrors.value.map((e) => e.label)));

const canApply = computed(() => {
  if (submitting.value || !props.picked.length || !validComponents.value.length) return false;
  // Tanggal berlaku hanya wajib bila ada karyawan yang perlu DIBUATKAN struktur baru.
  if (createTargets.value.length && !form.value.effectiveDate) return false;
  return true;
});

async function onApply() {
  if (!canApply.value) return;
  const f = form.value;
  const newComps = validComponents.value;
  lastRowErrors.value = [];

  // Karyawan belum punya struktur → buat baru (createEmployeeSalaryBulk).
  // `createLabels` sejajar createItems → menamai baris yang gagal dari pesan backend.
  const createItems = createTargets.value.map((r) => ({
    employeeId: Number(r.id),
    effectiveDate: f.effectiveDate,
    payPeriod: f.payPeriod || null,
    currency: f.currency?.trim() || null,
    paymentMethod: f.paymentMethod?.trim() || null,
    isActive: !!f.isActive,
    notes: f.notes?.trim() || null,
    components: newComps,
  }));
  const createLabels = createTargets.value.map((r) => r.name);

  // Karyawan sudah punya struktur AKTIF → TAMBAH komponen baru ke record itu
  // (updateEmployeeSalaryBulk). PENTING: backend meng-INSERT komponen yang dikirim
  // (bukan replace) & ada unique constraint (salary, componentType) → JANGAN kirim
  // ulang komponen lama (duplikat → error). Update hanya kirim {id, components-baru}
  // (field lain tak berubah → tak dikirim). Karyawan tanpa komponen baru dibuang.
  // `updateLabels` dibangun sejajar updateItems (urutan harus sama setelah filter).
  const updateItems = [];
  const updateLabels = [];
  for (const r of updateTargets.value) {
    const existingTypes = new Set(
      (r.salary.components ?? []).map((c) => Number(c.componentType?.id)).filter(Boolean),
    );
    const toAdd = newComps.filter((c) => !existingTypes.has(c.componentTypeId));
    if (!toAdd.length) continue;
    updateItems.push({ id: Number(r.salary.id), components: toAdd });
    updateLabels.push(r.name);
  }

  const result = await applyBulk({
    createItems,
    updateItems,
    createLabels,
    updateLabels,
    notifyEmail: notifyEmail.value,
  });
  if (result) {
    lastRowErrors.value = result.rowErrors ?? [];
    // Set isActive baru otomatis menonaktifkan struktur aktif lain (backend) → refetch,
    // jangan patch lokal.
    await refetchSalary();
    // Reset isian HANYA bila sukses penuh; bila ada baris gagal, biarkan editan agar
    // user bisa perbaiki & kirim ulang (all-or-nothing per fase).
    if (!result.rowErrors?.length) {
      form.value = blankForm();
      rows.value = [blankRow()];
    }
    emit("applied", result);
  }
}

const money = (v) =>
  Number.isFinite(Number(v))
    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(v))
    : "0";

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
const subHeadCls = "text-[11px] font-semibold uppercase tracking-wider text-slate-400";
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-start gap-3 rounded-xl border border-mahir-border bg-mahir-primary-soft/40 px-4 py-3">
      <span class="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-mahir-primary-soft text-mahir-primary">
        <BanknotesIcon class="h-5 w-5" />
      </span>
      <div class="space-y-1 text-[12.5px] leading-relaxed">
        <p class="text-slate-600">
          Pilih <b class="font-semibold text-slate-700">mode</b>, isi komponen gaji, lalu <b class="font-semibold text-slate-700">Terapkan</b>.
          Tiap karyawan diberi tanda aksi di daftar <b class="font-semibold text-slate-700">"Struktur gaji saat ini"</b> — dibuatkan struktur baru, atau komponen ditambahkan ke struktur aktifnya.
        </p>
        <p class="text-slate-500">
          Menambah ke struktur aktif hanya untuk tipe komponen yang <b class="font-semibold text-slate-600">belum ada</b>. Untuk mengubah nilai komponen yang sudah ada, edit struktur gaji karyawan itu langsung.
        </p>
      </div>
    </div>

    <!-- Mode aksi: tambah ke struktur aktif vs buat struktur baru untuk semua -->
    <div v-if="picked.length">
      <h4 :class="subHeadCls">Mode</h4>
      <div class="mt-2 inline-flex rounded-lg border border-mahir-border bg-slate-50 p-0.5">
        <button
          type="button"
          class="rounded-md px-3.5 py-1.5 text-[13px] font-medium transition"
          :class="mode === 'add' ? 'bg-white text-mahir-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'"
          @click="mode = 'add'"
        >
          Tambah ke struktur aktif
        </button>
        <button
          type="button"
          class="rounded-md px-3.5 py-1.5 text-[13px] font-medium transition"
          :class="mode === 'new' ? 'bg-white text-mahir-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'"
          @click="mode = 'new'"
        >
          Buat struktur baru
        </button>
      </div>
      <p class="mt-2 text-[12px] leading-relaxed text-slate-500">
        <template v-if="mode === 'add'">
          Komponen ditambahkan ke struktur <b class="font-semibold text-slate-600">aktif</b> yang ada; karyawan tanpa struktur aktif tetap dibuatkan baru.
          <span class="text-amber-600">Akan gagal bila struktur terkunci periode payroll yang sudah final — pakai "Buat struktur baru".</span>
        </template>
        <template v-else>
          Semua karyawan terpilih dibuatkan struktur <b class="font-semibold text-slate-600">baru</b> dengan tanggal berlaku di bawah — aman untuk struktur yang terkunci payroll final.
        </template>
      </p>
    </div>

    <!-- Kondisi awal: struktur gaji karyawan terpilih (aktif & tidak aktif) -->
    <div v-if="picked.length">
      <div class="mb-2 flex items-center gap-2">
        <h4 :class="subHeadCls">Struktur gaji saat ini</h4>
        <ArrowPathIcon v-if="salaryLoading" class="h-3.5 w-3.5 animate-spin text-slate-300" />
      </div>
      <div
        v-if="inactiveOnlyCount && mode === 'add'"
        class="mb-2 flex items-start gap-2 rounded-xl border border-mahir-border bg-slate-50 px-3.5 py-2.5 text-[12.5px] text-slate-600"
      >
        <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 flex-none text-slate-400" />
        <span><b>{{ inactiveOnlyCount }}</b> karyawan punya struktur lama yang <b>tidak aktif</b> (ditandai di bawah) — karena tak ada struktur aktif, mereka akan <b>dibuatkan struktur baru</b>.</span>
      </div>
      <div class="max-h-80 divide-y divide-mahir-border overflow-y-auto rounded-xl border border-mahir-border">
        <div
          v-for="row in currentSalaryRows"
          :key="row.id"
          class="px-3 py-2.5"
          :class="failedNames.has(row.name) ? 'bg-rose-50/60' : ''"
        >
          <div class="flex flex-wrap items-center gap-2">
            <span class="w-40 flex-none truncate text-[13px] font-medium text-slate-700" :title="row.name">{{ row.name }}</span>
            <!-- Status struktur -->
            <span v-if="row.active" class="inline-flex items-center gap-1.5 rounded bg-emerald-50 px-2 py-0.5 text-[11.5px] font-medium text-emerald-700">
              Aktif · berlaku {{ formatDate(row.salary.effectiveDate) }}
              <span v-if="row.salary.takeHome != null" class="text-emerald-600/80">· THP {{ row.salary.currency || 'IDR' }} {{ money(row.salary.takeHome) }}</span>
            </span>
            <span v-else-if="row.salary" class="inline-flex items-center gap-1.5 rounded bg-amber-50 px-2 py-0.5 text-[11.5px] font-medium text-amber-700">
              Tidak aktif · berlaku {{ formatDate(row.salary.effectiveDate) }}
            </span>
            <span v-else class="text-[12px] italic text-slate-400">— belum ada struktur —</span>
            <!-- Tanda aksi yang akan dilakukan -->
            <span
              class="ml-auto inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="willCreate(row) ? 'bg-mahir-primary-soft/70 text-mahir-primary' : 'bg-sky-50 text-sky-600'"
            >
              {{ willCreate(row) ? '→ struktur baru dibuat' : '→ komponen ditambahkan' }}
            </span>
          </div>
          <!-- Komponen gaji struktur yang ditampilkan -->
          <div v-if="row.salary" class="mt-1.5 flex flex-wrap gap-1 pl-0 sm:pl-[10.5rem]">
            <span
              v-for="c in row.salary.components"
              :key="c.id"
              class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] font-medium"
              :class="categoryBadgeClass(c.componentType?.category)"
              :title="categoryLabel(c.componentType?.category)"
            >
              {{ c.componentType?.name }}<span v-if="c.componentType?.code" class="opacity-60">({{ c.componentType.code }})</span>:
              {{ money(c.value) }}
            </span>
            <span v-if="!row.salary.components?.length" class="text-[11.5px] italic text-slate-400">tanpa komponen</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Detail struktur -->
    <div>
      <h4 :class="subHeadCls">Detail struktur</h4>
      <div class="mt-2 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label :class="labelCls">Tanggal Berlaku <span class="text-rose-500">*</span></label>
          <input v-model="form.effectiveDate" type="date" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Periode Pembayaran</label>
          <select v-model="form.payPeriod" :class="fieldCls">
            <option v-for="p in PAY_PERIODS" :key="p.value" :value="p.value">{{ p.label }}</option>
          </select>
        </div>
        <div>
          <label :class="labelCls">Mata Uang</label>
          <input v-model="form.currency" type="text" placeholder="IDR" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Metode Pembayaran</label>
          <input v-model="form.paymentMethod" type="text" placeholder="mis. Transfer Bank" :class="fieldCls" />
        </div>
        <div class="md:col-span-2">
          <label :class="labelCls">Catatan</label>
          <textarea v-model="form.notes" rows="2" placeholder="Opsional" :class="fieldCls"></textarea>
        </div>
        <label
          for="bulk-salary-active"
          class="md:col-span-2 flex cursor-pointer items-center gap-2.5 rounded-lg border border-mahir-border px-3 py-2.5"
        >
          <input id="bulk-salary-active" v-model="form.isActive" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-mahir-primary focus:ring-mahir-primary" />
          <span class="text-sm font-medium text-slate-700">Jadikan struktur aktif</span>
          <span class="text-[12px] text-slate-400">— struktur ini dipakai untuk perhitungan gaji berjalan</span>
        </label>
      </div>
    </div>

    <!-- Komponen -->
    <div>
      <div class="flex items-center justify-between">
        <h4 :class="subHeadCls">Komponen gaji <span class="text-rose-500">*</span></h4>
        <span class="text-[11.5px] text-slate-400">Estimasi total: {{ money(estimatedTotal) }}</span>
      </div>
      <div class="mt-2 space-y-2">
        <div
          v-for="(r, i) in rows"
          :key="i"
          class="flex flex-col gap-2 rounded-xl border border-mahir-border p-2.5 sm:flex-row sm:items-start"
        >
          <div class="min-w-0 flex-1">
            <SearchableSelect
              v-model="r.componentTypeId"
              :options="componentOptions"
              :loading="componentLoading"
              placeholder="Pilih komponen…"
              search-placeholder="Cari komponen…"
              @search="setComponentSearch"
            />
          </div>
          <input
            v-model="r.value"
            type="number"
            min="0"
            step="0.01"
            placeholder="Nominal"
            class="w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary sm:w-40"
          />
          <input
            v-model="r.notes"
            type="text"
            placeholder="Catatan (opsional)"
            class="w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary sm:w-44"
          />
          <button
            type="button"
            class="inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-mahir-danger"
            title="Hapus baris"
            @click="removeRow(i)"
          >
            <TrashIcon class="h-4 w-4" />
          </button>
        </div>
      </div>
      <button
        type="button"
        class="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-mahir-border px-3 py-1.5 text-[13px] font-semibold text-slate-600 hover:bg-slate-50"
        @click="addRow"
      >
        <PlusIcon class="h-4 w-4" /> Tambah komponen
      </button>
    </div>

    <!-- Peringatan: tipe komponen sudah ada di struktur aktif (akan dilewati) -->
    <div
      v-if="typeConflicts.length"
      class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800"
    >
      <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 flex-none text-amber-500" />
      <span>
        Sebagian komponen tipenya <b>sudah ada</b> di struktur aktif
        <b>{{ typeConflicts.map((c) => c.name).join(", ") }}</b> — komponen itu <b>dilewati</b> (tak bisa ditambah ganda ke struktur yang sama). Untuk mengubah nilainya, edit struktur gaji karyawan tersebut langsung, atau pakai mode "Buat struktur baru".
      </span>
    </div>

    <!-- Error per-baris dari backend (fase yang gagal = tak ada yang tersimpan) -->
    <div
      v-if="lastRowErrors.length"
      class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12.5px] text-rose-700"
    >
      <div class="mb-1 flex items-center gap-1.5 font-semibold">
        <ExclamationTriangleIcon class="h-4 w-4 flex-none" />
        {{ lastRowErrors.length }} baris gagal disimpan — perbaiki lalu kirim ulang:
      </div>
      <ul class="ml-5 list-disc space-y-0.5">
        <li v-for="(e, i) in lastRowErrors" :key="i">
          <b class="font-semibold">{{ e.label }}</b>: {{ e.message }}
        </li>
      </ul>
    </div>

    <!-- Notifikasi + aksi -->
    <div class="border-t border-mahir-border pt-4">
      <label :class="labelCls">
        Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
      </label>
      <input v-model="notifyEmail" type="email" placeholder="nama@perusahaan.com" :class="fieldCls" />
    </div>

    <div class="flex items-center justify-between gap-3">
      <p v-if="!picked.length" class="text-[12.5px] text-slate-500">Pilih karyawan dulu di atas.</p>
      <p v-else-if="!validComponents.length" class="text-[12.5px] text-slate-500">Tambah minimal satu komponen (dengan nominal).</p>
      <p v-else-if="createTargets.length && !form.effectiveDate" class="text-[12.5px] text-slate-500">Isi tanggal berlaku (untuk {{ createTargets.length }} karyawan yang dibuatkan baru).</p>
      <span v-else class="text-[12.5px] text-slate-400">
        <template v-if="createTargets.length">{{ createTargets.length }} dibuat</template>
        <template v-if="createTargets.length && updateTargets.length"> · </template>
        <template v-if="updateTargets.length">{{ updateTargets.length }} ditambah</template>
      </span>
      <button
        type="button"
        :disabled="!canApply"
        class="inline-flex flex-none items-center gap-1.5 rounded-lg bg-mahir-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        @click="onApply"
      >
        <ArrowPathIcon v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ submitting ? "Menyimpan…" : (picked.length ? `Terapkan ke ${picked.length} karyawan` : "Terapkan") }}
      </button>
    </div>
  </div>
</template>
