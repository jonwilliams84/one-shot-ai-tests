
export const team = {
  name: 'GemmaSpeedster',
  colour: '#4285F4'
};

export function createDriver(track) {
  const points = track.points;
  const n = points.length;
  const headings = new Float32Array(n);
  const curvatures = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    headings[i] = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
  }

  for (let i = 0; i < n; i++) {
    const h1 = headings[i];
    const h2 = headings[(i + 1) % n];
    let dh = h2 - h1;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    // Curvature is change in heading per metre. 
    // Points are 2m apart.
    curvatures[i] = dh / 2;
  }

  return function drive(state) {
    const { at, offset, heading, speed, x, y } = state;
    
    // Look ahead distance (in points)
    // Increase look-ahead at higher speeds for stability
    const lookAhead = 8 + Math.floor(speed * 1.5); 
    const targetIdx = Math.floor(at + lookAhead) % n;
    
    // Racing line: shift target towards the inside of the curve
    const curve = curvatures[Math.floor(at) % n];
    const targetPoint = points[targetIdx];
    
    // Shift target point based on curvature. 
    // curve > 0 means left turn, so shift target to the left (positive offset).
    // But wait, offset is relative to the center line.
    // To cut a left turn, we move left.
    const shiftAmount = curve * 10; // heuristic
    const h = headings[targetIdx];
    const tx = targetPoint[0] + Math.sin(h) * shiftAmount;
    const ty = targetPoint[1] - Math.cos(h) * shiftAmount;

    const dx = tx - x;
    const dy = ty - y;
    const targetHeading = Math.atan2(dy, dx);

    let headingError = targetHeading - heading;
    while (headingError > Math.PI) headingError -= 2 * Math.PI;
    while (headingError < -Math.PI) headingError += 2 * Math.PI;

    // Steering: PD controller
    const steer = 0.6 * headingError - 0.05 * offset;

    // Throttle: Grip-limited speed
    // ay = speed^2 * curvature. Max ay = GRIP.
    // speed_max = sqrt(GRIP / |curvature|)
    const GRIP = 22;
    const currentCurve = Math.abs(curvatures[Math.floor(at) % n]);
    let maxSpeed = currentCurve > 0.001 ? Math.sqrt(GRIP / currentCurve) : 100;
    
    // Look ahead to see if we need to brake for an upcoming curve
    let minMaxSpeed = maxSpeed;
    for (let j = 1; j < 20; j++) {
        const idx = Math.floor(at + j) % n;
        const c = Math.abs(curvatures[idx]);
        const s = c > 0.001 ? Math.sqrt(GRIP / c) : 100;
        if (s < minMaxSpeed) minMaxSpeed = s;
    }

    let throttle = 1.0;
    if (speed > minMaxSpeed) {
        throttle = -0.5 * (speed - minMaxSpeed);
    } else {
        throttle = 1.0; // Full throttle if below minMaxSpeed
    }
    
    // Further reduce throttle for large heading errors
    throttle -= Math.abs(headingError) * 0.5;

    return {
      steer: Math.max(-1, Math.min(1, steer)),
      throttle: Math.max(-1, Math.min(1, throttle))
    };
  };
}
