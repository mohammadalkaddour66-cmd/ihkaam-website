/* زر «رجوع» في الهاتف يغلق النافذة المفتوحة، لا الأداة. لأول نافذة مدخلٌ واحد في سجل التصفح
   بالعنوان نفسه: «رجوع» يسحبه فتُغلق النافذة، وإغلاقها من زرها يسحبه بنفسه. */
const MARK = 'fajrSheet'
const stack = [] // دوال إغلاق النوافذ المفتوحة، أعلاها آخرها
let leaving = null // عنوان الصفحة لحظة سحبنا المدخل بأنفسنا
let listening = false

const marked = () => !!window.history.state?.[MARK]
const push = () => window.history.pushState({ ...window.history.state, [MARK]: true }, '')

/* يسحب المدخل ويُبقي العنوان كما كان (التثبيت على آيفون يضع التقدّم فيه والنافذة مفتوحة) */
function drop() {
  leaving = window.location.href
  window.history.back()
}

function onPop() {
  if (leaving !== null) {
    const href = leaving
    leaving = null
    /* بعد حدث hashchange لا قبله، وإلا قرأ ملتقطُ الرابط ما بعد # ومسحه */
    if (window.location.href !== href) setTimeout(() => window.history.replaceState(window.history.state, '', href), 50)
    if (stack.length && !marked()) push()
    return
  }
  if (marked()) {
    /* عودةٌ إلى مدخل نافذةٍ لم تعد مفتوحة (من صفحة الشهادات مثلاً): يُتخطّى */
    if (!stack.length) drop()
    return
  }
  if (!stack.length) return
  stack[stack.length - 1]()
  /* نافذة بقيت مفتوحة تحتاج مدخلها من جديد */
  setTimeout(() => { if (stack.length && !marked()) push() }, 60)
}

/** تُسجَّل النافذة عند فتحها، وتعيد دالة تُستدعى عند زوالها */
export function openLayer(close) {
  if (!listening) {
    window.addEventListener('popstate', onPop)
    listening = true
  }
  stack.push(close)
  if (leaving === null && !marked()) push()
  return () => {
    stack.splice(stack.lastIndexOf(close), 1)
    /* مؤجَّل: نافذةٌ تحلّ محلّ أخرى ترث المدخل */
    setTimeout(() => { if (!stack.length && leaving === null && marked()) drop() }, 0)
  }
}
