import { MathUtils, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from 'three';

const headOffset = new Vector3(0, .14, .73);
// Hawk models face +Z; Three.js cameras see down their local -Z axis.
const faceForward = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);

export function placeHawkCamera(camera: PerspectiveCamera, hawk: Object3D) {
  hawk.updateWorldMatrix(true, false);
  camera.position.copy(headOffset).applyMatrix4(hawk.matrixWorld);
  hawk.getWorldQuaternion(camera.quaternion).multiply(faceForward);
  camera.updateMatrixWorld();
}

export function aimHawkCamera(camera: PerspectiveCamera, flightFov: number, subject?: Vector3, subjectHeight = 3) {
  let fov = flightFov;
  if (subject) {
    camera.lookAt(subject);
    const distance = Math.max(1, camera.position.distanceTo(subject));
    const fit = MathUtils.radToDeg(2 * Math.atan(subjectHeight / (.30 * distance)));
    fov = MathUtils.clamp(fit, 15, flightFov);
  }
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
}
