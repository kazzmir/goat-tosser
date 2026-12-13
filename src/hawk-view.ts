import { type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from 'three';

const headOffset = new Vector3(0, .14, .73);
// Hawk models face +Z; Three.js cameras see down their local -Z axis.
const faceForward = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);

export function placeHawkCamera(camera: PerspectiveCamera, hawk: Object3D) {
  hawk.updateWorldMatrix(true, false);
  camera.position.copy(headOffset).applyMatrix4(hawk.matrixWorld);
  hawk.getWorldQuaternion(camera.quaternion).multiply(faceForward);
  camera.updateMatrixWorld();
}
