"use client";

import { useState } from "react";

export type FeatureItem = readonly [string, string];

export default function FeatureAccordion({ items }: { items: readonly FeatureItem[] }) {
  const [active, setActive] = useState(0);

  return (
    <div>
      {items.map(([title, detail], index) => (
        <div className="jfeature" key={title}>
          <button aria-expanded={active === index} onClick={() => setActive(active === index ? -1 : index)}>
            {title}<b>{active === index ? "−" : "+"}</b>
          </button>
          {active === index && <p>{detail}</p>}
        </div>
      ))}
    </div>
  );
}
