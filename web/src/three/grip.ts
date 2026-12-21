import * as THREE from 'three';

// Отдельно от People, чтобы не было круга импортов: People → Carry → Basket → People.
/** Руки покупателя от первого лица: на ручке тележки и та, что берёт товар. */
export const handMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });
/** Как рукав лежит на ручке тележки; s — сторона: −1 левая рука, 1 правая. */
export const handTurn = (s: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.62, 0, -s * 0.2)).setPosition(s * 0.19, 1.02, 0.17);
/** Правая рука на ручке, в координатах тележки: центр ладони, запястье и верхний конец рукава. */
export const GRIP = { palm: new THREE.Vector3(0.19, 1.022, 0.15), wrist: new THREE.Vector3(0, 0.03, 0).applyMatrix4(handTurn(1)), top: new THREE.Vector3(0, 0.75, 0).applyMatrix4(handTurn(1)) };
