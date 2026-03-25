import { useState } from "react";
import { complex, add, multiply, abs, arg } from "mathjs";

export default function App() {
  const [phiDeg, setPhiDeg] = useState(20);
  const [Imag, setImag] = useState(1);
  const [Escale, setEscale] = useState(1);

  const U = complex(1, 0);
  const Xs = 1;

  const phi = (phiDeg * Math.PI) / 180;

  const I = complex(Imag * Math.cos(phi), Imag * Math.sin(phi));
  const jXsI = multiply(complex(0, Xs), I);
  const E = add(U, jXsI);
  const E_scaled = multiply(E, Escale);

  const phiRad = arg(I);
  const deltaRad = arg(E_scaled);

  let state = "";
  if (abs(E_scaled) > abs(U)) state = "übererregt";
  else if (abs(E_scaled) < abs(U)) state = "untererregt";
  else state = "normal";

  const origin = { x: 250, y: 200 };
  const scale = 100;

  const toXY = (z) => ({
    x: origin.x + z.re * scale,
    y: origin.y - z.im * scale,
  });

  const drawVector = (z, color, label) => {
    const end = toXY(z);
    return (
      <>
        <line x1={origin.x} y1={origin.y} x2={end.x} y2={end.y} stroke={color} strokeWidth="2" />
        <text x={end.x + 5} y={end.y} fill={color}>{label}</text>
      </>
    );
  };

  const drawAngleArc = (angleRad, radius, color, label) => {
    const start = { x: origin.x + radius, y: origin.y };
    const end = {
      x: origin.x + radius * Math.cos(angleRad),
      y: origin.y - radius * Math.sin(angleRad),
    };

    const largeArc = Math.abs(angleRad) > Math.PI ? 1 : 0;
    const sweep = angleRad > 0 ? 0 : 1;

    return (
      <>
        <path
          d={`M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${end.x} ${end.y}`}
          stroke={color}
          fill="none"
          strokeWidth="2"
        />
        <text
          x={origin.x + radius * 0.7 * Math.cos(angleRad / 2)}
          y={origin.y - radius * 0.7 * Math.sin(angleRad / 2)}
          fill={color}
        >
          {label}
        </text>
      </>
    );
  };

  const sign = Math.sign(jXsI.im || 1);

  return (
    <div style={{ display: "flex", padding: 20 }}>

      {/* 控制 */}
      <div style={{ width: 250 }}>
        <h3>控制</h3>

        <div>
          φ<sub>N</sub>: {phiDeg.toFixed(1)}°
          <input type="range" min="-90" max="90" value={phiDeg}
            onChange={(e) => setPhiDeg(Number(e.target.value))}
          />
        </div>

        <div>
          I<sub>N</sub>: {Imag.toFixed(2)}
          <input type="range" min="0.2" max="2" step="0.1" value={Imag}
            onChange={(e) => setImag(Number(e.target.value))}
          />
        </div>

        <div>
          U<sub>PN</sub> scale: {Escale.toFixed(2)}
          <input type="range" min="0.5" max="2" step="0.1" value={Escale}
            onChange={(e) => setEscale(Number(e.target.value))}
          />
        </div>

        <h3>状态</h3>
        <div>cosφ<sub>N</sub> = {Math.cos(phi).toFixed(2)}</div>
        <div>ϑ<sub>N</sub> = {(deltaRad * 180 / Math.PI).toFixed(1)}°</div>
        <div style={{ fontWeight: "bold", color: "red" }}>{state}</div>
      </div>

      {/* 图 */}
      <div style={{ display: "flex", flexDirection: "column" }}>

        {/* ===== 相量图 ===== */}
        <svg width="600" height="400" style={{ border: "1px solid black" }}>
          <line x1="0" y1="200" x2="600" y2="200" stroke="gray" />
          <line x1="250" y1="0" x2="250" y2="400" stroke="gray" />

          {/* ----- 有功电流投影 (I·cosφ) ----- */}
          <line
            x1={toXY(I).x}
            y1={toXY(I).y}
            x2={toXY(I).x}
            y2={origin.y}
            stroke="gray"
            strokeDasharray="5,5"
          />
          <line
            x1={origin.x}
            y1={origin.y}
            x2={toXY(I).x}
            y2={origin.y}
            stroke="orange"
            strokeWidth="4"
          />
          <text
            x={origin.x + (toXY(I).x - origin.x) / 2}
            y={origin.y + 20}
            fill="orange"
            fontWeight="bold"
            textAnchor="middle"
          >
            I<tspan baselineShift="sub" fontSize="smaller">N</tspan>·cosφ<tspan baselineShift="sub" fontSize="smaller">N</tspan> (∝ P)
          </text>

          {drawVector(U, "blue", <><tspan textDecoration="underline">U</tspan><tspan baselineShift="sub" fontSize="smaller">SN</tspan></>)}
          {drawVector(I, "green", <><tspan textDecoration="underline">I</tspan><tspan baselineShift="sub" fontSize="smaller">N</tspan></>)}
          {drawVector(jXsI, "purple", <>jX<tspan baselineShift="sub" fontSize="smaller">S</tspan><tspan textDecoration="underline">I</tspan><tspan baselineShift="sub" fontSize="smaller">N</tspan></>)}
          {drawVector(E_scaled, "red", <><tspan textDecoration="underline">U</tspan><tspan baselineShift="sub" fontSize="smaller">PN</tspan></>)}

          {drawAngleArc(phiRad, 50, "green", <>φ<tspan baselineShift="sub" fontSize="smaller">N</tspan></>)}
          {drawAngleArc(deltaRad, 80, "red", <>ϑ<tspan baselineShift="sub" fontSize="smaller">N</tspan></>)}
        </svg>

        {/* ===== 标准电路（完全联动）===== */}
        <svg width="600" height="240" style={{ border: "1px solid gray", marginTop: 20 }}>
          {/* 底侧参考回路 (Neutral/Earth return) */}
          <line x1="150" y1="180" x2="450" y2="180" stroke="black" strokeWidth="2" />
          {/* 接地符号 */}
          <line x1="450" y1="180" x2="450" y2="200" stroke="black" strokeWidth="2" />
          <line x1="435" y1="200" x2="465" y2="200" stroke="black" strokeWidth="2" />
          <line x1="440" y1="205" x2="460" y2="205" stroke="black" strokeWidth="2" />
          <line x1="445" y1="210" x2="455" y2="210" stroke="black" strokeWidth="2" />

          {/* ----- 发电机 E (AC Voltage Source) ----- */}
          <line x1="150" y1="180" x2="150" y2="150" stroke="black" strokeWidth="2" />
          <line x1="150" y1="110" x2="150" y2="80" stroke="black" strokeWidth="2" />
          <circle cx="150" cy="130" r="20" fill="white" stroke="black" strokeWidth="2" />
          <text x="110" y="135" fontSize="16" fontWeight="bold"><tspan textDecoration="underline">U</tspan><tspan baselineShift="sub" fontSize="smaller">PN</tspan></text>
          {/* 交流波浪线 */}
          <path d="M 138 130 Q 144 120 150 130 T 162 130" fill="none" stroke="black" strokeWidth="1.5" />

          {/* ----- 线路 ----- */}
          <line x1="150" y1="80" x2="260" y2="80" stroke="black" strokeWidth="2" />

          {/* ----- 同步电抗 jXs (Inductance/Impedance) ----- */}
          <rect x="260" y="65" width="80" height="30" fill="white" stroke="black" strokeWidth="2" />
          <text x="265" y="86" fontSize="16" fontWeight="bold">jX<tspan baselineShift="sub" fontSize="smaller">S</tspan></text>

          <line x1="340" y1="80" x2="450" y2="80" stroke="black" strokeWidth="2" />

          {/* ----- 无限大电网 U (AC Voltage Source) ----- */}
          <line x1="450" y1="180" x2="450" y2="150" stroke="black" strokeWidth="2" />
          <line x1="450" y1="110" x2="450" y2="80" stroke="black" strokeWidth="2" />
          <circle cx="450" cy="130" r="20" fill="white" stroke="black" strokeWidth="2" />
          <text x="473" y="135" fontSize="16" fontWeight="bold"><tspan textDecoration="underline">U</tspan><tspan baselineShift="sub" fontSize="smaller">SN</tspan></text>
          <path d="M 438 130 Q 444 120 450 130 T 462 130" fill="none" stroke="black" strokeWidth="1.5" />

          {/* ----- 主回路电流 I (与相量图绑定) ----- */}
          <g transform="translate(210, 50)">
            <g transform={`rotate(${-phiDeg})`}>
              <line x1="-30" y1="0" x2="30" y2="0" stroke="green" strokeWidth="2" />
              <polygon points="30,0 20,-5 20,5" fill="green" />
            </g>
            <text x="-15" y="-15" fontSize="16" fontWeight="bold" fill="green"><tspan textDecoration="underline">I</tspan><tspan baselineShift="sub" fontSize="smaller">N</tspan></text>
          </g>

        </svg>

      </div>
    </div>
  );
}