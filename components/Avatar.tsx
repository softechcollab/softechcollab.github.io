"use client";

import { useState } from "react";

const COLORS = ["#7c4dff", "#00acc1", "#f4511e", "#43a047", "#d81b60", "#fb8c00", "#3949ab"];
const colorFor = (name: string) => COLORS[[...name.toLowerCase()].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % COLORS.length];

/** a player's profile photo; shows their initial if there is none */
export default function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42, background: colorFor(name) }} aria-hidden="true">
      {failed ? (
        name.slice(0, 1).toUpperCase()
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small user photo from our own API
        <img src={`/api/avatar/${encodeURIComponent(name)}`} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} />
      )}
    </span>
  );
}
