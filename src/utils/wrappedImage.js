import i18n from '@/locales';
import { formatMoney } from '@/utils/format';
import { formatPercent, formatCount, normalizePersona, PERSONA_STYLE } from '@/utils/wrapped';

// Paylaşım görseli: 1080×1920 (story). Cihazda Canvas 2D ile çizilir, backend görsel üretmez.
// Varsayılan olarak tutar içermez; sadece persona, oranlar ve sayılar. İşlem ve yer isimleri hiçbir zaman çizilmez.
const W = 1080;
const H = 1920;
const FONT = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const t = (key, params) => i18n.global.t(key, params);

function cardData(cards, type) {
    return cards.find((c) => c.type === type)?.data || null;
}

function wrapText(ctx, text, maxWidth) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > maxWidth && line) {
            lines.push(line);
            line = word;
        } else {
            line = next;
        }
    }
    if (line) lines.push(line);
    return lines;
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

/**
 * Paylaşım görselini çizer.
 * @param {{ year: number, persona: string, cards: Array, currency: object }} wrapped
 * @param {{ showAmounts?: boolean }} options
 * @returns {HTMLCanvasElement}
 */
export function renderShareImage(wrapped, { showAmounts = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const persona = normalizePersona(wrapped.persona);
    const style = PERSONA_STYLE[persona];

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, style.from);
    bg.addColorStop(1, style.to);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Dekoratif daireler
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.arc(W - 80, 260, 320, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(60, H - 220, 260, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    ctx.font = `700 44px ${FONT}`;
    ctx.fillText('Bütçe Yönet', W / 2, 150);

    ctx.globalAlpha = 0.85;
    ctx.font = `600 40px ${FONT}`;
    ctx.fillText(t('wrapped.share.imageHeading', { year: wrapped.year }).toLocaleUpperCase(), W / 2, 330);
    ctx.globalAlpha = 1;

    ctx.font = `800 120px ${FONT}`;
    let y = 520;
    for (const line of wrapText(ctx, t(`wrapped.personas.${persona}.title`), W - 160)) {
        ctx.fillText(line, W / 2, y);
        y += 130;
    }

    ctx.globalAlpha = 0.9;
    ctx.font = `400 44px ${FONT}`;
    y += 10;
    for (const line of wrapText(ctx, t(`wrapped.personas.${persona}.body`), W - 220)) {
        ctx.fillText(line, W / 2, y);
        y += 62;
    }
    ctx.globalAlpha = 1;

    const summary = cardData(wrapped.cards, 'Summary');
    const topLabel = cardData(wrapped.cards, 'TopLabel');
    const consistency = cardData(wrapped.cards, 'Consistency');
    const goals = cardData(wrapped.cards, 'Goals');
    const code = wrapped.currency?.code;

    const stats = [];
    if (summary) stats.push([t('wrapped.summary.savingsRate'), formatPercent(summary.savingsRate)]);
    if (topLabel) stats.push([t('wrapped.share.topCategoryShare'), formatPercent(topLabel.share)]);
    if (consistency) {
        stats.push([t('wrapped.consistency.transactionCount'), formatCount(consistency.transactionCount)]);
        stats.push([t('wrapped.consistency.longestStreak'), t('wrapped.days', { n: formatCount(consistency.longestStreak) })]);
    }
    if (goals) stats.push([t('wrapped.share.goalsCompleted'), formatCount(goals.completed)]);
    if (showAmounts && summary) {
        stats.push([t('wrapped.summary.income'), formatMoney(summary.income, code, { decimals: 0 })]);
        stats.push([t('wrapped.summary.expense'), formatMoney(summary.expense, code, { decimals: 0 })]);
    }

    // 2 sütunlu istatistik kutuları
    const top = Math.max(y + 60, 1000);
    const gap = 28;
    const boxW = (W - 120 - gap) / 2;
    const boxH = 170;
    stats.slice(0, 8).forEach(([label, value], i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 60 + col * (boxW + gap);
        const by = top + row * (boxH + gap);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        roundRect(ctx, x, by, boxW, boxH, 36);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'left';
        ctx.globalAlpha = 0.8;
        ctx.font = `500 32px ${FONT}`;
        ctx.fillText(label, x + 36, by + 62, boxW - 72);
        ctx.globalAlpha = 1;
        ctx.font = `800 56px ${FONT}`;
        ctx.fillText(value, x + 36, by + 132, boxW - 72);
    });

    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.85;
    ctx.font = `600 36px ${FONT}`;
    ctx.fillText(t('wrapped.share.imageFooter'), W / 2, H - 110);
    ctx.globalAlpha = 1;

    return canvas;
}

export function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), 'image/png');
    });
}
