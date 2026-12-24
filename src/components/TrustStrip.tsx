const items = [
  'فضة إسترلينية عيار 925',
  'توصيل إلى جميع المحافظات',
  'الدفع عند الاستلام',
  'استفسار مباشر عبر واتساب',
];

/**
 * شريط مزايا متحرك بأسلوب Marquee في Magic UI:
 * مجموعتان متطابقتان للالتفاف اللانهائي، تتوقفان عند التحويم/التركيز،
 * وتُعرض المجموعة الأولى لقارئات الشاشة مع إخفاء النسخة المكررة.
 */
export default function TrustStrip() {
  return (
    <section className="trust-strip" aria-label="مزايا AT SILVER">
      <div className="trust-track">
        {[0, 1].map((group) => (
          <div className="trust-group" key={group} aria-hidden={group > 0 ? 'true' : undefined}>
            {items.map((text) => (
              <span key={text}>
                {text}
                <i aria-hidden="true">◆</i>
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
