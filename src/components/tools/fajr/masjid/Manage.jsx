import { useState } from 'react'
import { Plus, Send, Save, Award, Check, ChevronLeft, Users, CalendarDays, UserRound, Trash2, Download, FileSpreadsheet } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import CampaignForm from './CampaignForm.jsx'
import Certificates from './Certificates.jsx'
import GroupSheet from './GroupSheet.jsx'
import ImportButton from './ImportButton.jsx'
import PasteLink from './PasteLink.jsx'
import ExcelImport from './ExcelImport.jsx'
import SettingRow from './SettingRow.jsx'
import DeviceRows from './OfflineCard.jsx'
import { btn, gold, soft, danger, dangerSoft } from '../ui.js'
import { liveGroups, liveKids, findGroup, addGroup, editCampaign, endDate, regularCount, LIMITS } from '../../../../tools/fajr/masjid/core.js'
import { heroes } from '../../../../tools/fajr/masjid/certs.js'
import { formatNumeric } from '../../../../tools/quran/dates.js'
import { changeCampaign, setMasjid, getMasjid } from './store.js'
import { sendCampaign, SENT_TEXT } from './share.js'

const ROLE_CHOICES = [
  ['manager', 'مدير الحملة', 'تستلم ملفات المشرفين وترى النتائج'],
  ['supervisor', 'مشرف مجموعة', 'تتفقّد وترسل ملف الحضور للمدير'],
  ['solo', 'أتفقّد وحدي', 'تتفقّد وتصدر الشهادات بنفسك'],
]

/* «الإعداد»: قائمة واحدة، كل سطر عملٌ واحد وتفصيله في نافذته. الأسماء، فاستلام ملف المدير (للمشرف)
   أو الشهادات (لغيره)، فحفظ النسخة، فالحملة، فالدور. استعادة النسخة من شاشة البداية لا من هنا */
