<script setup>
import { ref, watch, onUnmounted } from "vue";
import { usePayrollMandatoryApproverFiltersStore } from "../stores/payrollMandatoryApproverFilters.store";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";
import { MagnifyingGlassIcon, PlusIcon, Square2StackIcon, PencilSquareIcon } from "@heroicons/vue/24/outline";

const emit = defineEmits(["add", "add-bulk", "edit-bulk"]);

const auth = useAuthStore();
const filters = usePayrollMandatoryApproverFiltersStore();
const localSearch = ref(filters.search);

let timeoutId = null;
function debouncedCommit() {
  clearTimeout(timeoutId);
  timeoutId = setTimeout(() => {
    filters.search = localSearch.value;
  }, 400);
}

watch(localSearch, debouncedCommit);
onUnmounted(() => clearTimeout(timeoutId));

watch(
  () => filters.search,
  (s) => {
    if (s !== localSearch.value) localSearch.value = s;
  },
);
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <div class="relative">
      <MagnifyingGlassIcon class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        v-model="localSearch"
        type="text"
        placeholder="Cari perusahaan / unit..."
        class="w-[240px] rounded-lg border border-mahir-border py-2 pl-9 pr-3 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary"
      />
    </div>

    <button
      v-if="auth.can(PERM.UPDATE_BULK)"
      class="flex items-center gap-1.5 rounded-lg border border-mahir-border px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
      @click="emit('edit-bulk')"
    >
      <PencilSquareIcon class="h-4 w-4" /> Ubah Massal
    </button>

    <button
      v-if="auth.can(PERM.CREATE_BULK)"
      class="flex items-center gap-1.5 rounded-lg border border-mahir-border px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
      @click="emit('add-bulk')"
    >
      <Square2StackIcon class="h-4 w-4" /> Tambah Massal
    </button>

    <button
      v-if="auth.can(PERM.CREATE)"
      class="flex items-center gap-1.5 rounded-lg bg-mahir-primary px-3 py-2 text-sm font-semibold text-white hover:bg-mahir-primary/90"
      @click="emit('add')"
    >
      <PlusIcon class="h-4 w-4" /> Tambah Approver
    </button>
  </div>
</template>
