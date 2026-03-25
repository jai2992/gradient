import React, { useState, useEffect, useRef, useMemo } from 'react';

/**
 * A simple Linear Regression visualizer component.
 * Features:
 * - Datapoint + Regression Line plot.
 * - Real-time Loss vs. Time graph.
 */

// Types
interface Point {
  x: number;
  y: number;
}

interface VisualizerProps {
  initialPoints?: Point[];
  mRange?: [number, number]; // [min, max]
  bRange?: [number, number]; // [min, max]
}

const DEFAULT_M_RANGE: [number, number] = [-2, 4];
const DEFAULT_B_RANGE: [number, number] = [-5, 15];

const LinearRegressionVisualizer: React.FC<VisualizerProps> = ({
  initialPoints,
  mRange = DEFAULT_M_RANGE,
  bRange = DEFAULT_B_RANGE,
}) => {
  // --- 1. State ---
  const [points, setPoints] = useState<Point[]>(initialPoints || []);
  const [m, setM] = useState<number>(1);
  const [b, setB] = useState<number>(0);
  const [lossHistory, setLossHistory] = useState<number[]>([]);

  // Canvas Refs
  const lossCanvasRef = useRef<HTMLCanvasElement>(null);
  const dataCanvasRef = useRef<HTMLCanvasElement>(null);

  // --- 2. Data Generation (if needed) ---
  useEffect(() => {
    if (!initialPoints || initialPoints.length === 0) {
      // Generate random linear data: y = 0.5x + 2 + noise
      const newPoints = Array.from({ length: 20 }, (_, i) => {
        const x = (i / 20) * 10; // 0 to 10
        const noise = (Math.random() - 0.5) * 3;
        const y = 0.5 * x + 2 + noise;
        return { x, y };
      });
      setPoints(newPoints);
    }
  }, [initialPoints]);

  // --- 3. Loss Calculation ---
  const calculateMSE = (slope: number, intercept: number) => {
    if (points.length === 0) return 0;
    const errorSum = points.reduce((sum, p) => {
      const pred = slope * p.x + intercept;
      return sum + Math.pow(p.y - pred, 2);
    }, 0);
    return errorSum / points.length;
  };

  const currentLoss = useMemo(() => calculateMSE(m, b), [m, b, points]);

  // Update history
  useEffect(() => {
      setLossHistory(prev => {
          // Keep last 300 points for a rolling window
          const newHistory = [...prev, currentLoss];
          if (newHistory.length > 300) {
              return newHistory.slice(newHistory.length - 300);
          }
          return newHistory;
      });
  }, [currentLoss]);


  // --- 4. Render Loss History Graph ---
  useEffect(() => {
    const canvas = lossCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    
    // Clear
    ctx.clearRect(0, 0, width, height);

    if (lossHistory.length === 0) return;

    // Determine scale for Y
    const maxLoss = Math.max(...lossHistory) * 1.1; // Add 10% headroom
    const minLoss = 0; 
    const rangeY = maxLoss - minLoss || 1;
    
    // X scale: spreading points across width
    const totalPoints = lossHistory.length;
    // We want to show at least ~50 points of width even if history is short to avoid stretched graph
    const visiblePoints = Math.max(totalPoints, 50); 
    
    const toX = (i: number) => (i / (visiblePoints - 1)) * width;
    const toY = (val: number) => height - ((val - minLoss) / rangeY) * (height - 20) - 10; // Padding 10px

    // Draw Grid (Horizontal)
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // 5 grid lines
    for(let i=0; i<=5; i++) {
        const val = minLoss + (rangeY * i) / 5;
        const y = toY(val);
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        
        // Label
        ctx.fillStyle = '#999';
        ctx.font = '10px sans-serif';
        // ctx.fillText(val.toFixed(1), 5, y - 2); // Avoid text overlap if tight
    }
    ctx.stroke();

    // Draw Loss Line
    ctx.beginPath();
    ctx.strokeStyle = '#ef4444'; // Red-500
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';

    lossHistory.forEach((val, i) => {
        const x = toX(i);
        const y = toY(val);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw Dot at current
    if (lossHistory.length > 0) {
        const lastIdx = lossHistory.length - 1;
        const lastX = toX(lastIdx);
        const lastY = toY(lossHistory[lastIdx]);

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(lastX, lastY, 4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(lastX, lastY, 2, 0, 2 * Math.PI);
        ctx.fill();
    }

  }, [lossHistory]); // Removed currentLoss from deps as it's not used directly inside

  // --- 5. Render Data Plot ---
  useEffect(() => {
    const canvas = dataCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Determine scale based on data
    const minX = 0, maxX = 10;
    const minY = 0, maxY = 15;
    
    const toCanvasX = (val: number) => ((val - minX) / (maxX - minX)) * width;
    const toCanvasY = (val: number) => height - ((val - minY) / (maxY - minY)) * height;

    // Clear
    ctx.clearRect(0, 0, width, height);
    
    // Draw Grid
    ctx.strokeStyle = '#eee';
    ctx.lineWidth = 1;
    for(let i=0; i<=10; i++) {
        const x = toCanvasX(i);
        const y = toCanvasY(i * 1.5); // somewhat arbitrary grid lines
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    // Draw Points
    points.forEach(p => {
        ctx.beginPath();
        ctx.arc(toCanvasX(p.x), toCanvasY(p.y), 4, 0, 2 * Math.PI);
        ctx.fillStyle = '#3b82f6'; // Blue-500
        ctx.fill();
    });

    // Draw Regression Line: y = mx + b
    const startX = minX;
    const endX = maxX;
    const startY = m * startX + b;
    const endY = m * endX + b;

    ctx.beginPath();
    ctx.moveTo(toCanvasX(startX), toCanvasY(startY));
    ctx.lineTo(toCanvasX(endX), toCanvasY(endY));
    ctx.strokeStyle = '#ef4444'; // Red-500
    ctx.lineWidth = 3;
    ctx.stroke();

  }, [m, b, points]);

  const containerStyle: React.CSSProperties = {
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'sans-serif',
      padding: '20px',
      maxWidth: '800px',
      margin: '0 auto',
      gap: '20px'
  };

  const rowStyle: React.CSSProperties = {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '20px',
      justifyContent: 'center'
  };

  const cardStyle: React.CSSProperties = {
      display: 'flex', // Flex to center internal canvas if needed
      flexDirection: 'column',
      border: '1px solid #ddd',
      borderRadius: '8px',
      padding: '16px',
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
      backgroundColor: 'white',
      alignItems: 'center'
  };

  return (
    <div style={containerStyle}>
      <h2 style={{ textAlign: 'center' }}>Linear Regression Loss Visualizer</h2>
      
      <div style={rowStyle}>
        {/* Plot 1: Data & Line */}
        <div style={cardStyle}>
          <h3>Data & Model</h3>
          <canvas 
            ref={dataCanvasRef} 
            width={300} 
            height={300} 
            style={{ border: '1px solid #eee' }}
          />
          <div style={{ marginTop: '10px', width: '100%' }}>
             <label style={{ display: 'block' }}>
               Slope (m): {m.toFixed(2)}
               <input 
                 type="range" 
                 min={mRange[0]} max={mRange[1]} step="0.01" 
                 value={m} 
                 onChange={(e) => setM(parseFloat(e.target.value))}
                 style={{ width: '100%' }}
               />
             </label>
             <label style={{ display: 'block', marginTop: '5px' }}>
               Intercept (b): {b.toFixed(2)}
               <input 
                 type="range" 
                 min={bRange[0]} max={bRange[1]} step="0.1" 
                 value={b} 
                 onChange={(e) => setB(parseFloat(e.target.value))}
                 style={{ width: '100%' }}
               />
             </label>
          </div>
        </div>

        {/* Plot 2: Loss History */}
        <div style={cardStyle}>
          <h3>Loss vs. Time</h3>
          <p style={{ fontSize: '0.8rem', color: '#666' }}>History of last 300 updates</p>
          <canvas 
            ref={lossCanvasRef} 
            width={300} 
            height={300} 
            style={{ border: '1px solid #eee' }}
          />
          <div style={{ marginTop: '10px', textAlign: 'center' }}>
             <strong>Current Loss: {currentLoss.toFixed(4)}</strong>
          </div>
        </div>
      </div>
      
      <div style={{...cardStyle, fontSize: '0.9rem', alignItems: 'flex-start'}}>
          <p><strong>Instructions:</strong></p>
          <ul>
              <li>Use the sliders to adjust the line slope (m) and intercept (b).</li>
              <li>Observe how the Loss (Mean Squared Error) changes over time in the graph on the right.</li>
              <li>The graph tracks your adjustments history. Try to lower the curve!</li>
          </ul>
      </div>
    </div>
  );
};

export default LinearRegressionVisualizer;
