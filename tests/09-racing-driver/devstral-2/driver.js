// Racing driver: "Velocity Vipers"
// Strategy: Stable center-line following with smart braking

export const team = { name: "Velocity Vipers", colour: "#00FF00" };

export function createDriver(track) {
  const points = track.points;
  const n = points.length;
  
  // Precompute curvature and segment lengths
  const curvature = new Array(n).fill(0);
  const segmentLength = new Array(n);
  const targetSpeed = new Array(n);
  
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const prev = (i - 1 + n) % n;
    
    // Calculate segment length
    const dx = points[next][0] - points[i][0];
    const dy = points[next][1] - points[i][1];
    segmentLength[i] = Math.sqrt(dx * dx + dy * dy);
    
    // Simple curvature approximation
    const dx_prev = points[i][0] - points[prev][0];
    const dy_prev = points[i][1] - points[prev][1];
    
    // Cross product for turn direction and magnitude
    const cross = dx * dy_prev - dy * dx_prev;
    const turnMag = Math.abs(cross) / (segmentLength[i] + segmentLength[prev]);
    curvature[i] = turnMag / 2; // Scale down
    
    // Target speed based on curvature
    const maxLateral = 20; // Slightly less than max grip
    const minRadius = 15;
    const effectiveRadius = 1 / Math.max(0.001, curvature[i]);
    const clampedRadius = Math.max(minRadius, effectiveRadius);
    const targetV = Math.sqrt(maxLateral * clampedRadius);
    
    // Be conservative
    targetSpeed[i] = targetV * 0.85;
  }
  
  // Smooth target speeds
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < n; i++) {
      const prev = (i - 1 + n) % n;
      const next = (i + 1) % n;
      targetSpeed[i] = (targetSpeed[prev] + targetSpeed[i] * 2 + targetSpeed[next]) / 4;
    }
  }
  
  // Precompute cumulative distance
  const cumulativeDist = new Array(n + 1);
  cumulativeDist[0] = 0;
  for (let i = 0; i < n; i++) {
    cumulativeDist[i + 1] = cumulativeDist[i] + segmentLength[i];
  }
  
  return function drive(state) {
    // Defensive checks
    if (!state || typeof state.at === 'undefined') {
      return { steer: 0, throttle: 1 };
    }
    
    const at = state.at;
    const offset = state.offset;
    const speed = state.speed;
    const heading = state.heading;
    
    // Find current segment
    let seg = Math.floor(at);
    seg = ((seg % n) + n) % n;
    const nextSeg = (seg + 1) % n;
    
    if (seg < 0 || seg >= n || nextSeg < 0 || nextSeg >= n) {
      return { steer: 0, throttle: 0 };
    }
    
    // Look-ahead distance
    const lookAheadDist = Math.max(15, Math.min(80, speed * 0.6));
    
    // Find target point
    let targetDist = cumulativeDist[seg] + lookAheadDist;
    if (targetDist > cumulativeDist[n]) {
      targetDist -= cumulativeDist[n];
    }
    
    let targetIndex = seg;
    while (targetIndex < n && cumulativeDist[targetIndex + 1] < targetDist) {
      targetIndex++;
    }
    targetIndex = targetIndex % n;
    
    // Get target point (stay close to center line)
    const targetPoint = points[targetIndex];
    const targetOffset = offset * 0.3; // Gently correct towards center
    
    // Calculate track direction
    const trackDir = Math.atan2(
      points[nextSeg][1] - points[seg][1],
      points[nextSeg][0] - points[seg][0]
    );
    
    // Perpendicular direction
    const perpX = -Math.sin(trackDir);
    const perpY = Math.cos(trackDir);
    
    const targetX = targetPoint[0] + perpX * targetOffset;
    const targetY = targetPoint[1] + perpY * targetOffset;
    
    // Vector to target
    const dx = targetX - state.x;
    const dy = targetY - state.y;
    
    // Local coordinates
    const localX = dx * Math.cos(heading) + dy * Math.sin(heading);
    const localY = -dx * Math.sin(heading) + dy * Math.cos(heading);
    
    // Simple steering: proportional to error
    const angleError = Math.atan2(localY, localX);
    let steer = clamp(angleError / 0.5, -1, 1);
    
    // Add feedforward for curvature
    steer = clamp(steer + curvature[targetIndex] * 10, -1, 1);
    
    // Target speed for this segment
    const targetV = targetSpeed[targetIndex];
    const speedError = speed - targetV;
    
    // Look ahead for braking
    const lookAheadSteps = Math.min(15, Math.floor(5 + speed * 0.2));
    let maxFutureCurvature = 0;
    for (let i = 0; i < lookAheadSteps; i++) {
      const checkIndex = (targetIndex + i) % n;
      maxFutureCurvature = Math.max(maxFutureCurvature, curvature[checkIndex]);
    }
    
    const brakeTargetV = Math.sqrt(20 / Math.max(0.01, maxFutureCurvature)) * 0.85;
    const brakeSpeedError = speed - brakeTargetV;
    
    // Throttle control
    let throttle = 1.0;
    
    if (speed > targetV * 1.05 || brakeSpeedError > 3) {
      // Brake
      throttle = -clamp(0.2 + Math.min(0.6, brakeSpeedError / 10), 0.1, 0.8);
    } else if (speed > targetV * 0.98) {
      // Coast
      throttle = 0;
    } else {
      // Accelerate
      throttle = 1.0;
    }
    
    // Adjust for steering (shared grip)
    if (Math.abs(steer) > 0.2) {
      throttle = throttle * (1 - Math.abs(steer) * 0.4);
    }
    
    // Grass recovery
    if (state.grass) {
      steer = clamp(steer * 0.8, -1, 1);
      throttle = Math.min(throttle, 0.3);
    }
    
    // Opponent avoidance
    if (state.others && state.others.length > 0) {
      for (const other of state.others) {
        const otherDx = other.x - state.x;
        const otherDy = other.y - state.y;
        const otherDist = Math.sqrt(otherDx * otherDx + otherDy * otherDy);
        
        if (otherDist < 12) {
          const otherLocalX = otherDx * Math.cos(heading) + otherDy * Math.sin(heading);
          const otherLocalY = -otherDx * Math.sin(heading) + otherDy * Math.cos(heading);
          
          if (otherLocalX > -3 && otherLocalX < 15 && Math.abs(otherLocalY) < 8) {
            const avoid = otherLocalY > 0 ? -0.4 : 0.4;
            steer = clamp(steer + avoid, -1, 1);
            
            if (Math.abs(otherLocalY) < 5 && otherLocalX > 0) {
              throttle = Math.min(throttle, 0.4);
            }
          }
        }
      }
    }
    
    return { steer, throttle };
  };
  
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
}
