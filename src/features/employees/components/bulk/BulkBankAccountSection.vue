<script setup>
// Section "Rekening Bank" pada halaman Ubah Massal. ROW-BUILDER: daftar baris
// rekening bebas — tiap baris memilih karyawan (dari yang dipilih di atas) + isi
// rekeningnya. SATU KARYAWAN BISA PUNYA BANYAK REKENING (tambah baris sebanyak
// perlu). Baris di-seed dari rekening existing karyawan terpilih (tampil & bisa
// diedit); karyawan tanpa rekening dapat satu baris kosong. Simpan: baris existing
// yang BERUBAH → updateEmployeeBankAccountBulk (id record); baris baru terisi →
// createEmployeeBankAccountBulk. Baris existing tak berubah dilewati.
import { ref, computed, watch } from "vue";
import { useQuery } from "@vue/apollo-composable";
import {
  BuildingLibraryIcon,
  ArrowPathIcon,
  StarIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/vue/24/outline";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useBulkBankAccountWrite } from "../../composables/useBulkBankAccountWrite";
import { LIST_EMPLOYEE_BANK_ACCOUNT_SUMMARY } from "../../graphql/bankAccount.queries";

const props = defineProps({
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { applyBulk, submitting } = useBulkBankAccountWrite();

// ── Rekening existing karyawan terpilih ─────────────────────────────────────
const pickedIdNums = computed(() =>
  props.picked.map((p) => Number(p.id)).filter((n) => Number.isInteger(n) && n > 0),
);
const { result, loading, refetch } = useQuery(
  LIST_EMPLOYEE_BANK_ACCOUNT_SUMMARY,
  () => ({ params: { employeeIds: pickedIdNums.value, page: 1, pageSize: 500 } }),
  () => ({ enabled: pickedIdNums.value.length > 0, fetchPolicy: "cache-and-network" }),
);
const accountsByEmp = computed(() => {
  const map = {};
  for (const a of result.value?.listEmployeeBankAccount?.data?.results ?? []) {
    const eid = Number(a.employee?.id);
    if (Number.isInteger(eid)) (map[eid] ||= []).push(a);
  }
  return map;
});

// Opsi & label karyawan (pool = yang dipilih di atas).
const employeeOptions = computed(() => props.picked.map((p) => ({ id: p.id, name: p.name })));
const pickedById = computed(() => {
  const map = {};
  for (const p of props.picked) map[p.id] = p;
  return map;
});

// ── Baris rekening (row-builder) ────────────────────────────────────────────
const rows = ref([]);
const seededEmp = ref(new Set());
let seq = 0;

function fieldsSnap(r) {
  return JSON.stringify({
    bankName: r.bankName,
    bankCode: r.bankCode,
    accountNumber: r.accountNumber,
    accountHolderName: r.accountHolderName,
    branchName: r.branchName,
    isPrimary: r.isPrimary,
  });
}
function makeRow({ employeeId = "", existing = null, name = "" }) {
  const r = {
    key: ++seq,
    employeeId,
    existingId: existing?.id ?? null,
    existingNum: existing?.accountNumber ?? null,
    existingPrimary: existing ? !!existing.isPrimary : false,
    bankName: existing?.bankName ?? "",
    bankCode: existing?.bankCode ?? "",
    accountNumber: existing?.accountNumber ?? "",
    accountHolderName: existing?.accountHolderName ?? (name || ""),
    branchName: existing?.branchName ?? "",
    isPrimary: existing ? !!existing.isPrimary : false,
    orig: null,
  };
  r.orig = existing ? fieldsSnap(r) : null;
  return r;
}

// Seed baris dari rekening existing — HANYA saat data settle (loading selesai),
// dipicu perubahan data / transisi loading (BUKAN perubahan `picked`, agar karyawan
// baru tak di-seed kosong dari data lama sebelum query-nya tuntas).
watch(
  [accountsByEmp, loading],
  () => {
    if (loading.value) return;
    for (const p of props.picked) {
      if (seededEmp.value.has(p.id)) continue;
      const list = accountsByEmp.value[p.id] ?? [];
      if (list.length) {
        for (const acc of list) rows.value.push(makeRow({ employeeId: p.id, existing: acc, name: p.name }));
      } else {
        rows.value.push(makeRow({ employeeId: p.id, name: p.name }));
      }
      seededEmp.value.add(p.id);
    }
  },
  { immediate: true },
);

// Reconcile saat pilihan berubah: buang baris milik karyawan yang tak lagi dipilih
// (baris tanpa karyawan tetap dibiarkan) + bersihkan penanda seed-nya.
watch(
  () => props.picked,
  () => {
    const pickedSet = new Set(props.picked.map((p) => p.id));
    rows.value = rows.value.filter((r) => r.employeeId === "" || pickedSet.has(r.employeeId));
    for (const id of [...seededEmp.value]) if (!pickedSet.has(id)) seededEmp.value.delete(id);
  },
);

function employeeHasOtherPrimary(row) {
  return rows.value.some(
    (r) => r.key !== row.key && r.employeeId !== "" && r.employeeId === row.employeeId && r.isPrimary,
  );
}
// Satu karyawan = maksimal satu rekening utama. Mencentang "Utama" di satu baris
// melepas centang baris lain milik karyawan yang sama.
function onPrimaryChange(row, checked) {
  row.isPrimary = checked;
  if (checked && row.employeeId !== "") {
    for (const r of rows.value) {
      if (r.key !== row.key && r.employeeId === row.employeeId) r.isPrimary = false;
    }
  }
}
function onRowEmployee(row, id) {
  row.employeeId = id;
  const p = pickedById.value[id];
  if (p && !row.accountHolderName.trim()) row.accountHolderName = p.name || "";
  // Hindari dua utama saat baris ini dipindah ke karyawan yang sudah punya utama.
  if (row.isPrimary && employeeHasOtherPrimary(row)) row.isPrimary = false;
}
function addRow() {
  rows.value.push(makeRow({}));
}
function removeRow(key) {
  rows.value = rows.value.filter((r) => r.key !== key);
}

// ── Validitas & ringkasan ───────────────────────────────────────────────────
function rowFilled(r) {
  return !!(r.employeeId && r.accountNumber.trim() && r.bankName.trim() && r.accountHolderName.trim());
}
function rowChanged(r) {
  if (r.orig == null) return true; // rekening baru
  return fieldsSnap(r) !== r.orig;
}
const actionable = computed(() => rows.value.filter((r) => rowFilled(r) && rowChanged(r)));
const anyFilled = computed(() => rows.value.some((r) => rowFilled(r)));
const createCount = computed(() => actionable.value.filter((r) => !r.existingId).length);
const updateCount = computed(() => actionable.value.filter((r) => r.existingId).length);

const notifyEmail = ref("");
const canApply = computed(() => !submitting.value && actionable.value.length > 0);

async function onApply() {
  if (!canApply.value) return;
  const createItems = [];
  const updateItems = [];
  for (const r of rows.value) {
    if (!rowFilled(r) || !rowChanged(r)) continue;
    const fields = {
      bankName: r.bankName.trim(),
      accountNumber: r.accountNumber.trim(),
      accountHolderName: r.accountHolderName.trim(),
      bankCode: r.bankCode?.trim() || null,
      branchName: r.branchName?.trim() || null,
      isPrimary: !!r.isPrimary,
    };
    if (r.existingId) updateItems.push({ id: Number(r.existingId), ...fields });
    else createItems.push({ employeeId: Number(r.employeeId), ...fields });
  }

  const res = await applyBulk({ createItems, updateItems, notifyEmail: notifyEmail.value });
  if (res) {
    // Muat ulang existing lalu seed ulang dari data terbaru.
    rows.value = [];
    seededEmp.value = new Set();
    notifyEmail.value = "";
    await refetch();
    emit("applied", res);
  }
}

const maskNum = (n) => {
  const s = String(n ?? "");
  return s.length > 4 ? `••${s.slice(-4)}` : s;
};

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-2.5 py-1.5 text-[13px] focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const miniLabelCls = "mb-0.5 block text-[11px] font-medium text-slate-400";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <div class="space-y-6">
    <!-- Intro info-card: panduan langkah -->
    <div class="flex items-start gap-3 rounded-xl border border-mahir-border bg-mahir-primary-soft/40 px-4 py-3.5">
      <span class="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-mahir-primary-soft text-mahir-primary">
        <BuildingLibraryIcon class="h-5 w-5" />
      </span>
      <div class="min-w-0 text-[12.5px] leading-relaxed">
        <p class="mb-1.5 font-semibold text-slate-700">Kelola rekening bank banyak karyawan sekaligus</p>
        <ol class="space-y-1 text-slate-600">
          <li><b class="font-semibold text-mahir-primary">1.</b> Pilih karyawan di kolom atas — rekening mereka tampil otomatis sebagai baris di bawah.</li>
          <li><b class="font-semibold text-mahir-primary">2.</b> Ubah tiap baris sesuai kebutuhan. Satu karyawan bisa punya <b class="font-semibold text-slate-700">beberapa rekening</b> — klik <b class="font-semibold text-slate-700">Tambah rekening</b> lalu pilih karyawan yang sama lagi.</li>
          <li><b class="font-semibold text-mahir-primary">3.</b> Klik <b class="font-semibold text-slate-700">Terapkan</b> — hanya baris yang berubah / rekening baru yang disimpan.</li>
        </ol>
      </div>
    </div>

    <!-- Daftar baris rekening -->
    <div>
      <div class="mb-2 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h4 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Rekening</h4>
          <span v-if="rows.length" class="text-[11px] text-slate-400">({{ rows.length }})</span>
          <ArrowPathIcon v-if="loading" class="h-3.5 w-3.5 animate-spin text-slate-300" />
        </div>
        <button
          type="button"
          :disabled="!picked.length"
          class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-border px-3 py-1.5 text-[13px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          @click="addRow"
        >
          <PlusIcon class="h-4 w-4" /> Tambah rekening
        </button>
      </div>

      <p
        v-if="!picked.length"
        class="rounded-xl border border-dashed border-mahir-border px-4 py-8 text-center text-[13px] text-slate-400"
      >
        Pilih karyawan dulu di atas.
      </p>

      <div v-else class="max-h-[34rem] space-y-2 overflow-y-auto">
        <div
          v-for="row in rows"
          :key="row.key"
          class="rounded-xl border border-mahir-border p-3"
        >
          <!-- Baris atas: karyawan + status + utama + hapus -->
          <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div class="w-full sm:w-60">
              <span :class="miniLabelCls">Karyawan</span>
              <SearchableSelect
                :model-value="row.employeeId"
                :selected="pickedById[row.employeeId] ? { id: row.employeeId, name: pickedById[row.employeeId].name } : null"
                :options="employeeOptions"
                placeholder="Pilih karyawan…"
                search-placeholder="Cari karyawan…"
                @update:model-value="onRowEmployee(row, $event)"
              />
            </div>

            <span v-if="row.existingId" class="inline-flex items-center gap-1 self-end rounded-full bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-600">
              <StarIcon v-if="row.existingPrimary" class="h-3 w-3" /> perbarui rekening {{ maskNum(row.existingNum) }}
            </span>
            <span v-else class="inline-flex items-center self-end rounded-full bg-mahir-primary-soft/70 px-2 py-1 text-[11px] font-medium text-mahir-primary">
              rekening baru
            </span>

            <label class="flex cursor-pointer items-center gap-1.5 self-end text-[12.5px] text-slate-600">
              <input
                type="checkbox"
                :checked="row.isPrimary"
                class="h-4 w-4 rounded border-slate-300 text-mahir-primary focus:ring-mahir-primary"
                @change="onPrimaryChange(row, $event.target.checked)"
              />
              Utama
            </label>

            <button
              type="button"
              class="ml-auto self-end inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-mahir-danger"
              title="Hapus baris"
              @click="removeRow(row.key)"
            >
              <TrashIcon class="h-4 w-4" />
            </button>
          </div>

          <!-- Baris bawah: field rekening -->
          <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6">
            <div class="sm:col-span-2">
              <span :class="miniLabelCls">Nama Bank <span class="text-rose-400">*</span></span>
              <input v-model="row.bankName" type="text" placeholder="mis. BCA" :class="fieldCls" />
            </div>
            <div>
              <span :class="miniLabelCls">Kode</span>
              <input v-model="row.bankCode" type="text" placeholder="014" :class="fieldCls" />
            </div>
            <div class="sm:col-span-3">
              <span :class="miniLabelCls">No. Rekening <span class="text-rose-400">*</span></span>
              <input v-model="row.accountNumber" type="text" placeholder="Nomor rekening" :class="fieldCls" class="font-mono" />
            </div>
            <div class="sm:col-span-3">
              <span :class="miniLabelCls">Atas Nama <span class="text-rose-400">*</span></span>
              <input v-model="row.accountHolderName" type="text" placeholder="Nama pemilik rekening" :class="fieldCls" />
            </div>
            <div class="sm:col-span-3">
              <span :class="miniLabelCls">Cabang</span>
              <input v-model="row.branchName" type="text" placeholder="mis. KCP Sudirman" :class="fieldCls" />
            </div>
          </div>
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
      <p v-else-if="!anyFilled" class="text-[12.5px] text-slate-500">Lengkapi minimal satu rekening (Karyawan, Nama Bank, No. Rekening, Atas Nama).</p>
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
