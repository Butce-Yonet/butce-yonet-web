import { formatMoney, intlLocale } from '@/utils/format';

// Harcama fark analizi yardımcıları. Hesaplama sunucuda; burada yalnızca gösterim.
// Bkz. api docs/spending-change-analysis-web-integration.md.

export const COMPARE_OPTIONS = ['previousPeriod', 'samePeriodLastYear', 'threeMonthAverage'];
export const CHANGE_TYPES = ['increased', 'decreased', 'new', 'gone', 'unchanged'];
const EPS = 0.01;

/** Bilinmeyen değişim tipi 'unchanged' gibi ele alınır. */
export const changeType = (t) => (CHANGE_TYPES.includes(t) ? t : 'unchanged');

export const isZero = (v) => Math.abs(Number(v) || 0) < EPS;

/** "2026-11-18T00:00:00" → Date (saat dilimi dönüşümü yok). */
export function parseDay(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Date → "YYYY-MM-DD" (işlemler sayfası filtresi). */
export function dayParam(date) {
    if (!date) return null;
    const p = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Date → "YYYY-MM" */
export const monthParam = (date) => dayParam(date)?.slice(0, 7) ?? null;

const capitalize = (s) => s.charAt(0).toLocaleUpperCase(intlLocale()) + s.slice(1);
const isTr = () => intlLocale().startsWith('tr');

export function monthName(date, { year = false, short = false } = {}) {
    return capitalize(date.toLocaleString(intlLocale(), { month: short ? 'short' : 'long', ...(year ? { year: 'numeric' } : {}) }));
}

const dayMonth = (date) => date.toLocaleString(intlLocale(), { day: 'numeric', month: 'short' });

/**
 * Dönem etiketi (bölüm 8.2):
 *  tam ay, başlangıç 1 → "Ekim" (yıl farklıysa "Ekim 2025")
 *  kısmi, başlangıç 1 → "Kasım 1–18" / "Nov 1–18"
 *  başlangıç ≠ 1     → "15 Eki – 14 Kas" / "Oct 15 – Nov 14"
 */
export function rangeLabel(range, { refYear } = {}) {
    const start = parseDay(range?.startDate);
    const end = parseDay(range?.endDate);
    if (!start || !end) return '';
    const withYear = refYear != null && start.getFullYear() !== refYear;

    if (start.getDate() !== 1) {
        const text = `${dayMonth(start)} – ${dayMonth(end)}`;
        return withYear ? `${text} ${end.getFullYear()}` : text;
    }

    const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    const fullMonth = end.getMonth() === start.getMonth() && end.getDate() === lastDay;
    if (fullMonth) return monthName(start, { year: withYear });

    const month = monthName(start, { year: false, short: !isTr() });
    const text = `${month} ${start.getDate()}–${end.getDate()}`;
    return withYear ? `${text} ${start.getFullYear()}` : text;
}

/** Karşılaştırma tarafının etiketi; threeMonthAverage'da "Son 3 ay ort.". */
export function comparisonLabel(t, report) {
    if (report?.compareTo === 'threeMonthAverage') return t('spendingChange.threeMonthAverageShort');
    const refYear = parseDay(report?.current?.startDate)?.getFullYear();
    return rangeLabel(report?.comparison, { refYear });
}

export const currentLabel = (report) => rangeLabel(report?.current);

const MINUS = '−';

/** İşaretli tutar: "+1.800 ₺", "−500 ₺". */
export function signedMoney(value, code, opts) {
    const v = Number(value) || 0;
    if (isZero(v)) return formatMoney(0, code, opts);
    return `${v > 0 ? '+' : MINUS}${formatMoney(Math.abs(v), code, opts)}`;
}

/** İşaretli yüzde, 1 ondalık: "+%43,9" (TR), "+43.9%" (EN). */
export function signedPercent(value) {
    if (value === null || value === undefined) return '';
    const text = new Intl.NumberFormat(intlLocale(), {
        style: 'percent',
        maximumFractionDigits: 1,
        signDisplay: 'exceptZero',
    }).format(Number(value) / 100);
    return text.replace('-', MINUS);
}

/**
 * Köprü → şelale çubukları (bölüm 6). Toplamlar zeminden, farklar bir önceki seviyeden başlar.
 * @returns {{ bars: Array<{key, label, start, end, kind, color?, delta?}>, level: number }}
 */
export function toWaterfall(t, report) {
    const bars = [{ key: 'prev', label: comparisonLabel(t, report), start: 0, end: report.previousTotal, kind: 'total' }];
    let level = Number(report.previousTotal) || 0;
    const step = (key, label, delta, extra = {}) => {
        const d = Number(delta) || 0;
        if (isZero(d)) return;
        bars.push({ key, label, start: level, end: level + d, delta: d, kind: d > 0 ? 'up' : 'down', ...extra });
        level += d;
    };
    (report.items || []).forEach((i) => step(`l${i.label.id}`, i.label.name, i.delta, { color: i.label.colorCode }));
    if (report.otherLabels) step('other', t('spendingChange.otherLabels', { n: report.otherLabels.count }), report.otherLabels.delta);
    step('multi', t('spendingChange.multiLabel'), report.multiLabelAdjustment, { multi: true });
    bars.push({ key: 'cur', label: currentLabel(report), start: 0, end: report.currentTotal, kind: 'total' });
    return { bars, level };
}

/** İşlemler sayfası bağlantısı: etiket(ler), dönem ve para birimiyle. */
export function transactionsLink(report, { labelId, unlabeled } = {}) {
    const query = {
        type: '1',
        start: dayParam(parseDay(report?.current?.startDate)),
        end: dayParam(parseDay(report?.current?.endDate)),
    };
    if (report?.currency?.id) query.currencyId = String(report.currency.id);
    if (labelId) query.labelIds = String(labelId);
    if (unlabeled) query.unlabeled = '1';
    return { path: '/transactions', query };
}
