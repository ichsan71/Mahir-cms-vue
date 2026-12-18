<script setup>
// Tambah massal hari libur (createHolidayBulk) — row-builder: tiap baris = satu
// HolidayInput {date, name, companyId?}. Perusahaan kosong = libur nasional/global.
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { PlusIcon, TrashIcon } from "@heroicons/vue/24/outline";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  // Peta "YYYY-MM-DD" → holiday yang sudah ada (tahun aktif), untuk peringatan duplikat.
  holidayByDate: { type: Map, default: () => new Map() },
});

const emit = defineEmits(["update:open", "save"]);

const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();

const blankRow = () => ({ date: "", name: "", companyId: null });
const rows = ref([blankRow()]);
const rowErrors = ref([]); // pesan error per indeks baris
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      rows.value = [blankRow()];
      rowErrors.value = [];
      errors.value = {};
    }
  },
);

function addRow() {
  rows.value.push(blankRow());
}
function removeRow(i) {
  if (rows.value.length <= 1) return;
  rows.value.splice(i, 1);
  rowErrors.value.splice(i, 1);
}

// Peringatan non-blokir: tanggal ini sudah punya libur (mungkin beda perusahaan).
function existingOn(row) {
  return row.date ? props.holidayByDate.get(row.date) : null;
}

function onSubmit() {
  const errs = [];
  const seen = new Set();
  rows.value.forEach((r, i) => {
    if (!r.date) errs[i] = "Tanggal wajib diisi.";
    else if (!r.name?.trim()) errs[i] = "Nama hari libur wajib diisi.";
    else {
      const key = `${r.date}|${r.companyId ?? ""}`;
      if (seen.has(key)) errs[i] = "Duplikat: tanggal & perusahaan sama dengan baris lain.";
      seen.add(key);
    }
  });
  rowErrors.value = errs;
  errors.value = errs.some(Boolean) ? { rows: "Periksa kembali baris yang ditandai." } : {};
  if (errs.some(Boolean)) return;

  const items = rows.value.map((r) => ({
    date: r.date,
    name: r.name.trim(),
    companyId: r.companyId ? Number(r.companyId) : null,
  }));
  emit("save", { items });
}

const inputCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
</script>

<template>
  <BaseModal
    :open="open"
    title="Tambah Hari Libur Massal"
    size="2xl"
    :loading="saving"
    :submit-text="`Tambah ${rows.length} Hari Libur`"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-3 flex items-center justify-between gap-3">
      <p class="text-[12.5px] text-slate-600">
        Tiap baris adalah satu hari libur. Kosongkan perusahaan untuk libur nasional (berlaku umum).
      </p>
      <button
        type="button"
        class="inline-flex flex-shrink-0 items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
        @click="addRow"
      >
        <PlusIcon class="h-4 w-4" /> Tambah Baris
      </button>
    </div>
    <p v-if="errors.rows" class="mb-2 text-xs text-rose-500">{{ errors.rows }}</p>

    <div class="space-y-3">
      <div
        v-for="(row, i) in rows"
        :key="i"
        class="rounded-xl border p-3"
        :class="rowErrors[i] ? 'border-rose-300' : 'border-mahir-border'"
      >
        <div class="flex items-start gap-2">
          <div class="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-[160px_1fr_1fr]">
            <div>
              <label class="mb-1 block text-[12px] font-medium text-slate-600">Tanggal *</label>
              <input v-model="row.date" type="date" :class="inputCls" />
            </div>
            <div>
              <label class="mb-1 block text-[12px] font-medium text-slate-600">Nama Hari Libur *</label>
              <input v-model="row.name" type="text" :class="inputCls" placeholder="mis. Hari Natal" />
            </div>
            <div>
              <label class="mb-1 block text-[12px] font-medium text-slate-600">Perusahaan</label>
              <SearchableSelect
                v-model="row.companyId"
                :options="companyOptions"
                :loading="companyLoading"
                placeholder="Semua (libur nasional)"
                search-placeholder="Cari perusahaan…"
                @search="setCompanySearch"
              />
            </div>
          </div>
          <button
            type="button"
            class="mt-5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100 disabled:opacity-40"
            title="Hapus baris"
            :disabled="rows.length <= 1"
            @click="removeRow(i)"
          >
            <TrashIcon class="h-4 w-4" />
          </button>
        </div>
        <p v-if="rowErrors[i]" class="mt-1.5 text-xs text-rose-500">{{ rowErrors[i] }}</p>
        <p v-else-if="existingOn(row)" class="mt-1.5 text-xs text-amber-600">
          Sudah ada libur di tanggal ini: "{{ existingOn(row).name }}"<template v-if="existingOn(row).company"> ({{ existingOn(row).company.name }})</template>.
        </p>
      </div>
    </div>
  </BaseModal>
</template>
