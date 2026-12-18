<script setup>
// Ubah massal hari libur (updateHolidayBulk). Daftar = libur tahun yang sedang
// dibuka; centang baris yang ingin diubah → baris jadi bisa diedit (terisi data
// lama). Hanya field yang benar-benar berubah yang dikirim per item (id wajib).
import { ref, computed, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { formatDate } from "@/shared/utils/format";
import { MagnifyingGlassIcon } from "@heroicons/vue/24/outline";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  year: { type: Number, required: true },
  // Libur tahun aktif, sudah terurut tanggal.
  holidays: { type: Array, default: () => [] },
});

const emit = defineEmits(["update:open", "save"]);

const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();

// Nilai tanggal apa pun → "YYYY-MM-DD".
function toKey(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// id → draf { date, name, companyId, companySelected } untuk baris tercentang.
const drafts = ref({});
const search = ref("");
const errors = ref({});
const rowErrors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      drafts.value = {};
      search.value = "";
      errors.value = {};
      rowErrors.value = {};
    }
  },
);

const visible = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return props.holidays;
  return props.holidays.filter(
    (h) => (h.name || "").toLowerCase().includes(q) || (h.company?.name || "").toLowerCase().includes(q),
  );
});

const selectedCount = computed(() => Object.keys(drafts.value).length);
const allVisibleChecked = computed(
  () => visible.value.length > 0 && visible.value.every((h) => drafts.value[h.id]),
);

function draftOf(h) {
  return {
    date: toKey(h.date),
    name: h.name || "",
    companyId: h.company?.id ?? null,
    companySelected: h.company ? { id: h.company.id, name: h.company.name } : null,
  };
}

function toggle(h) {
  const next = { ...drafts.value };
  if (next[h.id]) delete next[h.id];
  else next[h.id] = draftOf(h);
  drafts.value = next;
}

function toggleAllVisible() {
  const next = { ...drafts.value };
  if (allVisibleChecked.value) visible.value.forEach((h) => delete next[h.id]);
  else visible.value.forEach((h) => { if (!next[h.id]) next[h.id] = draftOf(h); });
  drafts.value = next;
}

// Field yang berubah dibanding data asli (untuk diff & penanda visual).
function changesOf(h) {
  const d = drafts.value[h.id];
  if (!d) return {};
  const c = {};
  if (d.date !== toKey(h.date)) c.date = d.date;
  if (d.name.trim() !== (h.name || "")) c.name = d.name.trim();
  const orig = h.company?.id ?? null;
  const now = d.companyId ? Number(d.companyId) : null;
  if (String(now ?? "") !== String(orig ?? "")) c.companyId = now;
  return c;
}

function onSubmit() {
  const errs = {};
  const items = [];
  for (const h of props.holidays) {
    const d = drafts.value[h.id];
    if (!d) continue;
    if (!d.date) { errs[h.id] = "Tanggal wajib diisi."; continue; }
    if (!d.name.trim()) { errs[h.id] = "Nama hari libur wajib diisi."; continue; }
    const c = changesOf(h);
    if (Object.keys(c).length) items.push({ id: Number(h.id), ...c });
  }
  rowErrors.value = errs;

  const next = {};
  if (!selectedCount.value) next.list = "Centang minimal satu hari libur.";
  else if (Object.keys(errs).length) next.list = "Periksa kembali baris yang ditandai.";
  else if (!items.length) next.list = "Belum ada perubahan pada hari libur yang dicentang.";
  errors.value = next;
  if (Object.keys(next).length) return;

  emit("save", { items });
}

const inputCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
</script>

<template>
  <BaseModal
    :open="open"
    :title="`Ubah Hari Libur Massal — ${year}`"
    size="2xl"
    :loading="saving"
    submit-text="Simpan Perubahan"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-3 rounded-lg bg-mahir-primary/5 px-3 py-2.5 text-[12.5px] text-slate-600">
      Centang hari libur yang ingin diubah, lalu sunting tanggal, nama, atau perusahaannya.
      Hanya data yang berubah yang disimpan.
    </div>

    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div class="relative">
        <MagnifyingGlassIcon class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Cari nama libur / perusahaan…"
          class="w-[240px] rounded-lg border border-mahir-border py-2 pl-9 pr-3 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
        />
      </div>
      <div class="flex items-center gap-3 text-[13px]">
        <span class="text-slate-500">{{ selectedCount }} dipilih</span>
        <label class="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
          <input
            type="checkbox"
            class="h-4 w-4 accent-mahir-primary"
            :checked="allVisibleChecked"
            :disabled="!visible.length"
            @change="toggleAllVisible"
          />
          Pilih semua
        </label>
      </div>
    </div>
    <p v-if="errors.list" class="mb-2 text-xs text-rose-500">{{ errors.list }}</p>

    <div v-if="!holidays.length" class="rounded-xl border border-dashed border-mahir-border px-4 py-8 text-center text-sm text-slate-400">
      Belum ada hari libur pada tahun {{ year }}.
    </div>
    <div v-else-if="!visible.length" class="rounded-xl border border-dashed border-mahir-border px-4 py-8 text-center text-sm text-slate-400">
      Tidak ada hari libur yang cocok dengan pencarian.
    </div>

    <ul v-else class="space-y-2">
      <li
        v-for="h in visible"
        :key="h.id"
        class="rounded-xl border p-3"
        :class="rowErrors[h.id] ? 'border-rose-300' : drafts[h.id] ? 'border-mahir-primary/40 bg-mahir-primary/[0.02]' : 'border-mahir-border'"
      >
        <label class="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            class="h-4 w-4 accent-mahir-primary"
            :checked="!!drafts[h.id]"
            @change="toggle(h)"
          />
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-semibold text-slate-800">{{ h.name }}</div>
            <div class="text-[12px] text-slate-500">
              {{ formatDate(h.date) }}
              <span class="text-slate-400">· {{ h.company?.name || "Libur nasional" }}</span>
            </div>
          </div>
          <span
            v-if="drafts[h.id] && Object.keys(changesOf(h)).length"
            class="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700"
          >
            Diubah
          </span>
        </label>

        <div v-if="drafts[h.id]" class="mt-3 grid grid-cols-1 gap-2 border-t border-mahir-border pt-3 sm:grid-cols-[160px_1fr_1fr]">
          <div>
            <label class="mb-1 block text-[12px] font-medium text-slate-600">Tanggal *</label>
            <input v-model="drafts[h.id].date" type="date" :class="inputCls" />
          </div>
          <div>
            <label class="mb-1 block text-[12px] font-medium text-slate-600">Nama Hari Libur *</label>
            <input v-model="drafts[h.id].name" type="text" :class="inputCls" />
          </div>
          <div>
            <label class="mb-1 block text-[12px] font-medium text-slate-600">Perusahaan</label>
            <SearchableSelect
              v-model="drafts[h.id].companyId"
              :selected="drafts[h.id].companySelected"
              :options="companyOptions"
              :loading="companyLoading"
              placeholder="Semua (libur nasional)"
              search-placeholder="Cari perusahaan…"
              @search="setCompanySearch"
            />
          </div>
          <p v-if="rowErrors[h.id]" class="text-xs text-rose-500 sm:col-span-3">{{ rowErrors[h.id] }}</p>
        </div>
      </li>
    </ul>
  </BaseModal>
</template>
