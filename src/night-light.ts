import { type PerspectiveCamera, Raycaster, type Scene, SpotLight, Vector2 } from 'three';

export function createAimSpotlight(scene: Scene) {
  const light = new SpotLight('#fff0cb', 8.5, 410, .087, .66, 0);
  light.name = 'reticle-spotlight';
  light.visible = false;
  scene.add(light, light.target);
  const ray = new Raycaster(), cursor = new Vector2();

  function point(view: PerspectiveCamera, x: number, y: number) {
    if (!light.visible) return;
    ray.setFromCamera(cursor.set(x, y), view);
    light.position.copy(ray.ray.origin);
    light.target.position.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 100);
  }

  return { light, point };
}
