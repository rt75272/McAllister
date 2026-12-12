(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory;
    else root.createSpaceFlight = factory;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
    const maxSpeed = 0.6;
    const acceleration = 0.018;
    const rotationSpeed = 0.05;
    const up = new THREE.Vector3(0, 1, 0);
    const forward = new THREE.Vector3(0, 0, -1);
    const backward = new THREE.Vector3(0, 0, 1);

    function manual(velocity, yaw, controls, frameScale) {
        const rotationDelta = (Number(controls.left) - Number(controls.right)) * rotationSpeed * frameScale;
        yaw += rotationDelta;
        if (rotationDelta !== 0) velocity.applyAxisAngle(up, rotationDelta * 0.75);
        if (controls.forward) {
            velocity.addScaledVector(forward.clone().applyAxisAngle(up, yaw), acceleration * frameScale);
        } else if (controls.back) {
            velocity.addScaledVector(backward.clone().applyAxisAngle(up, yaw), acceleration * 0.5 * frameScale);
        }
        if (controls.rise) velocity.y += acceleration * frameScale;
        if (controls.descend) velocity.y -= acceleration * frameScale;
        const thrusting = controls.forward || controls.back || controls.rise || controls.descend;
        velocity.multiplyScalar(Math.pow(thrusting ? 0.98 : 0.94, frameScale));
        return yaw;
    }

    return { maxSpeed, rotationSpeed, manual };
});
