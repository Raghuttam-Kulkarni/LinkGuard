export function CyberBackdrop() {
  return <div className="tech-backdrop" aria-hidden="true">
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="linkguard-tech-grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" className="tech-backdrop__grid-line" /></pattern>
      </defs>
      <rect width="1440" height="900" className="tech-backdrop__grid" />
      <g className="tech-backdrop__traces">
        <path d="M0 520h220l42-42h150l34-34h165M1440 286h-210l-55 55h-110l-48 48H890M1440 690h-180l-40-40h-125l-45-45H930M0 250h172l48 48h130l46 46h170M720 0v118l44 44v92M1130 0v112l-38 38v120M550 900V790l40-40v-78" />
        <path d="M75 120h156l34 34h100M1360 500h-142l-38 38h-104M70 760h180l36-36h94" />
      </g>
      <g className="tech-backdrop__nodes"><circle cx="220" cy="520" r="4"/><circle cx="611" cy="444" r="4"/><circle cx="1230" cy="286" r="4"/><circle cx="930" cy="605" r="4"/><circle cx="172" cy="250" r="4"/><circle cx="1092" cy="150" r="4"/><circle cx="590" cy="750" r="4"/></g>
      <g className="tech-backdrop__binary">
        <text x="720" y="170">01001101 01101001 00110100</text><text x="720" y="188">10110010 01011001 01101001</text>
        <text x="110" y="670">01101001 00110100 10110010</text><text x="110" y="688">01011001 01101001 00110100</text>
        <text x="1160" y="770">01001101 10110010 01011001</text>
      </g>
      <g className="tech-backdrop__bars"><path d="M640 310h4v34h-4zm9-8h2v42h-2zm6 4h5v38h-5zm10-5h3v43h-3zm8 10h2v33h-2zm270 325h5v38h-5zm9-8h2v46h-2zm7 5h4v41h-4zm9-6h2v47h-2zm8 12h5v35h-5zm240-445h3v36h-3zm7-8h5v44h-5zm10 5h2v39h-2zm8-3h4v42h-4z" /></g>
    </svg>
  </div>;
}
