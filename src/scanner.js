const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'itf'];
const ZXING = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/+esm';
const CAMERA = { video: { facingMode: { ideal: 'environment' } }, audio: false };

export async function iniciarScanner(video, aoLer) {
  if ('BarcodeDetector' in window) return iniciarNativo(video, aoLer);
  return iniciarZxing(video, aoLer);
}

async function iniciarNativo(video, aoLer) {
  const detector = new BarcodeDetector({ formats: FORMATOS });
  const stream = await navigator.mediaDevices.getUserMedia(CAMERA);
  video.srcObject = stream;
  await video.play();
  let ativo = true;
  const ciclo = async () => {
    if (!ativo) return;
    const [achado] = await detector.detect(video).catch(() => []);
    if (achado) aoLer(achado.rawValue);
    else setTimeout(ciclo, 150);
  };
  ciclo();
  return () => {
    ativo = false;
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
}

async function iniciarZxing(video, aoLer) {
  const { BrowserMultiFormatReader } = await import(ZXING);
  const leitor = new BrowserMultiFormatReader();
  await leitor.decodeFromConstraints(CAMERA, video, (resultado) => {
    if (resultado) aoLer(resultado.getText());
  });
  return () => leitor.reset();
}
