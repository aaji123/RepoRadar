"use client";

import { useState } from "react";

export function RangeFilter({ label, name, value, min, max, step }: { label: string; name: string; value: number; min: number; max: number; step: number }) {
  const [current, setCurrent] = useState(value);
  return (
    <label>
      <span>{label} <output>{current.toLocaleString()}</output></span>
      <input name={name} type="range" min={min} max={max} step={step} value={current} onChange={(event) => setCurrent(Number(event.target.value))} />
    </label>
  );
}
