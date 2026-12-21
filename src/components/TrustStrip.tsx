import { ShieldCheck, Truck, Banknote, MessageCircle } from 'lucide-react';

export default function TrustStrip() {
  return (
    <div className="trust-strip">
      <div className="trust-inner">
        <span><ShieldCheck />فضة إسترلينية عيار 925</span>
        <span><Truck />توصيل إلى جميع المحافظات</span>
        <span><Banknote />الدفع عند الاستلام</span>
        <span><MessageCircle />استفسار مباشر عبر واتساب</span>
      </div>
    </div>
  );
}
