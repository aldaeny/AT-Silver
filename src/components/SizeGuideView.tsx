import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { sizeGuideTabs } from '../sizeGuide';

export default function SizeGuideView({ onShop }: { onShop: () => void }) {
  const [active, setActive] = useState(sizeGuideTabs[0].id);
  const current = sizeGuideTabs.find((tab) => tab.id === active) || sizeGuideTabs[0];

  return (
    <section className="policies-page size-guide-page" aria-labelledby="size-guide-title">
      <div className="policies-head">
        <h1 id="size-guide-title">دليل المقاسات</h1>
      </div>
      <div className="policy-tabs" role="tablist" aria-label="أقسام دليل المقاسات">
        {sizeGuideTabs.map((tab) => (
          <button
            key={tab.id}
            id={`size-guide-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls="size-guide-panel"
            className={active === tab.id ? 'is-active' : ''}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <article
        className="policy-card size-guide-card"
        id="size-guide-panel"
        role="tabpanel"
        aria-labelledby={`size-guide-tab-${current.id}`}
        tabIndex={0}
      >
        <h2>{current.title}</h2>
        {current.intro.map((paragraph, index) => (
          <p className="size-guide-intro" key={index}>{paragraph}</p>
        ))}
        {current.steps && current.steps.length > 0 && (
          <section className="size-guide-steps">
            <h3>خطوات القياس</h3>
            <ol>
              {current.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          </section>
        )}
        {current.table && (
          <div className="size-guide-table-wrap">
            <table className="size-guide-table">
              <thead>
                <tr>
                  {current.table.headers.map((header, index) => (
                    <th key={index} scope="col">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {current.table.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {current.note && <p className="size-guide-note">{current.note}</p>}
      </article>
      <div className="policies-contact size-guide-actions">
        <button type="button" className="button dark" onClick={onShop}>
          تسوقي القطع <ArrowLeft size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
