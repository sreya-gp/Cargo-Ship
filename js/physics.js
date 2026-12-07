/**
 * 2D Vector utility for physics, steering, and collision math.
 */
export class Vector2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  clone() {
    return new Vector2(this.x, this.y);
  }

  set(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }

  add(v) {
    return new Vector2(this.x + v.x, this.y + v.y);
  }

  addScaled(v, scale) {
    this.x += v.x * scale;
    this.y += v.y * scale;
    return this;
  }

  sub(v) {
    return new Vector2(this.x - v.x, this.y - v.y);
  }

  scale(s) {
    return new Vector2(this.x * s, this.y * s);
  }

  dot(v) {
    return this.x * v.x + this.y * v.y;
  }

  lengthSq() {
    return this.x * this.x + this.y * this.y;
  }

  length() {
    return Math.hypot(this.x, this.y);
  }

  normalize() {
    const len = this.length();
    if (len < 1e-6) return new Vector2(0, 0);
    return new Vector2(this.x / len, this.y / len);
  }

  static fromAngle(radians, magnitude = 1) {
    return new Vector2(Math.cos(radians) * magnitude, Math.sin(radians) * magnitude);
  }

  static distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  static clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
}

/**
 * Maritime rigid body with anisotropic keel drag, throttle lag, and rudder steering.
 */
export class ShipPhysicsBody {
  constructor(options = {}) {
    this.position = new Vector2(options.x ?? 0, options.y ?? 0);
    this.velocity = new Vector2(0, 0);
    this.angle = options.angle ?? 0;
    this.angularVelocity = 0;

    this.width = options.width ?? 112;
    this.height = options.height ?? 44;
    this.radius = options.radius ?? 34;

    this.mass = options.mass ?? 4.5;
    this.maxThrust = options.maxThrust ?? 1120;
    this.reverseRatio = options.reverseRatio ?? 0.58;
    this.turnTorque = options.turnTorque ?? 3.6;
    this.bowThruster = options.bowThruster ?? 1.45;
    this.forwardDrag = options.forwardDrag ?? 1.35;
    this.lateralDrag = options.lateralDrag ?? 4.8;
    this.angularDrag = options.angularDrag ?? 4.5;

    this.throttle = 0; // -1..1
    this.rudder = 0; // -1..1
    this.braking = false;
    this.currentForce = new Vector2(0, 0);
  }

  getForwardVector() {
    return Vector2.fromAngle(this.angle, 1);
  }

  getRightVector() {
    return Vector2.fromAngle(this.angle + Math.PI * 0.5, 1);
  }

  getSpeed() {
    return this.velocity.length();
  }
}

/**
 * Integrates ship propulsion, hydrodynamic keel drag, ocean currents, and bounds.
 */
export class PhysicsSystem {
  /**
   * @param {ShipPhysicsBody} ship
   * @param {object} inputState - { throttleInput, steerInput, brake }
   * @param {Array} currentZones
   * @param {{ width: number, height: number }} worldBounds
   * @param {number} dt
   */
  updateShip(ship, inputState, currentZones, worldBounds, dt) {
    // Smooth engine telegraph response
    const targetThrottle = Vector2.clamp(inputState.throttleInput, -1, 1);
    const throttleRate = targetThrottle === 0 ? 2.4 : 3.2;
    ship.throttle += (targetThrottle - ship.throttle) * Math.min(1, throttleRate * dt);
    if (Math.abs(ship.throttle) < 0.01 && targetThrottle === 0) {
      ship.throttle = 0;
    }

    ship.rudder += (inputState.steerInput - ship.rudder) * Math.min(1, 9.0 * dt);
    ship.braking = Boolean(inputState.brake);

    const forward = ship.getForwardVector();
    const right = ship.getRightVector();

    // Forward / reverse propeller thrust
    const thrustScale = ship.throttle >= 0 ? ship.maxThrust : ship.maxThrust * ship.reverseRatio;
    const thrustForce = forward.scale(ship.throttle * thrustScale);

    // Ocean current drift
    ship.currentForce.set(0, 0);
    for (const zone of currentZones) {
      if (this._pointInRect(ship.position, zone)) {
        ship.currentForce.x += zone.forceX;
        ship.currentForce.y += zone.forceY;
      }
    }

    // Decompose velocity into longitudinal and lateral components for realistic ship keel drag
    const forwardSpeed = ship.velocity.dot(forward);
    const lateralSpeed = ship.velocity.dot(right);

    const brakeMultiplier = ship.braking ? 3.2 : 1.0;
    const dragForward = forward.scale(-forwardSpeed * ship.forwardDrag * brakeMultiplier * ship.mass);
    const dragLateral = right.scale(-lateralSpeed * ship.lateralDrag * ship.mass);

    const netForce = thrustForce
      .add(dragForward)
      .add(dragLateral)
      .add(ship.currentForce.scale(ship.mass));

    const accel = netForce.scale(1 / ship.mass);
    ship.velocity.addScaled(accel, dt);

    // Rudder authority scales with forward speed, supplemented by bow thrusters at low speed
    const speedFactor = Vector2.clamp(Math.abs(forwardSpeed) / 145, 0, 1);
    const steerSign = forwardSpeed < -18 ? -1 : 1;
    const angularAuthority = ship.bowThruster + (ship.turnTorque - ship.bowThruster) * speedFactor;
    const targetAngularAccel = ship.rudder * angularAuthority * steerSign;

    ship.angularVelocity += (targetAngularAccel - ship.angularVelocity * ship.angularDrag) * dt;
    ship.angle += ship.angularVelocity * dt;

    // Integrate position
    ship.position.addScaled(ship.velocity, dt);

    // Keep ship inside navigable ocean perimeter with soft bounce
    const margin = ship.radius + 14;
    if (ship.position.x < margin) {
      ship.position.x = margin;
      ship.velocity.x = Math.abs(ship.velocity.x) * 0.4;
    } else if (ship.position.x > worldBounds.width - margin) {
      ship.position.x = worldBounds.width - margin;
      ship.velocity.x = -Math.abs(ship.velocity.x) * 0.4;
    }

    if (ship.position.y < margin) {
      ship.position.y = margin;
      ship.velocity.y = Math.abs(ship.velocity.y) * 0.4;
    } else if (ship.position.y > worldBounds.height - margin) {
      ship.position.y = worldBounds.height - margin;
      ship.velocity.y = -Math.abs(ship.velocity.y) * 0.4;
    }
  }

