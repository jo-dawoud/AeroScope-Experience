import * as T from "three";

const up = new T.Vector3(0, 1, 0);
const stride = 2400;
const turn = 2 * Math.PI;

function continuation(origin: T.Vector3, axis: T.Vector3) {
  const right = new T.Vector3().crossVectors(axis, up).normalize();
  const wave = new (class extends T.Curve<T.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number, out = new T.Vector3()) {
      const phase = t * turn;
      return out.copy(axis).multiplyScalar(stride * t)
        .addScaledVector(right, 108 * (1 - Math.cos(phase)))
        .addScaledVector(up, 29 * (1 - Math.cos(2 * phase)));
    }
    getTangent(t: number, out = new T.Vector3()) {
      const phase = t * turn;
      return out.copy(axis).multiplyScalar(stride)
        .addScaledVector(right, 108 * turn * Math.sin(phase))
        .addScaledVector(up, 58 * turn * Math.sin(2 * phase))
        .normalize();
    }
  })();
  wave.arcLengthDivisions = 480;
  const length = wave.getLength();
  return {
    point(distance: number, out: T.Vector3) {
      const cycle = Math.floor(distance / length);
      return wave.getPointAt(distance / length - cycle, out)
        .add(origin).addScaledVector(axis, cycle * stride);
    },
    tangent(distance: number, out: T.Vector3) {
      const cycle = Math.floor(distance / length);
      return wave.getTangentAt(distance / length - cycle, out);
    },
  };
}

export function extendRoute(base: T.Curve<T.Vector3>) {
  const length = base.getLength();
  const before = continuation(base.getPointAt(0), base.getTangentAt(0));
  const after = continuation(base.getPointAt(1), base.getTangentAt(1));
  return {
    length,
    point(distance: number, out: T.Vector3) {
      if (distance < 0) return before.point(distance, out);
      if (distance > length) return after.point(distance - length, out);
      return base.getPointAt(distance / length, out);
    },
    tangent(distance: number, out: T.Vector3) {
      if (distance < 0) return before.tangent(distance, out);
      if (distance > length) return after.tangent(distance - length, out);
      return base.getTangentAt(distance / length, out);
    },
  };
}
