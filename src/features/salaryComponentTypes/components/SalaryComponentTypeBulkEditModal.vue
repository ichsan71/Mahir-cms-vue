<script setup>
// Ubah massal komponen penggajian — pilih beberapa komponen, lalu centang field
// yang ingin diubah. Hanya field tercentang yang dikirim; nilainya sama untuk
// semua komponen terpilih (updateSalaryComponentTypeBulk). Nama & kode TIDAK
// diubah massal (unik per komponen).
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { useSalaryComponentTypePicker } from "../composables/useSalaryComponentTypePicker";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const { options: categoryOptions } = useEnumChoices("SALARY_COMPONENT_CATEGORY");
const { options: componentOptions, loading: componentLoading, setSearch: setComponentSearch } =
  useSalaryComponentTypePicker();

const componentIds = ref([]); // id SalaryComponentType terpilih

const blankFields = () => ({
  category: { on: false, val: "" },
  isActive: { on: false, val: "true" },
  isTaxable: { on: false, val: "true" },
  isFixed: { on: false, val: "true" },
  isProrated: { on: false, val: "true" },
  forfeitIfLateMinutes: { on: false, val: "" },
});
const fields = ref(blankFields());
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      componentIds.value = [];
      fields.value = blankFields();
      errors.value = {};
    }
  },
);

function toInt(v) {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) ? n : null;
}

function onSubmit() {
  const next = {};
  const ids = (componentIds.value || []).map(toInt).filter((v) => v !== null);
  if (!ids.length) next.componentIds = "Pilih minimal satu komponen.";

  const f = fields.value;
  const anyField = Object.values(f).some((x) => x.on);
  if (!anyField) next.fields = "Centang minimal satu field untuk diubah.";

  errors.value = next;
  if (Object.keys(next).length) return;

  const changed = {};
  if (f.category.on) changed.category = f.category.val || null;
  if (f.isActive.on) changed.isActive = f.isActive.val === "true";
  if (f.isTaxable.on) changed.isTaxable = f.isTaxable.val === "true";
  if (f.isFixed.on) changed.isFixed = f.isFixed.val === "true";
  if (f.isProrated.on) changed.isProrated = f.isProrated.val === "true";
  if (f.forfeitIfLateMinutes.on) {
    changed.forfeitIfLateMinutes = f.forfeitIfLateMinutes.val === "" ? null : toInt(f.forfeitIfLateMinutes.val);
  }

  const items = ids.map((id) => ({ id, ...changed }));
  emit("save", { items });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary disabled:bg-slate-50 disabled:text-slate-400";
const labelCls = "flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    title="Ubah Komponen Penggajian Massal"
    size="lg"
    :loading="saving"
    submit-text="Terapkan Perubahan"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-4 rounded-lg bg-mahir-primary/5 px-3 py-2.5 text-[12.5px] text-slate-600">
      Pilih komponen yang ingin diubah, lalu centang hanya field yang perlu diperbarui.
      Nama &amp; kode tidak diubah massal.
    </div>

    <div class="mb-4">
      <label class="mb-1 block text-sm font-medium text-slate-700">Komponen yang Diubah *</label>
      <SearchableSelect
        v-model="componentIds"
        multiple
        :options="componentOptions"
        :loading="componentLoading"
        placeholder="Pilih komponen"
        search-placeholder="Cari komponen…"
        @search="setComponentSearch"
      />
      <p v-if="errors.componentIds" class="mt-1 text-xs text-rose-500">{{ errors.componentIds }}</p>
    </div>

    <div class="mb-1 text-[12px] font-semibold uppercase tracking-wide text-slate-400">Field yang Diubah</div>
    <p v-if="errors.fields" class="mb-2 text-xs text-rose-500">{{ errors.fields }}</p>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label :class="labelCls">
          <input v-model="fields.category.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Kategori
        </label>
        <select v-model="fields.category.val" :disabled="!fields.category.on" :class="[fieldCls, 'mt-1']">
          <option value="" disabled>Pilih kategori</option>
          <option v-for="c in categoryOptions" :key="c.value" :value="c.value">{{ c.label }}</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.isActive.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Status Aktif
        </label>
        <select v-model="fields.isActive.val" :disabled="!fields.isActive.on" :class="[fieldCls, 'mt-1']">
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.isTaxable.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Kena Pajak
        </label>
        <select v-model="fields.isTaxable.val" :disabled="!fields.isTaxable.on" :class="[fieldCls, 'mt-1']">
          <option value="true">Ya</option>
          <option value="false">Tidak</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.isFixed.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Tetap
        </label>
        <select v-model="fields.isFixed.val" :disabled="!fields.isFixed.on" :class="[fieldCls, 'mt-1']">
          <option value="true">Ya</option>
          <option value="false">Tidak</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.isProrated.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Prorata
        </label>
        <select v-model="fields.isProrated.val" :disabled="!fields.isProrated.on" :class="[fieldCls, 'mt-1']">
          <option value="true">Ya</option>
          <option value="false">Tidak</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.forfeitIfLateMinutes.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Hangus bila telat (menit)
        </label>
        <input
          v-model="fields.forfeitIfLateMinutes.val"
          :disabled="!fields.forfeitIfLateMinutes.on"
          type="number"
          min="0"
          :class="[fieldCls, 'mt-1']"
          placeholder="Kosongkan = tidak berlaku"
        />
      </div>
    </div>
  </BaseModal>
</template>
