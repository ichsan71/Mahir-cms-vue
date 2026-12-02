import gql from "graphql-tag";

// BPJS bersifat 1:1 per karyawan — datanya dibaca dari `employee.bpjs`
// (lihat GET_EMPLOYEE). Di sini hanya mutasi tambah & ubah.
// `input` (EmployeeBPJSInput): employeeId, kesehatanNumber, kesehatanClass,
// kesehatanRegisteredDate, ketenagakerjaanNumber, ketenagakerjaanRegisteredDate, notes.
export const CREATE_EMPLOYEE_BPJS = gql`
  mutation CreateEmployeeBpjs($input: EmployeeBPJSInput!) {
    createEmployeeBpjs(input: $input) {
      data {
        id
      }
    }
  }
`;

// Ubah data BPJS. `id` = id record BPJS (dari employee.bpjs.id).
export const EDIT_EMPLOYEE_BPJS = gql`
  mutation EditEmployeeBpjs($input: EmployeeBPJSInput!, $id: Int!) {
    editEmployeeBpjs(input: $input, id: $id) {
      data {
        id
      }
    }
  }
`;

// Ringkasan BPJS beberapa karyawan sekaligus (difilter `params.employeeIds`).
// Dipakai section "BPJS" pada Ubah Massal untuk prefill & menentukan create vs
// update per karyawan (1:1 → maksimal satu record per karyawan). `employee { id }`
// untuk pemetaan per orang.
export const LIST_EMPLOYEE_BPJS_SUMMARY = gql`
  query ListEmployeeBpjsSummary($params: EmployeeBPJSParams) {
    listEmployeeBpjs(params: $params) {
      data {
        results {
          id
          kesehatanNumber
          kesehatanClass
          kesehatanRegisteredDate
          ketenagakerjaanNumber
          ketenagakerjaanRegisteredDate
          notes
          employee {
            id
          }
        }
      }
    }
  }
`;

// Buat data BPJS untuk BANYAK karyawan sekaligus. `items` = daftar EmployeeBPJSInput
// (employeeId wajib + field BPJS opsional). `notifyEmail` opsional (bisa async).
// Respons { count, queued, requestId, results }.
export const CREATE_EMPLOYEE_BPJS_BULK = gql`
  mutation CreateEmployeeBpjsBulk($items: [EmployeeBPJSInput!]!, $notifyEmail: String) {
    createEmployeeBpjsBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;

// Ubah data BPJS BANYAK record sekaligus. `items` = daftar EmployeeBPJSBulkUpdateInput
// (wajib `id` = id record BPJS; field lain opsional → yang dikirim yang diubah).
export const UPDATE_EMPLOYEE_BPJS_BULK = gql`
  mutation UpdateEmployeeBpjsBulk($items: [EmployeeBPJSBulkUpdateInput!]!, $notifyEmail: String) {
    updateEmployeeBpjsBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;
