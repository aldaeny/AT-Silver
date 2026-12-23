import { useEffect, useRef, useState } from 'react';

/**
 * مقدمة سينمائية عند الدخول: شعار AT SILVER يظهر بتكبير ناعم،
 * انعكاس ضوئي معدني يمسحه رأسياً، خط يتمدد، ثم انسحاب الستارة نحو البطل.
 * لا تبدأ الحركة إلا بعد رسم الشعار نفسه (مع سقف زمني احتياطي)،
 * وتُتخطى بأي نقرة أو تمرير أو لوحة مفاتيح، ولا تمنع التسوق أبداً.
 */
export default function IntroOverlay({ onDone }: { onDone: () => void }) {
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    window.setTimeout(onDone, 640);
  };

  // انتظار رسم الشعار حتى لا تظهر اللمعة وحدها على خلفية داكنة.
  useEffect(() => {
    let cancelled = false;
    const fallback = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 1200);
    const img = new Image();
    img.src = '/at-silver-logo.png';
    img
      .decode()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, []);

  // مؤقت الانسحاب يبدأ بعد ظهور الشعار.
  useEffect(() => {
    if (!ready || doneRef.current) return;
    const timer = window.setTimeout(finish, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // التخطي متاح دائماً، حتى أثناء التحميل.
  useEffect(() => {
    const skip = () => finish();
    window.addEventListener('keydown', skip);
    window.addEventListener('wheel', skip, { passive: true });
    window.addEventListener('touchstart', skip, { passive: true });
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('wheel', skip);
      window.removeEventListener('touchstart', skip);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`intro ${leaving ? 'is-leaving' : ''}`}
      role="presentation"
      aria-hidden={leaving ? true : undefined}
      onClick={finish}
    >
      {ready && (
        <>
          <div className="intro-logo">
            <img src="/at-silver-logo.png" alt="" width={1241} height={800} />
            <span className="intro-sheen" aria-hidden="true" />
          </div>
          <span className="intro-rule" aria-hidden="true" />
          <p className="intro-tag">فضة إيطالية عيار 925</p>
        </>
      )}
    </div>
  );
}
