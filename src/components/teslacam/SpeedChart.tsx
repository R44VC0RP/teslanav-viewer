'use client';

import { useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { VideoFrame } from '@/types/telemetry';

// Dynamic import Chart.js to avoid SSR issues
let Chart: typeof import('chart.js').Chart | null = null;

interface SpeedChartProps {
  frames: VideoFrame[];
  durations: number[];
}

export function SpeedChart({ frames, durations }: SpeedChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<InstanceType<typeof import('chart.js').Chart> | null>(null);

  useEffect(() => {
    const initChart = async () => {
      if (typeof window === 'undefined' || !canvasRef.current) return;
      
      if (!Chart) {
        const ChartJS = await import('chart.js');
        ChartJS.Chart.register(
          ChartJS.LineElement,
          ChartJS.PointElement,
          ChartJS.LinearScale,
          ChartJS.CategoryScale,
          ChartJS.Filler,
        );
        Chart = ChartJS.Chart;
      }

      if (chartRef.current) {
        chartRef.current.destroy();
      }

      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;

      // Sample data
      const sampleRate = 20;
      const labels: string[] = [];
      const data: number[] = [];
      
      let time = 0;
      frames.forEach((f, i) => {
        if (i % sampleRate === 0 && f.sei) {
          const mph = (f.sei.vehicleSpeedMps || 0) * 2.23694;
          labels.push(time.toFixed(1));
          data.push(mph);
        }
        time += (durations[i] || 33.33) / 1000;
      });

      chartRef.current = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: 'Speed',
            data,
            borderColor: '#00f3ff',
            backgroundColor: 'rgba(0, 243, 255, 0.1)',
            borderWidth: 1,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: { 
            legend: { display: false } 
          },
          scales: {
            x: { display: false },
            y: { 
              beginAtZero: true, 
              grid: { color: '#222' }, 
              ticks: { 
                font: { size: 9 },
                color: '#666',
              } 
            },
          },
        },
      });
    };

    initChart();

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [frames, durations]);

  if (frames.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Speed</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No data</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Speed</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-24">
          <canvas ref={canvasRef} />
        </div>
      </CardContent>
    </Card>
  );
}
