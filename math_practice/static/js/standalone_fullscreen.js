(function () {
    const control = document.querySelector('.standalone-fullscreen');
    const button = control.querySelector('.standalone-fullscreen-button');
    const status = control.querySelector('.standalone-fullscreen-status');
    button.hidden = !(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    window.setupImmersiveFullscreen(document.documentElement, button, status);
}());
