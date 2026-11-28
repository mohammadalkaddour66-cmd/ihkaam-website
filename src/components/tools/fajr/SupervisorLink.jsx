import { Link } from 'react-router-dom'
import { Users, ArrowLeft } from 'lucide-react'

/* طريق مشرف الأطفال إلى أداة الشهادات بقالب الفجر في وضع التوليد الجماعي */
export default function SupervisorLink() {
  return (
    <Link to="/tools/certificate?t=fajr" className="fajr-credit-link flex-none">
      <Users size={18} className="shrink-0" color="#F1CC7C" />
      <span className="flex-1">تشرف على أطفال في المسجد؟ اطبع شهاداتهم دفعة واحدة</span>
      <ArrowLeft size={16} className="shrink-0" />
    </Link>
  )
}
