"use client";

import { useState } from "react";

export type CityEntry = readonly [string, string, number, number, string];

export default function CityMap({ cities }: { cities: readonly CityEntry[] }) {
  const [selected, setSelected] = useState(2);
  const city = cities[selected] ?? cities[0];

  if (!city) return null;

  return (
    <div className="mapstage">
      <div className="matrixmap">
        <img src="/voices/india.webp" alt="Map of India" width="600" height="671" fetchPriority="high" decoding="async" />
        {cities.map(([name, , x, y], index) => (
          <button
            key={name}
            style={{ left: `${x}%`, top: `${y}%` }}
            className={index === selected ? "selected" : ""}
            aria-pressed={index === selected}
            aria-label={name}
            title={name}
            onFocus={() => setSelected(index)}
            onClick={() => setSelected(index)}
          />
        ))}
      </div>
      <a className="citycard" href="#download">
        <b>{city[1]}</b> {city[0]} ↗
      </a>
    </div>
  );
}
