// قراءة بيانات الرابط الشخصي من جزء #. بلا استيرادات: يدخل الحزمة الأولى للموقع (boot.js).
export function extractPayload(hash) {
  return /[#&]p=([A-Za-z0-9_-]{8,})/.exec(hash || '')?.[1] ?? null
}
