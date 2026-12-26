import { Glasses } from "./Brand";

export function Notebook() {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 208" fill="none" stroke="var(--ink)" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <path fill="var(--cyan)" stroke="none" d="M63 40Q65 63 89 66Q65 68 63 92Q60 68 37 66Q60 63 63 40Z" />
      <path fill="var(--violet)" stroke="none" d="M287 145Q290 164 307 165Q290 168 287 187Q285 168 266 165Q285 164 287 145Z" />
      <g transform="rotate(-12 165 103)">
        <rect x="103" y="28" width="127" height="158" rx="14" fill="var(--violet)" />
        <rect x="99" y="21" width="128" height="159" rx="14" fill="white" />
        <rect x="96" y="14" width="128" height="155" rx="14" fill="var(--violet)" />
        <path d="M118 16v151" strokeWidth="3" />
        {[38, 65, 92, 119, 146].map(y => <g key={y}>
          <circle cx="106" cy={y} r="3" fill="var(--ink)" />
          <path d={`M86 ${y}h20`} strokeWidth="7" />
        </g>)}
        <rect x="131" y="49" width="79" height="62" rx="9" fill="white" />
        <g transform="translate(125 50) scale(.18)" color="var(--ink)" stroke="none"><Glasses /></g>
        <path d="M147 133h43" strokeWidth="6" />
      </g>
      <g transform="rotate(31 253 100)">
        <path d="M240 43h27v91l-13.5 27-13.5-27Z" fill="white" />
        <rect x="240" y="25" width="27" height="31" rx="8" fill="var(--cyan)" />
        <path d="M240 50h27v84l-7-4-6 4-7-4-7 4Z" fill="var(--lime)" />
        <path d="M240 50h27v12h-27z" fill="white" />
        <path d="M253 63v67" strokeWidth="3" />
        <path d="M249 151h9l-4.5 10Z" fill="var(--ink)" />
      </g>
      <path d="m315 69 13-6m-17-8 5-8m-1 35 9 4M47 143l11-4m-8-12-10-6" stroke="var(--text)" />
    </svg>
  );
}
