// Nama channel & event dipakai di server dan browser (tanpa library server agar aman di-bundle ke klien).
export const scheduleChannel = (userId: string) => `private-jadwal-${userId}`;
export const SCHEDULE_CHANGED = "jadwal-berubah";
