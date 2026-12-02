import gql from "graphql-tag";

// Info pajak bersifat 1:1 per karyawan — datanya dibaca dari `employee.taxInfo`
// (lihat GET_EMPLOYEE). Di sini hanya mutasi tambah & ubah.
// `input` (EmployeeTaxInfoInput): employeeId, npwp, npwpRegisteredDate,
// isNpwpActive, ptkpStatus, taxMethod, ptkpDependents.
export const CREATE_EMPLOYEE_TAX_INFO = gql`
  mutation CreateEmployeeTaxInfo($input: EmployeeTaxInfoInput!) {
    createEmployeeTaxInfo(input: $input) {
      data {
        id
      }
    }
  }
`;

// Ubah info pajak. `id` = id record (dari employee.taxInfo.id).
export const EDIT_EMPLOYEE_TAX_INFO = gql`
  mutation EditEmployeeTaxInfo($input: EmployeeTaxInfoInput!, $id: Int!) {
    editEmployeeTaxInfo(input: $input, id: $id) {
      data {
        id
      }
    }
  }
`;

// Ringkasan info pajak beberapa karyawan sekaligus (difilter `params.employeeIds`).
// Dipakai section "Pajak" pada Ubah Massal untuk prefill & menentukan create vs
// update per karyawan (1:1 → maksimal satu record per karyawan). `employee { id }`
// untuk pemetaan per orang.
export const LIST_EMPLOYEE_TAX_INFO_SUMMARY = gql`
  query ListEmployeeTaxInfoSummary($params: EmployeeTaxInfoParams) {
    listEmployeeTaxInfo(params: $params) {
      data {
        results {
          id
          npwp
          npwpRegisteredDate
          isNpwpActive
          ptkpStatus
          taxMethod
          ptkpDependents
          employee {
            id
          }
        }
      }
    }
  }
`;

// Buat info pajak untuk BANYAK karyawan sekaligus. `items` = daftar
// EmployeeTaxInfoInput (employeeId wajib + field pajak opsional). `notifyEmail`
// opsional (bisa async). Respons { count, queued, requestId, results }.
export const CREATE_EMPLOYEE_TAX_INFO_BULK = gql`
  mutation CreateEmployeeTaxInfoBulk($items: [EmployeeTaxInfoInput!]!, $notifyEmail: String) {
    createEmployeeTaxInfoBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;

// Ubah info pajak BANYAK record sekaligus. `items` = daftar
// EmployeeTaxInfoBulkUpdateInput (wajib `id` = id record; field lain opsional →
// yang dikirim yang diubah).
export const UPDATE_EMPLOYEE_TAX_INFO_BULK = gql`
  mutation UpdateEmployeeTaxInfoBulk($items: [EmployeeTaxInfoBulkUpdateInput!]!, $notifyEmail: String) {
    updateEmployeeTaxInfoBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;
