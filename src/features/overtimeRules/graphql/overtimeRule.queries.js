import gql from "graphql-tag";

// Daftar aturan lembur (overtime rule) paginated sesuai kontrak backend.
// `params` (OvertimeRuleParams) opsional: page, pageSize, search, companyName,
// companyIds, excludedUnitIds.
// Tiap aturan terkait SATU `company` & bisa punya beberapa `excludedUnits`.
// `company` & `excludedUnits` disertakan agar prefill edit dari baris list jalan.
export const LIST_OVERTIME_RULE = gql`
  query ListOvertimeRule($params: OvertimeRuleParams) {
    listOvertimeRule(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          hourlyRate
          weekdayStart
          weekdayEnd
          saturdayWorkdayStart
          saturdayWorkdayEnd
          offdayMaxEnd
          approvalDeadlineDays
          company {
            id
            name
          }
          excludedUnits {
            id
            name
          }
        }
      }
    }
  }
`;

// Detail satu aturan lembur untuk prefill edit.
export const GET_OVERTIME_RULE = gql`
  query GetOvertimeRule($getOvertimeRuleId: Int!) {
    getOvertimeRule(id: $getOvertimeRuleId) {
      data {
        id
        hourlyRate
        weekdayStart
        weekdayEnd
        saturdayWorkdayStart
        saturdayWorkdayEnd
        offdayMaxEnd
        approvalDeadlineDays
        company {
          id
          name
        }
        excludedUnits {
          id
          name
        }
      }
    }
  }
`;

// Tambah aturan lembur. `input` (OvertimeRuleInput):
// companyId(Int!), hourlyRate(Float), weekdayStart/End(String),
// saturdayWorkdayStart/End(String), offdayMaxEnd(String),
// approvalDeadlineDays(Int), excludedUnitIds([Int]).
export const CREATE_OVERTIME_RULE = gql`
  mutation CreateOvertimeRule($input: OvertimeRuleInput!) {
    createOvertimeRule(input: $input) {
      data {
        id
      }
    }
  }
`;

// Ubah aturan lembur yang ada. `editOvertimeRuleId` adalah id aturan.
export const EDIT_OVERTIME_RULE = gql`
  mutation EditOvertimeRule($input: OvertimeRuleInput!, $editOvertimeRuleId: Int!) {
    editOvertimeRule(input: $input, id: $editOvertimeRuleId) {
      data {
        id
      }
    }
  }
`;

// Hapus aturan lembur. `hard` selalu false (soft delete) mengikuti pola fitur lain.
export const DELETE_OVERTIME_RULE = gql`
  mutation DeleteOvertimeRule($deleteOvertimeRuleId: Int!, $hard: Boolean!) {
    deleteOvertimeRule(id: $deleteOvertimeRuleId, hard: $hard) {
      data
    }
  }
`;

// Tambah banyak aturan lembur sekaligus. `items` = daftar OvertimeRuleInput
// (tiap item satu aturan utk satu company). `notifyEmail` opsional (hasil
// dikirim via email bila proses async). Hasil: { count, queued, requestId }.
export const CREATE_OVERTIME_RULE_BULK = gql`
  mutation CreateOvertimeRuleBulk($items: [OvertimeRuleInput!]!, $notifyEmail: String) {
    createOvertimeRuleBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;

// Ubah banyak aturan lembur sekaligus. `items` = daftar OvertimeRuleBulkUpdateInput
// (tiap item wajib `id`; field lain opsional — hanya yang diisi yang diubah).
export const UPDATE_OVERTIME_RULE_BULK = gql`
  mutation UpdateOvertimeRuleBulk($items: [OvertimeRuleBulkUpdateInput!]!, $notifyEmail: String) {
    updateOvertimeRuleBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;
