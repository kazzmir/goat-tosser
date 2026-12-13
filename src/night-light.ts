import { type PerspectiveCamera, Raycaster, type Scene, SpotLight, Vector2, type Vector3 } from 'three';

export function createAimSpotlight(scene: Scene) {
  const light = new SpotLight('#fff0cb', 8.5, 410, .087, .66, 0);
  light.name = 'reticle-spotlight';
  light.visible = false;
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.near = 5;
  light.shadow.bias = -.00015;
  light.shadow.normalBias = .055;
  scene.add(light, light.target);
  const ray = new Raycaster(), cursor = new Vector2();

  function point(view: PerspectiveCamera, x: number, y: number) {
    if (!light.visible) return;
    ray.setFromCamera(cursor.set(x, y), view);
    light.position.copy(ray.ray.origin);
    light.target.position.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 100);
  }

  function aimAt(origin: Vector3, target: Vector3) {
    if (!light.visible) return;
    light.position.copy(origin);
    light.target.position.copy(target);
  }

  return { light, point, aimAt };
}