  _pointInRect(point, rect) {
    return (
      point.x >= rect.x &&
      point.x <= rect.x + rect.width &&
      point.y >= rect.y &&
      point.y <= rect.y + rect.height
    );
  }
}

/**
 * Handles circle-circle, circle-OBB/ship-hull, and sensor zone collisions.
 */
export class CollisionSystem {
  /**
   * Returns collision capsules along the elongated cargo ship hull (stern, mid, bow)
   * so hull geometry matches the vessel length without heavy SAT overhead.
   */
  getShipColliders(ship) {
    const forward = ship.getForwardVector();
    const offset = ship.width * 0.27;
    const hullRadius = ship.height * 0.48;
    return [
      { x: ship.position.x - forward.x * offset, y: ship.position.y - forward.y * offset, radius: hullRadius },
      { x: ship.position.x, y: ship.position.y, radius: hullRadius + 2 },
      { x: ship.position.x + forward.x * offset, y: ship.position.y + forward.y * offset, radius: hullRadius },
    ];
  }

  /**
   * Resolves ship collisions against circular obstacles (rocks, buoys, mines).
   * @returns {Array<{ type: string, point: Vector2, impactSpeed: number, obstacle: object }>}
   */
  resolveObstacles(ship, obstacles) {
    const events = [];
    const hullCircles = this.getShipColliders(ship);

    for (const obs of obstacles) {
      let deepest = null;

      for (const hull of hullCircles) {
        const dx = hull.x - obs.x;
        const dy = hull.y - obs.y;
        const dist = Math.hypot(dx, dy);
        const minDist = hull.radius + obs.radius;

        if (dist < minDist) {
          const overlap = minDist - dist;
          if (!deepest || overlap > deepest.overlap) {
            const nx = dist > 1e-4 ? dx / dist : 1;
            const ny = dist > 1e-4 ? dy / dist : 0;
            deepest = {
              overlap,
              nx,
              ny,
              contact: new Vector2(obs.x + nx * obs.radius, obs.y + ny * obs.radius),
            };
          }
        }
      }

      if (!deepest) continue;

      // Separate ship from obstacle
      ship.position.x += deepest.nx * deepest.overlap;
      ship.position.y += deepest.ny * deepest.overlap;

      // Velocity along collision normal
      const vn = ship.velocity.x * deepest.nx + ship.velocity.y * deepest.ny;
      const impactSpeed = vn < 0 ? -vn : 0;

      if (vn < 0) {
        const restitution = obs.restitution ?? 0.42;
        const impulse = -(1 + restitution) * vn;
        ship.velocity.x += deepest.nx * impulse;
        ship.velocity.y += deepest.ny * impulse;
        ship.angularVelocity += (Math.random() - 0.5) * Math.min(2.2, impactSpeed * 0.012);
      }

      events.push({
        type: obs.kind || 'rock',
        point: deepest.contact,
        impactSpeed,
        obstacle: obs,
      });
    }

    return events;
  }

  /**
   * Checks pickup overlap between ship hull and floating cargo containers.
   */
  checkCargoPickups(ship, cargos) {
    const collected = [];
    const hullCircles = this.getShipColliders(ship);

    for (const cargo of cargos) {
      if (cargo.collected) continue;
      for (const hull of hullCircles) {
        const dist = Math.hypot(hull.x - cargo.x, hull.y - cargo.y);
        if (dist <= hull.radius + cargo.radius + 14) {
          cargo.collected = true;
          collected.push(cargo);
          break;
        }
      }
    }

    return collected;
  }

  /**
   * Evaluates whether the ship is safely aligned inside the destination dock berth.
   */
  evaluateDocking(ship, dock) {
    const dx = ship.position.x - dock.x;
    const dy = ship.position.y - dock.y;
    const cos = Math.cos(-dock.angle);
    const sin = Math.sin(-dock.angle);

    // Transform ship center into dock-local coordinates
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    const halfW = dock.width * 0.5;
    const halfH = dock.height * 0.5;
    const insideZone = Math.abs(localX) <= halfW && Math.abs(localY) <= halfH;
    const speed = ship.getSpeed();
    const safeSpeed = speed <= (dock.maxDockSpeed ?? 44);

    return {
      insideZone,
      safeSpeed,
      speed,
      distance: Math.hypot(dx, dy),
    };
  }
}
