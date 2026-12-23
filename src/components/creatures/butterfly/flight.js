const gravity = 9;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const between = (low, high) => low + Math.random() * (high - low);
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function follow(spring, target, frequency, damping, dt) {
  spring.velocity += ((target - spring.value) * frequency ** 2 - 2 * damping * frequency * spring.velocity) * dt;
  spring.value += spring.velocity * dt;
}
const spring = (value = 0) => ({ value, velocity: 0 });

// The second harmonic lingers with the wings raised, then drops them quickly.
function strokeAngle(phase, amplitude) {
  const skewed = phase - 0.38 * Math.sin(phase);
  return 0.34 + amplitude * (0.9 * Math.cos(skewed) - 0.07 * Math.cos(2 * skewed));
}

export function createFlight(range) {
  const position = [0, 0, 0];
  const calm = { root: spring(0.2), tip: spring(0.2), twist: spring() };
  const goal = [0, 0, 0];
  const home = [0, 0, 0], place = [0, 0, 0], travel = [0, 0, 0];
  const wings = [-1, 1].flatMap((side) => [0, 1].map((lobe) => ({
    side, lobe, root: spring(0.24), tip: spring(0.24), twist: spring(),
  })));
  const bank = spring();
  const pitch = spring(0.12);
  const abdomen = spring();
  const drift = [0, 0, 0];
  let course = 1.9, heading = 1.9, turnRate = 0, wander = 0, wanderGoal = 0;
  let speed = 1, climb = 0, driftX = 0, driftZ = 0;
  let amplitude = 1, amplitudeGoal = 1, tempo = 1, tempoGoal = 1, glideAngle = 0.24;
  let phase = 0, effort = 1, flapping = true, beatsLeft = 5, glideLeft = 0;
  let goalAge = Infinity, age = 0;

  const offset = (axis) => position[axis] - place[axis];

  // Glides the whole flight towards its home, so the wake stretches behind it.
  function migrate(dt) {
    const ease = 1 - Math.exp(-dt * 2.4);
    for (let axis = 0; axis < 3; axis++) {
      const move = (home[axis] - place[axis]) * ease;
      place[axis] += move;
      position[axis] += move;
      drift[axis] += move;
      travel[axis] = move / dt;
    }
  }

  function chooseGoal() {
    let best = -Infinity;
    for (let attempt = 0; attempt < 7; attempt++) {
      const x = between(-range[0], range[0]), z = between(-range[2], range[2]);
      const dx = x - offset(0), dz = z - offset(2);
      const turn = Math.abs(wrapAngle(Math.atan2(-dz, dx) - heading));
      const score = Math.min(1.6, Math.hypot(dx, dz)) - 0.55 * turn;
      if (score > best) {
        best = score;
        goal[0] = x;
        goal[2] = z;
      }
    }
    goal[1] = between(-range[1], range[1]);
    goalAge = 0;
  }

  function finishBeat() {
    wanderGoal = between(-0.5, 0.5);
    amplitudeGoal = between(0.74, 1.08);
    tempoGoal = between(0.86, 1.14);
    beatsLeft--;
    if (beatsLeft <= 0 && climb > -0.6 && offset(1) > goal[1] - 0.12) {
      flapping = false;
      glideLeft = between(0.4, 1.3);
      glideAngle = between(0.1, 0.36);
    }
  }

  function step(dt) {
    age += dt;
    goalAge += dt;
    migrate(dt);
    const dx = goal[0] - offset(0), dz = goal[2] - offset(2);
    const outside = Math.abs(offset(0)) > range[0] * 0.9 || Math.abs(offset(2)) > range[2] * 0.9;
    if (goalAge > 4.5 || Math.hypot(dx, dz) < 0.45) chooseGoal();

    if (!flapping) {
      glideLeft -= dt;
      if (glideLeft <= 0 || offset(1) < goal[1] - 0.3) {
        flapping = true;
        beatsLeft = Math.round(between(2, 8));
        phase = 0;
      }
    }
    effort += ((flapping ? 1 : 0) - effort) * (1 - Math.exp(-dt * 4.5));
    amplitude += (amplitudeGoal - amplitude) * (1 - Math.exp(-dt * 4));
    tempo += (tempoGoal - tempo) * (1 - Math.exp(-dt * 3));
    wander += (wanderGoal - wander) * (1 - Math.exp(-dt * 1.7));

    const previousPhase = phase;
    if (flapping) phase += dt * 2 * Math.PI * tempo * clamp(2 + 0.9 * (goal[1] - offset(1)) - 0.25 * climb, 1.6, 2.6);
    if (Math.floor(phase / (2 * Math.PI)) > Math.floor(previousPhase / (2 * Math.PI))) finishBeat();

    const strength = amplitude * clamp(1 + 0.35 * (goal[1] - offset(1)), 0.85, 1.15);
    const balance = 0.03 * Math.sin(5.1 * age) + 0.02 * Math.sin(8.3 * age + 1);
    wings.forEach((wing) => {
      // The outer wing beats harder through a turn.
      const reach = strength * (1 + clamp(0.09 * wing.side * turnRate, -0.16, 0.16));
      const stroke = strokeAngle(phase - 0.16 * wing.lobe, reach) * (1 - 0.05 * wing.lobe);
      const rest = glideAngle - 0.05 * wing.lobe + wing.side * balance;
      follow(wing.root, effort * stroke + (1 - effort) * rest, 32, 0.95, dt);
      follow(wing.tip, wing.root.value, 17, 0.7, dt);
      follow(wing.twist, clamp(-0.045 * wing.root.velocity, -0.5, 0.5), 18, 0.8, dt);
    });

    const rootSpeed = (wings[0].root.velocity + wings[2].root.velocity) / 2;
    const downstroke = Math.max(0, -rootSpeed);
    const heightError = goal[1] - offset(1);
    const lift = 2.3 * downstroke * clamp(1 + 1.1 * heightError - 0.45 * climb, 0.35, 1.7);
    const glideLift = (1 - effort) * gravity * 0.93;
    climb += (lift + glideLift - gravity - 2.4 * climb + 2.4 * heightError) * dt;
    const upstroke = Math.max(0, rootSpeed);
    speed += ((flapping ? 0.82 : 0.95) + 0.045 * upstroke - speed) * (1 - Math.exp(-dt * 3.5));

    const bearing = Math.atan2(-dz - travel[2], dx + travel[0]) + wander;
    const agility = outside ? 2.7 : 1.35;
    const desiredTurn = clamp(agility * wrapAngle(bearing - heading), -agility, agility);
    turnRate += (desiredTurn - turnRate) * (1 - Math.exp(-dt * 2.6));
    heading += turnRate * dt;
    const grip = 1 - Math.exp(-dt * 3.2);
    driftX += (Math.cos(heading) * speed - driftX) * grip;
    driftZ += (-Math.sin(heading) * speed - driftZ) * grip;
    position[0] += driftX * dt;
    position[1] += climb * dt;
    position[2] += driftZ * dt;

    const settle = 1 - Math.exp(-dt * 6);
    course += (heading - course) * settle;
    for (let axis = 0; axis < 3; axis++) drift[axis] += (position[axis] - drift[axis]) * settle;

    const swing = (wings[0].root.value + wings[2].root.value) / 2 - 0.34;
    follow(bank, clamp(-0.3 * turnRate, -0.46, 0.46), 7, 0.85, dt);
    follow(pitch, 0.14 + 0.12 * climb - 0.1 * swing * effort, 9, 0.85, dt);
    follow(abdomen, 0.1 - 0.24 * swing * effort, 11, 0.7, dt);
  }

  return {
    position,
    wings,
    calm,
    drift,
    abdomen,
    step,
    steer(x, y, z) {
      home[0] = x;
      home[1] = y;
      home[2] = z;
    },
    settled: () => Math.hypot(home[0] - place[0], home[1] - place[1], home[2] - place[2]) < 0.05,
    frame(level = false) {
      const direction = level ? course : heading;
      const tilt = level ? 0.12 : pitch.value;
      const roll = level ? 0.4 * bank.value : bank.value;
      const cp = Math.cos(tilt), sp = Math.sin(tilt);
      const cb = Math.cos(roll), sb = Math.sin(roll);
      const ahead = [Math.cos(direction), 0, -Math.sin(direction)];
      const across = [Math.sin(direction), 0, Math.cos(direction)];
      const forward = [ahead[0] * cp, sp, ahead[2] * cp];
      const above = [-ahead[0] * sp, cp, -ahead[2] * sp];
      return {
        forward,
        right: across.map((value, i) => value * cb - above[i] * sb),
        up: above.map((value, i) => value * cb + across[i] * sb),
      };
    },
  };
}
