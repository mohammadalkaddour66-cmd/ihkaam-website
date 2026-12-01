import { ChevronLeft } from 'lucide-react'

/* سطر من قائمة «الإعداد»: أيقونة، وعنوان، وقيمته تحته. السهم لما يفتح نافذة، وبلا سهم (act)
   لما يُنفَّذ من الضغطة نفسها */
export default function SettingRow({ icon: Icon, title, value, onClick, act = false, warn = false }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={`fm-set${warn ? ' is-warn' : ''}`}>
        <span className="fm-set-ico"><Icon size={19} aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <b>{title}</b>
          {value && <small>{value}</small>}
        </span>
        {!act && <ChevronLeft size={17} aria-hidden className="shrink-0 opacity-60" />}
      </button>
    </li>
  )
}
