// read the active exercise at click time, including the frame paused in the player.
function bindDownloads(player, selection) {
  const toast = document.getElementById('export-status');
  const code = document.getElementById('snippet');
  let dismiss;
  function report(text) {
    toast.textContent = text;
    toast.classList.add('visible');
    clearTimeout(dismiss);
    dismiss = setTimeout(() => toast.classList.remove('visible'), 2600);
  }
  document.getElementById('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.value ?? code.textContent);
      report('HTML copied');
    } catch {
      if (code instanceof HTMLTextAreaElement) {
        code.focus();
        code.select();
      } else {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
      report('HTML selected. Use Copy to finish.');
    }
  };

  const source = document.querySelector('[data-posable-source]').posableSource;
  function save(blob, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  const script = document.getElementById('save-script');
  if (script) script.onclick = () => {
    if (!source) return report('Copy dist/posable.js from the library folder.');
    save(new Blob([source], { type: 'text/javascript' }), 'posable.js');
  };
  document.getElementById('save-page').onclick = () => {
    if (!source) return report('This browser cannot copy the script. Use the HTML snippet instead.');
    const { raw, filename, settings } = selection();
    const { name, steps } = player.getSolved().move;
    const html = PosableRoutine.routinePage(source, [{ ...raw, name, steps }], { ...settings, inline: true });
    save(new Blob([html], { type: 'text/html' }), filename + '.html');
  };
  document.getElementById('save-pose').onclick = () => {
    const { filename, settings } = selection();
    const image = document.createElement('canvas');
    Posable.renderFrameToCanvas(image, player.getSolved(), {
      width: 1600, height: 1200, dpr: 1, time: player.getTime(), look: settings.look,
      palette: settings.palette || null, view: settings.view, azimuthOffsetDeg: Number(settings.turn),
    });
    image.toBlob(blob => {
      if (blob) save(blob, filename + '.png');
      else report('This browser could not save the image.');
    });
  };
}