export default function Manage({ role, campaign, today, backupAt, offline, openGroup, onOpenGroup, onFiles, onNotice }) {
  const [name, setName] = useState('')
  const [dialog, setDialog] = useState('') // '' | 'groups' | 'excel' | 'certs' | 'campaign' | 'delete' | 'role'
  const [sent, setSent] = useState('')
  const [moved, setMoved] = useState('') // رسالة نقلٍ أفرغ «بلا مجموعة»
  const groups = liveGroups(campaign)
  const group = openGroup ? findGroup(campaign, openGroup) : null
  const supervisor = role === 'supervisor'
  const canAdd = !supervisor && regularCount(campaign.groups) < LIMITS.maxGroups
  /* مجموعة واحدة لغير المدير: سطرها يفتح أسماءها مباشرة */
  const single = role !== 'manager' && groups.length === 1
  const total = groups.reduce((n, g) => n + liveKids(g).length, 0)
  const period = `من ${formatNumeric(campaign.start)} إلى ${formatNumeric(endDate(campaign))}`
  const saved = backupAt ? `آخر حفظ: ${new Date(backupAt).toLocaleDateString('en-GB')}` : 'لم تُحفظ بعد'

  function add(e) {
    e.preventDefault()
    const { campaign: next, id } = addGroup(getMasjid().campaign, { name })
    if (!id) return
    setMasjid((s) => ({ ...s, campaign: next, group: s.group || id }))
    setName('')
    setDialog('groups') // بعد لصق الأسماء يعود إلى القائمة، فيضيف التالية
    onOpenGroup(id)
  }

  const send = async () => setSent(SENT_TEXT[await sendCampaign(campaign)])
  const open = (next) => { setSent(''); setMoved(''); setDialog(next) }
  const close = () => { setMoved(''); setDialog('') }
  const setRole = (next) => { setSent(''); setDialog(''); setMasjid((s) => ({ ...s, role: next })) }
  const toExcel = () => { onOpenGroup(''); open('excel') }

  const addForm = (
    <form onSubmit={add} className="flex gap-2">
      <input className="fajr-field" value={name} maxLength={LIMITS.groupMax} onChange={(e) => setName(e.target.value)} placeholder="مثل: الأشبال" aria-label="اسم المجموعة الجديدة" />
      <button type="submit" disabled={!name.trim()} className={`${btn} shrink-0`} style={gold}><Plus size={18} /> أضف</button>
    </form>
  )
  const excelLink = <button type="button" onClick={toExcel} className="fm-link w-full justify-center"><FileSpreadsheet size={16} /> استيراد من Excel</button>

  return (
    <>
      {!groups.length && canAdd && (
        <section className="fajr-panel space-y-3" aria-labelledby="fm-first">
          <h2 id="fm-first" className="fm-title">ابدأ بإضافة مجموعة</h2>
          {addForm}
          {excelLink}
        </section>
      )}

      <ul className="fm-menu">
        {groups.length > 0 && (single
          ? <SettingRow icon={Users} title="الأسماء" value={`${total} طفلاً`} onClick={() => { open(''); onOpenGroup(groups[0].id) }} />
          : <SettingRow icon={Users} title="المجموعات" value={`العدد: ${groups.length} · الأطفال: ${total}`} onClick={() => open('groups')} />)}
        {supervisor && (
          <li>
            <ImportButton onFiles={onFiles} multiple className="fm-set">
              <span className="fm-set-ico"><Download size={19} aria-hidden /></span>
              <span className="min-w-0 flex-1"><b>استلام ملف من المدير</b><small>أسماء جديدة أو مجموعة أخرى</small></span>
            </ImportButton>
            <PasteLink collapsed onTexts={(texts) => onFiles(texts.map((text) => ({ name: 'رابط المدير', text })))} />
          </li>
        )}
        {!supervisor && <SettingRow icon={Award} title="الشهادات" value={`الأبطال: ${heroes(campaign).length}`} onClick={() => open('certs')} />}
        <SettingRow icon={Save} title="حفظ نسخة احتياطية" value={saved} act onClick={send} />
        <SettingRow icon={CalendarDays} title="الحملة" value={period} onClick={() => open('campaign')} />
        <SettingRow icon={UserRound} title="دوري" value={ROLE_CHOICES.find(([key]) => key === role)[1]} onClick={() => open('role')} />
        <DeviceRows offline={offline} />
      </ul>

      <p role="status" className={!dialog && sent ? 'fm-ok' : 'sr-only'}>{!dialog && sent}</p>

      {!supervisor && <a href="/ihkaam" className="fm-promo">متابعة الحفظ وبوابة ولي الأمر؟ منصة إحكام</a>}

      {group && <GroupSheet key={group.id} role={role} campaign={campaign} group={group} today={today} onClose={() => onOpenGroup('')}
        onEmptied={(text) => { setMoved(text); onOpenGroup('') }}
        onMore={single && canAdd && dialog !== 'groups' ? () => { onOpenGroup(''); open('groups') } : undefined}
        onExcel={!supervisor && dialog !== 'groups' ? toExcel : undefined} />}

      {dialog === 'excel' && !supervisor && <ExcelImport campaign={campaign} solo={role === 'solo'} onClose={close} onDone={(msg) => { close(); onNotice(msg) }} />}

      {dialog === 'groups' && !group && (
        <Sheet title="المجموعات" onClose={close}>
          {moved && <p role="status" className="fm-ok mb-3">{moved}</p>}
          {canAdd && addForm}
          {!supervisor && excelLink}
          {groups.length > 0 && (
            <ul className="fm-rows">
              {[...groups].sort((a, b) => !!b.pool - !!a.pool).map((g) => (
                <li key={g.id} className="!p-0">
                  <button type="button" onClick={() => onOpenGroup(g.id)} className="fm-group">
                    <b className="min-w-0 flex-1 text-start break-words">{g.name}</b>
                    <span className="fm-sub shrink-0">{liveKids(g).length} طفلاً</span>
                    <ChevronLeft size={17} aria-hidden className="shrink-0 opacity-60" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}

      {dialog === 'certs' && !supervisor && <Certificates solo={role === 'solo'} campaign={campaign} today={today} onClose={close} />}

      {dialog === 'campaign' && (
        <Sheet title={campaign.name} onClose={close}>
          {supervisor ? (
            <p className="fajr-sheet-text">{period}<br />البطل من حضر {campaign.need} من {campaign.days}</p>
          ) : (
            <>
              <p className="fajr-hint !mt-0 mb-3">تعديلها بعد البدء لا يمحو تسجيلاً. الأيام خارج المدة لا تُحسب.</p>
              <CampaignForm initial={campaign} today={today} submitLabel="احفظ التعديل" onSubmit={(v) => { changeCampaign((c) => editCampaign(c, v)); close() }} />
            </>
          )}
          <button type="button" onClick={() => open('delete')} className={`${btn} w-full mt-6`} style={dangerSoft}><Trash2 size={17} /> حذف الحملة</button>
        </Sheet>
      )}

      {dialog === 'delete' && (
        <Sheet title="حذف الحملة من هذا الجهاز؟" onClose={close}>
          <p className="fajr-sheet-text">تُمحى «{campaign.name}» بمجموعاتها وما سُجّل فيها، ولا تعود إلا من نسخة حفظتها، تفتحها من شاشة البداية بزر «استلمت ملفاً».</p>
          <button type="button" onClick={send} className={`${btn} w-full mt-3`} style={gold}><Send size={18} /> {supervisor ? 'أرسل ملف الحضور للمدير أولاً' : 'احفظ نسخة أولاً'}</button>
          {sent && <p className="fajr-hint">{sent}</p>}
          <button type="button" onClick={() => { setMasjid((s) => ({ ...s, campaign: null, group: null, backupAt: 0, role: 'manager' })) }} className={`${btn} w-full mt-2`} style={danger}>نعم، احذف</button>
          <button type="button" onClick={close} className={`${btn} w-full mt-2`} style={soft}>أبقِها</button>
        </Sheet>
      )}

      {dialog === 'role' && (
        <Sheet title="دوري" onClose={close}>
          <div className="space-y-2">
            {ROLE_CHOICES.map(([key, title, text]) => (
              <button key={key} type="button" aria-pressed={key === role} onClick={() => setRole(key)} className="fm-choice">
                <span className="min-w-0 flex-1"><b>{title}</b><small>{text}</small></span>
                {key === role && <Check size={20} strokeWidth={3} aria-hidden className="shrink-0" />}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}
