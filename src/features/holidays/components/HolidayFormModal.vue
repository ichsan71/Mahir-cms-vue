<script setup>
// Form tambah/ubah hari libur — kontrak HolidayInput (date, name, companyId?).
// Mode ditentukan dari prop `holiday` (null = tambah, objek = ubah).
import { ref, computed, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { TrashIcon } from "@heroicons/vue/24/outline";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  // Holiday yang sedang diedit (null = mode tambah).
  holiday: { type: Object, default: null },
  // Tanggal awal saat menambah lewat klik sel kalender ("YYYY-MM-DD").
  presetDate: { type: String, default: "" },
  canDelete: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save", "delete"]);

const isEdit = computed(() => !!props.holiday?.id);

const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();
const companySelected = ref(null);

const blank = () => ({ date: "", name: "", companyId: "" });
const form = ref(blank());
const errors = ref({});

// Nilai tanggal apa pun → "YYYY-MM-DD" untuk <input type="date">.
function toDateInput(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fillForm() {
  errors.value = {};
  if (props.holiday) {
    form.value = {
      date: toDateInput(props.holiday.date),
      name: props.holiday.name || "",
      companyId: props.holiday.company?.id ?? "",
    };
    companySelected.value = props.holiday.company
      ? { id: props.holiday.company.id, name: props.holiday.company.name }
      : null;
  } else {
    form.value = { ...blank(), date: props.presetDate || "" };
    companySelected.value = null;
  }
}

watch(() => props.open, (open) => open && fillForm());

function validate() {
  const next = {};
  if (!form.value.date) next.date = "Tanggal wajib diisi.";
  if (!form.value.name?.trim()) next.name = "Nama hari libur wajib diisi.";
  errors.value = next;
  return Object.keys(next).length === 0;
}

function onSubmit() {
  if (!validate()) return;
  const input = {
    date: form.value.date,
    name: form.value.name.trim(),
    companyId: form.value.companyId ? Number(form.value.companyId) : null,
  };
  emit("save", { input, id: props.holiday?.id ?? null });
}

function onDelete() {
  if (props.holiday?.id) emit("delete", props.holiday.id);
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    :title="isEdit ? 'Ubah Hari Libur' : 'Tambah Hari Libur'"
    size="md"
    :loading="saving"
    :submit-text="isEdit ? 'Simpan Perubahan' : 'Tambah'"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="grid grid-cols-1 gap-4">
      <div>
        <label :class="labelCls">Tanggal *</label>
        <input v-model="form.date" type="date" :class="fieldCls" />
        <p v-if="errors.date" class="mt-1 text-xs text-rose-500">{{ errors.date }}</p>
      </div>

      <div>
        <label :class="labelCls">Nama Hari Libur *</label>
        <input
          v-model="form.name"
          type="text"
          :class="fieldCls"
          placeholder="mis. Hari Natal, Tahun Baru"
        />
        <p v-if="errors.name" class="mt-1 text-xs text-rose-500">{{ errors.name }}</p>
      </div>

      <div>
        <label :class="labelCls">Perusahaan</label>
        <SearchableSelect
          v-model="form.companyId"
          :selected="companySelected"
          :options="companyOptions"
          :loading="companyLoading"
          placeholder="Semua perusahaan (libur nasional)"
          search-placeholder="Cari perusahaan…"
          @search="setCompanySearch"
        />
        <p class="mt-1 text-xs text-slate-400">
          Kosongkan untuk libur yang berlaku umum (tanpa perusahaan tertentu).
        </p>
      </div>

      <!-- Hapus (hanya mode ubah & berizin) -->
      <div v-if="isEdit && canDelete" class="border-t border-mahir-border pt-3">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-danger/30 px-3 py-2 text-sm font-medium text-mahir-danger hover:bg-mahir-danger-soft"
          :disabled="saving"
          @click="onDelete"
        >
          <TrashIcon class="h-4 w-4" /> Hapus hari libur ini
        </button>
      </div>
    </div>
  </BaseModal>
</template>
