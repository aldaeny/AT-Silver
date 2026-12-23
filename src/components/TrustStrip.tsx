const items = [
  'فضة إسترلينية عيار 925',
  'توصيل إلى جميع المحافظات',
  'الدفع عند الاستلام',
  'استفسار مباشر عبر واتساب',
];

export default function TrustStrip() {
  const row = [...items, ...items];
  return (
    <div className="trust-strip" aria-hidden="true">
      <div className="trust-track">
        {row.map((text, index) => (
          <span key={index}>
            {text}
            <i>◆</i>
          </span>
        ))}
      </div>
    </div>
  );
}
