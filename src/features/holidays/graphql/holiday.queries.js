import gql from "graphql-tag";

// Daftar hari libur (tanggal merah). `params` (HolidayParams): page, pageSize,
// search, dateGte, dateLte, companyIds, companyName.
export const LIST_HOLIDAY = gql`
  query ListHoliday($params: HolidayParams) {
    listHoliday(params: $params) {
      data {
        count
        results {
          id
          date
          name
          company {
            id
            name
          }
        }
      }
    }
  }
`;

// Tambah hari libur. `input` (HolidayInput): date (wajib), name (wajib),
// companyId (opsional — kosong = libur nasional/global).
export const CREATE_HOLIDAY = gql`
  mutation CreateHoliday($input: HolidayInput!) {
    createHoliday(input: $input) {
      data {
        id
        date
        name
      }
    }
  }
`;

// Ubah hari libur. `editHolidayId` = id holiday.
export const EDIT_HOLIDAY = gql`
  mutation EditHoliday($input: HolidayInput!, $editHolidayId: Int!) {
    editHoliday(input: $input, id: $editHolidayId) {
      data {
        id
        date
        name
      }
    }
  }
`;

// Hapus hari libur. `hard` selalu false (soft delete) sesuai kebijakan fitur lain.
export const DELETE_HOLIDAY = gql`
  mutation DeleteHoliday($deleteHolidayId: Int!, $hard: Boolean!) {
    deleteHoliday(id: $deleteHolidayId, hard: $hard) {
      data
    }
  }
`;

// Tambah banyak hari libur sekaligus. `items` = daftar HolidayInput
// (date, name wajib; companyId opsional). Hasil: {count, queued, requestId}.
export const CREATE_HOLIDAY_BULK = gql`
  mutation CreateHolidayBulk($items: [HolidayInput!]!, $notifyEmail: String) {
    createHolidayBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;

// Ubah banyak hari libur sekaligus. `items` = daftar HolidayBulkUpdateInput
// (tiap item wajib `id`; date/name/companyId opsional — hanya yang dikirim yang diubah).
export const UPDATE_HOLIDAY_BULK = gql`
  mutation UpdateHolidayBulk($items: [HolidayBulkUpdateInput!]!, $notifyEmail: String) {
    updateHolidayBulk(items: $items, notifyEmail: $notifyEmail) {
      data {
        count
        queued
        requestId
      }
    }
  }
`;
