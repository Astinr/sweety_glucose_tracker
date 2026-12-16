import React from "react";
import { Droplet, Plus } from "lucide-react";

export default function LoginBackground() {
  const trace =
    "M0 100 H105 q12 0 20 -10 t20 0 t20 10 h24 l10 15 17 -80 19 113 15 -48 h20 q12 0 24 -16 t26 0 t22 16 H970 q14 0 23 -10 t20 0 t20 10 h27 l10 13 16 -72 18 102 16 -43 h20 q10 0 23 -16 t26 0 t23 16 H1400";
  return (
    <div className="login-art" aria-hidden="true">
      <svg
        className="heartbeat"
        viewBox="0 0 1400 200"
        preserveAspectRatio="none"
      >
        <path d={trace} />
        <path className="signal" d={trace} pathLength="100" />
      </svg>
      <Plus className="symbol cross-one" />
      <Droplet className="symbol drop-one" />
      <Plus className="symbol cross-two" />
      <Droplet className="symbol drop-two" />
      <Plus className="symbol cross-three" />
      <Plus className="symbol cross-four" />
    </div>
  );
}
