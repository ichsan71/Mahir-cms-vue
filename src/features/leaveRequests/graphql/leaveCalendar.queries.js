import gql from "graphql-tag";

// Pola kerja karyawan login (untuk menentukan hari kerja vs libur di kalender
// pengajuan cuti). Dibaca lewat getEmployee milik sendiri — pola yang sama sudah
// dipakai fitur slip gaji ("Slip Gaji milik diri sendiri" via getEmployee).
// `companies { id }` dipakai untuk memfilter hari libur per perusahaan.
export const GET_MY_WORK_PATTERN = gql`
  query GetMyWorkPattern($getEmployeeId: Int!) {
    getEmployee(id: $getEmployeeId) {
      data {
        id
        companies {
          id
        }
        workPattern {
          id
          name
          details {
            id
            weekday
            weekdayDisplay
            isWorkday
          }
        }
      }
    }
  }
`;

// Daftar hari libur (tanggal merah) pada rentang tanggal tertentu.
// `params` (HolidayParams): dateGte, dateLte, companyIds, pageSize.
export const LIST_HOLIDAY = gql`
  query ListHoliday($params: HolidayParams) {
    listHoliday(params: $params) {
      data {
        count
        results {
          id
          date
          name
        }
      }
    }
  }
`;
