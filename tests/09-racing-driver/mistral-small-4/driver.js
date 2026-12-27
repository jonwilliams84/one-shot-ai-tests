// A self-driving racing car driver for the Grand Prix simulator
// Team: "Rush Order"
// Colour: "#FF4500" (OrangeRed - racing at the speed of light!)

const team = {
  name: "Rush Order",
  colour: "#FF4500"
};

// Adaptive racing driver that follows track center line
export default function createDriver(track) {
  const n = track.points.length;
  const segmentLength = track.length / n;
  
  let lastThrottle = 1.0;
  
  return function drive(state) {
    const { x, y, heading, speed, at, offset, lap, grass, time, others = [] } = state;
    
    // Current position along track
    const flooredAt = Math.floor(at);
    let segmentIndex = ((flooredAt % n) + n) % n;
    const segmentFrac = at - flooredAt;
    
    // Look ahead for upcoming changes in track direction
    let directionChange = 0;
    for (let lookahead = 1; lookahead <= 20 && lookahead < n; lookahead++) {
      const idx = (segmentIndex + lookahead) % n;
      const prevIdx = (segmentIndex + lookahead - 1) % n;
      
      const curr = track.points[idx];
      const prev = track.points[prevIdx];
      const nextIdx = (idx + 1) % n;
      const next = track.points[nextIdx];
      
      const v1 = [curr[0] - prev[0], curr[1] - prev[1]];
      const v2 = [next[0] - curr[0], next[1] - curr[1]];
      
      const angle1 = Math.atan2(v1[1], v1[0]);
      const angle2 = Math.atan2(v2[1], v2[0]);
      let change = angle2 - angle1;
      
      while (change > Math.PI) change -= 2 * Math.PI;
      while (change < -Math.PI) change += 2 * Math.PI;
      
      directionChange += Math.abs(change);
    }
    
    // Normalized direction change (0 to ~PI)
    const curveIntensity = Math.min(directionChange / 3, 1);
    
    // Target speed based on track curvature
    // Maximum speed through curved sections
    const maxSpeed = 35 + (1 - curveIntensity) * 25;
    
    // Throttle control
    let throttle = lastThrottle;
    
    if (curveIntensity > 0.3) {
      if (speed > maxSpeed * 1.2) {
        // Braking in curves
        throttle = -0.8;
      } else if (speed < maxSpeed * 0.9) {
        // Accelerate out of curves
        throttle = 1.0;
      }
    } else {
      // Full throttle on straights
      throttle = 1.0;
    }
    
    // Steering: follow center line with smooth corrections
    let steer = 0;
    
    // Get target point on center line
    const p0 = track.points[segmentIndex];
    const p1 = track.points[(segmentIndex + 1) % n];
    const centerX = p0[0] + (p1[0] - p0[0]) * segmentFrac;
    const centerY = p0[1] + (p1[1] - p0[1]) * segmentFrac;
    
    // Vector to center line
    const dx = centerX - x;
    const dy = centerY - y;
    const desiredHeading = Math.atan2(dy, dx);
    
    // Heading error
    let headingError = desiredHeading - heading;
    while (headingError > Math.PI) headingError -= 2 * Math.PI;
    while (headingError < -Math.PI) headingError += 2 * Math.PI;
    
    steer = headingError / Math.PI;
    
    // Speed-proportional steering reduction
    steer *= Math.min(1, 12 / (speed + 1));
    
    // Collision avoidance
    for (const other of others) {
      const dx = other.x - x;
      const dy = other.y - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist < 20 && other.speed < speed * 0.9) {
        throttle = Math.max(throttle - 0.6, -0.4);
      }
    }
    
    // Stay on track
    if (Math.abs(offset) > 4.5) {
      steer += -Math.sign(offset) * 0.25;
    }
    
    // Clamp values
    throttle = Math.max(-1, Math.min(1, throttle));
    steer = Math.max(-1, Math.min(1, steer));
    
    lastThrottle = throttle;
    
    return { steer, throttle };
  };
}

export { team };
