import { useEffect, useRef, type PointerEvent } from 'react';
import { fitDisplayLinear, planckianXy, xyToRawLinear } from '../light/color';
import { clamp, rgbToSrgb8 } from '../light/math';

interface XyPadProps {
  x: number;
  y: number;
  onChange: (x: number, y: number) => void;
}

const SIZE = 180;

export function XyPad({ x, y, onChange }: XyPadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(SIZE, SIZE);
    const { data } = image;
    for (let py = 0; py < SIZE; py++) {
      for (let px = 0; px < SIZE; px++) {
        const cx = px / (SIZE - 1);
        const cy = 1 - py / (SIZE - 1);
        const raw = xyToRawLinear(cx, cy);
        const index = (py * SIZE + px) * 4;
        if (raw[0] < -0.03 || raw[1] < -0.03 || raw[2] < -0.03) {
          data[index] = 28;
          data[index + 1] = 25;
          data[index + 2] = 21;
          data[index + 3] = 255;
          continue;
        }
        const fit = fitDisplayLinear(raw[0], raw[1], raw[2]);
        const [r, g, b] = rgbToSrgb8(fit);
        data[index] = r;
        data[index + 1] = g;
        data[index + 2] = b;
        data[index + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.beginPath();
    for (let kelvin = 1800; kelvin <= 10000; kelvin += 50) {
      const point = planckianXy(kelvin);
      const px = point.x * (SIZE - 1);
      const py = (1 - point.y) * (SIZE - 1);
      if (kelvin === 1800) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }, []);

  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const nextX = clamp((event.clientX - rect.left) / rect.width, 0.02, 0.74);
    const nextY = clamp(1 - (event.clientY - rect.top) / rect.height, 0.02, 0.84);
    onChange(nextX, nextY);
  }

  return (
    <div
      className="xy"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={(event) => {
        if (event.buttons !== 1) return;
        pick(event);
      }}
    >
      <canvas ref={canvasRef} width={SIZE} height={SIZE} />
      <span className="xy-dot" style={{ left: `${x * 100}%`, top: `${(1 - y) * 100}%` }} />
    </div>
  );
}
