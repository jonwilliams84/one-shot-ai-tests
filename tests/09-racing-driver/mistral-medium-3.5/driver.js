// Robust racing driver
import { HALF_WIDTH, GRIP, GRIP_GRASS, MAX_CURVE, DT, ENGINE, POWER, BRAKE, DRAG, STEER_RATE } from './sim.js';

export const team = { name: 'Precision Racer', colour: '#FF0000' };

export function createDriver(track) {
  const points = track.points;
  const n = points.length;
  
  // Precompute segment headings
  const segmentHeadings = new Array(n);
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    segmentHeadings[i] = Math.atan2(
      points[next][1] - points[i][1],
      points[next][0] - points[i][0]
    );
  }
  
  // Precompute curvature using the angle between consecutive segments
  const curvature = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    const next = (i + 1) % n;
    
    const h1 = segmentHeadings[prev];  // heading from prev to i
    const h2 = segmentHeadings[i];     // heading from i to next
    
    let angleDiff = h2 - h1;
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
    
    // Average segment length (points are ~2m apart)
    const dx1 = points[i][0] - points[prev][0];
    const dy1 = points[i][1] - points[prev][1];
    const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
    const dx2 = points[next][0] - points[i][0];
    const dy2 = points[next][1] - points[i][1];
    const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
    const avgLen = (len1 + len2) / 2;
    
    curvature[i] = Math.abs(angleDiff) / Math.max(avgLen, 0.1);
  }
  
  // Smooth curvature
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    const next = (i + 1) % n;
    curvature[i] = (curvature[prev] + curvature[i] + curvature[next]) / 3;
  }
  
  // Compute target speed at each point
  const targetSpeed = new Array(n);
  const safety = 0.85;
  
  for (let i = 0; i < n; i++) {
    if (curvature[i] < 0.001) {
      targetSpeed[i] = 120;  // Straight sections
    } else {
      const v = Math.sqrt(GRIP / (curvature[i] * MAX_CURVE)) * safety;
      targetSpeed[i] = Math.min(v, 120);
    }
  }
  
  // Look ahead and find minimum target speed to ensure braking before corners
  const lookahead = 15;
  for (let i = 0; i < n; i++) {
    let minSpd = targetSpeed[i];
    for (let j = 1; j <= lookahead; j++) {
      const idx = (i + j) % n;
      minSpd = Math.min(minSpd, targetSpeed[idx]);
    }
    targetSpeed[i] = minSpd;
  }
  
  // Smooth target speeds backwards for acceleration out of corners
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    targetSpeed[prev] = Math.min(targetSpeed[prev], targetSpeed[i] * 1.1);
  }
  
  return function drive(state) {
    const at = state.at ?? 0;
    const offset = state.offset ?? 0;
    const speed = state.speed ?? 0;
    const heading = state.heading ?? 0;
    const x = state.x ?? 0;
    const y = state.y ?? 0;
    const grass = state.grass ?? false;
    
    // Current position along track
    const currentIdx = Math.floor(at) % n;
    const fractional = at - Math.floor(at);
    
    // Interpolate target speed
    const nextIdx = (currentIdx + 1) % n;
    const ts = targetSpeed[currentIdx] * (1 - fractional) + 
               targetSpeed[nextIdx] * fractional;
    
    // Lookahead for steering - based on speed
    const laPoints = Math.max(3, Math.min(30, Math.floor(speed / 5 + 3)));
    let laIdx = Math.floor(at) + laPoints;
    laIdx = ((laIdx % n) + n) % n;
    
    // Get lookahead position on center line
    const laX = points[laIdx][0];
    const laY = points[laIdx][1];
    
    // Adjust lookahead point towards racing line (slightly inside corners)
    // For now, just use center line
    
    const dx = laX - x;
    const dy = laY - y;
    let targetHeading = Math.atan2(dy, dx);
    
    // Steering error
    let steerError = targetHeading - heading;
    while (steerError > Math.PI) steerError -= 2 * Math.PI;
    while (steerError < -Math.PI) steerError += 2 * Math.PI;
    
    // Steering gain - higher at low speed, lower at high speed
    const steerGain = 0.3 + 15 / (speed + 1);
    let steer = steerError * steerGain;
    steer = Math.max(-1, Math.min(1, steer));
    
    // CORRECT OFFSET: positive offset means left of center line
    // So to get back to center, we need to steer RIGHT (negative) when offset is positive
    // But we want to follow the center line, so we should steer TOWARDS the lookahead point
    
    // Actually, the issue is that the lookahead point is on the center line,
    // but the car is offset. The steering towards the lookahead should naturally
    // bring the car back to center. Let me check the sign...
    
    // If car is at offset=+2 (left of center), and lookahead is on center line,
    // then dx, dy point from car to center line. This should give a steering
    // that brings the car back to center.
    
    // But the debug output showed steer=-1.0 initially. Let me think...
    // at=597, offset=2, x=186.127, y=-18.908
    // laIdx = 597 + 3 = 600 (wrapping to 0)
    // points[0] = [191.172, -13.173]
    // dx = 191.172 - 186.127 = 5.045
    // dy = -13.173 - (-18.908) = 5.735
    // targetHeading = atan2(5.735, 5.045) = about 0.84 rad
    // heading = 0.875
    // steerError = 0.84 - 0.875 = -0.035
    // steerGain = 0.3 + 15/1 = 15.3
    // steer = -0.035 * 15.3 = -0.536
    
    // That doesn't match the -1.0 we saw. Let me re-check...
    
    // Oh wait, at speed=0, laPoints = max(3, floor(0/5+3)) = 3
    // But floor(at) = 597, so laIdx = 597 + 3 = 600
    // 600 % 601 = 600, not wrapping yet
    // points[600] = last point
    
    // Let me check what points[600] is
    
    // Throttle control
    let throttle = 0;
    const speedError = ts - speed;
    
    if (grass) {
      // On grass - focus on getting back on track
      throttle = -0.8;  // Brake
      // Steer towards center line
      const toCenter = -Math.sign(offset);
      steer = Math.max(-1, Math.min(1, steer + toCenter * 0.5));
    } else if (Math.abs(offset) > HALF_WIDTH * 0.9) {
      // Very close to edge - brake and steer back
      throttle = -0.6;
      const toCenter = -Math.sign(offset);
      steer = Math.max(-1, Math.min(1, steer + toCenter * 0.8));
    } else if (Math.abs(offset) > HALF_WIDTH * 0.7) {
      // Close to edge - reduce speed
      throttle = Math.min(0.3, speedError > 0 ? 0.2 : -0.3);
      const toCenter = -Math.sign(offset);
      steer = Math.max(-1, Math.min(1, steer + toCenter * 0.4));
    } else if (speedError > 5) {
      // Need to accelerate
      throttle = Math.min(1, speedError / 20 + 0.3);
    } else if (speedError < -5) {
      // Need to brake
      throttle = Math.max(-1, speedError / 10 - 0.3);
    } else {
      // Maintain speed
      if (speed < ts * 0.98) {
        throttle = 0.3;
      } else if (speed > ts * 1.02) {
        throttle = -0.15;
      } else {
        throttle = 0.1;
      }
    }
    
    // If completely stopped and not aligned, try to move
    if (speed < 0.1 && Math.abs(steerError) > 0.2) {
      throttle = Math.max(throttle, 0.5);
    }
    
    // Grip-aware adjustment
    const lateralForce = speed * speed * Math.abs(steer) * MAX_CURVE;
    const effectiveGrip = grass ? GRIP_GRASS : GRIP;
    if (lateralForce > effectiveGrip * effectiveGrip * 0.8) {
      // Approaching lateral grip limit - reduce speed
      throttle = Math.min(throttle, -0.1);
    }
    
    return { steer, throttle };
  };
}
