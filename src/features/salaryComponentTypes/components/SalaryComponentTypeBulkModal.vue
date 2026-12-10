<script setup>
// Tambah massal komponen penggajian — row-builder: tiap baris = satu komponen
// (name, kategori, sifat, hangus-telat, aktif). Kode dibuat otomatis dari nama
// (inisial + angka acak). Semua baris dikirim via createSalaryComponentTypeBulk.
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { PlusIcon, TrashIcon } from "@heroicons/vue/24/outline";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const { options: categoryOptions } = useEnumChoices("SALARY_COMPONENT_CATEGORY");

function randomNum(digits = 4) {
  return String(Math.floor(Math.random() * 10 ** digits)).padStart(digits, "0");
}
function toInitials(name) {
  const clean = String(name || "").normalize("NFKD").replace(/[^\w\s]+/g, "").trim();
  if (!clean) return "";
  return clean.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 4);
}
// Kode otomatis: inisial nama + suffix acak terkunci per baris.
function codeOf(row) {
  const initials = toInitials(row.name);
  return initials ? `${initials}${row.codeSuffix}` : "";
}

const newRow = () => ({
  name: "",
  category: "",
  isTaxable: false,
  isFixed: false,
  isProrated: false,
  forfeitIfLateMinutes: "",
  isActive: true,
  codeSuffix: randomNum(),
});

const rows = ref([newRow()]);
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      rows.value = [newRow()];
      errors.value = {};
    }
  },
);

function addRow() {
  rows.value.push(newRow());
}
function removeRow(i) {
  rows.value.splice(i, 1);
}

function onSubmit() {
  // Validasi: tiap baris terisi wajib name + kategori.
  const filled = rows.value.filter((r) => r.name?.trim() || r.category);
  if (!filled.length) {
    errors.value = { rows: "Tambahkan minimal satu komponen." };
    return;
  }
  const invalid = filled.find((r) => !r.name?.trim() || !r.category);
  if (invalid) {
    errors.value = { rows: "Setiap baris wajib mengisi Nama dan Kategori." };
    return;
  }
  errors.value = {};

  const items = filled.map((r) => {
    const forfeit = r.forfeitIfLateMinutes === "" || r.forfeitIfLateMinutes === null ? null : Number(r.forfeitIfLateMinutes);
    return {
      name: r.name.trim(),
      code: codeOf(r),
      category: r.category,
      isTaxable: !!r.isTaxable,
      isFixed: !!r.isFixed,
      isProrated: !!r.isProrated,
      forfeitIfLateMinutes: forfeit,
      isActive: !!r.isActive,
    };
  });
  emit("save", { items });
}

const inputCls =
  "w-full rounded-lg border border-mahir-border px-2.5 py-1.5 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const flagCls = "flex cursor-pointer items-center gap-1.5 text-[12.5px] text-slate-600";
</script>

<template>
  <BaseModal
    :open="open"
    title="Tambah Komponen Penggajian Massal"
    size="2xl"
    :loading="saving"
    submit-text="Tambah Semua"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-3 flex items-center justify-between">
      <p class="text-[12.5px] text-slate-600">Tiap baris adalah satu komponen. Kode dibuat otomatis dari nama.</p>
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
        @click="addRow"
      >
        <PlusIcon class="h-4 w-4" /> Tambah Baris
      </button>
    </div>
    <p v-if="errors.rows" class="mb-2 text-xs text-rose-500">{{ errors.rows }}</p>

    <div class="space-y-3">
      <div v-for="(row, i) in rows" :key="i" class="rounded-xl border border-mahir-border p-3">
        <div class="flex items-start gap-2">
          <div class="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-[12px] font-medium text-slate-600">Nama *</label>
              <input v-model="row.name" type="text" :class="inputCls" placeholder="mis. Gaji Pokok" />
              <span class="mt-0.5 block text-[11px] text-mahir-muted">Kode: {{ codeOf(row) || "—" }}</span>
            </div>
            <div>
              <label class="mb-1 block text-[12px] font-medium text-slate-600">Kategori *</label>
              <select v-model="row.category" :class="inputCls">
                <option value="" disabled>Pilih kategori</option>
                <option v-for="c in categoryOptions" :key="c.value" :value="c.value">{{ c.label }}</option>
              </select>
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

        <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <label :class="flagCls">
            <input v-model="row.isTaxable" type="checkbox" class="h-4 w-4 accent-mahir-primary" /> Kena pajak
          </label>
          <label :class="flagCls">
            <input v-model="row.isFixed" type="checkbox" class="h-4 w-4 accent-mahir-primary" /> Tetap
          </label>
          <label :class="flagCls">
            <input v-model="row.isProrated" type="checkbox" class="h-4 w-4 accent-mahir-primary" /> Prorata
          </label>
          <label :class="flagCls">
            <input v-model="row.isActive" type="checkbox" class="h-4 w-4 accent-mahir-primary" /> Aktif
          </label>
          <div class="flex items-center gap-1.5">
            <span class="text-[12.5px] text-slate-600">Hangus bila telat (menit):</span>
            <input v-model="row.forfeitIfLateMinutes" type="number" min="0" :class="[inputCls, 'w-24']" placeholder="—" />
          </div>
        </div>
      </div>
    </div>
  </BaseModal>
</template>
