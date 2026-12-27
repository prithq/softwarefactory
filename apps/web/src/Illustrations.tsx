import { Check, FileText, MessageSquare, Sparkles } from "lucide-react";

export function ProcessArt({ step }: { step: number }) {
  return (
    <div aria-hidden="true" className="sf-art">
      {step === 0 && (
        <div className="sf-inputs">
          <span>
            <FileText size={15} />
            Brief
          </span>
          <span>
            <MessageSquare size={15} />
            Notes
          </span>
          <svg viewBox="0 0 80 100" fill="none" stroke="#b9c2d7">
            <path d="M0 20H20L50 50H80M0 80H20L50 50" />
            <circle cx="50" cy="50" r="3" fill="#263ace" stroke="none" />
          </svg>
          <b>
            <Sparkles size={20} />
          </b>
        </div>
      )}
      {step === 1 && (
        <svg
          className="sf-layers"
          viewBox="0 0 240 200"
          fill="white"
          stroke="#cfd5e0"
        >
          {[54, 36, 18, 0].map((offset) => (
            <path
              key={offset}
              transform={`translate(0 ${offset})`}
              d="M29 90 97 23 211 67 143 134Z"
              fill={offset ? "white" : "#273aca"}
              stroke={offset ? "#cfd5e0" : "none"}
            />
          ))}
          <path d="M89 67l38 15m-46-7 65 25" stroke="white" strokeWidth="3" />
        </svg>
      )}
      {step === 2 && (
        <div className="sf-messages">
          <span>Can members reschedule?</span>
          <span>
            <Check size={14} /> Added to version 2
          </span>
        </div>
      )}
    </div>
  );
}

export function ProjectArt({ coral }: { coral: boolean }) {
  return (
    <svg
      viewBox="0 0 600 250"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="planet" cx=".22" cy=".2" r=".77">
          <stop stopColor="#f7ffa9" />
          <stop offset=".35" stopColor="#c5e635" />
          <stop offset=".82" stopColor="#202d14" />
          <stop offset="1" stopColor="#080a10" />
        </radialGradient>
        <linearGradient id="petal" x2=".8" y2=".5">
          <stop stopColor="#ffede0" />
          <stop offset=".55" stopColor="#ff7e68" />
          <stop offset="1" stopColor="#da1c08" />
        </linearGradient>
      </defs>
      {coral ? (
        Array.from({ length: 34 }, (_, i) => (
          <ellipse
            key={i}
            cx="445"
            cy="202"
            rx="212"
            ry="61"
            transform={`translate(${-260 + i * 10} ${120 - i * 3}) rotate(${-98 + i * 3} 445 202)`}
            fill="url(#petal)"
            stroke="#fff0de"
          />
        ))
      ) : (
        <g transform="rotate(-18 330 171)">
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx="330"
              cy="171"
              rx={152 + i * 70}
              ry={37 + i * 19}
              stroke="#617098"
              strokeWidth=".85"
              fill="none"
            />
          ))}
          <circle cx="336" cy="120" r="43" fill="url(#planet)" />
          <circle cx="480" cy="165" r="9" fill="url(#planet)" />
          <circle cx="111" cy="179" r="6" fill="url(#planet)" />
        </g>
      )}
    </svg>
  );
}
