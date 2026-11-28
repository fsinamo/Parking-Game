import React, {useEffect, useRef} from 'react';
import {VEHICLE_SPECS} from '../data/vehicles';
import {drawTopDownVehicle} from '../game/renderer';
import {VehicleConfig} from '../types/game';

interface VehiclePreviewSvgProps {
  config: VehicleConfig;
  width?: number;
  height?: number;
  rotate?: number;
}

export const VehiclePreviewCanvas: React.FC<VehiclePreviewSvgProps> = ({
  config,
  width = 240,
  height = 140,
  rotate = -0.22,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Subtle showroom spotlight ring
    const spot = ctx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, width * 0.45);
    spot.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
    spot.addColorStop(1, 'rgba(15, 20, 25, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, width, height);

    const spec = VEHICLE_SPECS[config.classId];
    ctx.translate(width / 2, height / 2);
    const scale = 1.45;
    ctx.scale(scale, scale);

    drawTopDownVehicle(ctx, 0, 0, rotate, 0.32, spec, config, {
      nightMode: true,
      braking: false,
      reversing: false,
    });

    ctx.restore();
  }, [config, width, height, rotate]);

  return (
    <canvas
      ref={canvasRef}
      style={{width, height}}
      className="mx-auto block"
      aria-label={`Pratinjau ${VEHICLE_SPECS[config.classId].name}`}
    />
  );
};
