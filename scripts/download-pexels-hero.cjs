/**
 * Pexels'ten hero videolarını indirir (ücretsiz API anahtarı gerekir).
 * Kullanım: .env içine PEXELS_API_KEY=... ekleyin, sonra:
 *   npm run fetch-hero-videos
 */
const fs = require('fs');
const path = require('path');

try {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
} catch (_) {}

const key = process.env.PEXELS_API_KEY;
if (!key) {
  console.error('PEXELS_API_KEY yok. https://www.pexels.com/api/ üzerinden ücretsiz anahtar oluşturun ve .env dosyasına ekleyin.');
  process.exit(1);
}

const jobs = [
  { id: 5330646, file: 'videos(1).mp4', label: 'Danışan görüşmesi' },
  { id: 10373920, file: 'videos(2).mp4', label: 'Terapi odasında destek' },
  { id: 8061093, file: 'videos(3).mp4', label: 'Terapi odasında danışmanlık' }
];

function pickFile(videoFiles) {
  if (!videoFiles || !videoFiles.length) return null;
  const hd = videoFiles.filter((f) => f.quality === 'hd');
  const prefer = hd.find((f) => f.width === 1920) || hd.find((f) => f.width === 1280) || hd[0];
  return prefer || videoFiles[0];
}

async function main() {
  const outDir = path.join(__dirname, '..', 'videos');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  for (const job of jobs) {
    const metaUrl = `https://api.pexels.com/v1/videos/videos/${job.id}`;
    const res = await fetch(metaUrl, { headers: { Authorization: key } });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`${job.label} (${job.id}): HTTP ${res.status} ${t}`);
    }
    const data = await res.json();
    const file = pickFile(data.video_files);
    if (!file || !file.link) {
      throw new Error(`${job.label}: video_files içinde uygun link yok`);
    }
    process.stdout.write(`${job.file} ← ${file.width}x${file.height} ... `);
    const vRes = await fetch(file.link);
    if (!vRes.ok) throw new Error(`indirme hatası ${vRes.status}`);
    const buf = Buffer.from(await vRes.arrayBuffer());
    fs.writeFileSync(path.join(outDir, job.file), buf);
    console.log((buf.length / 1e6).toFixed(2) + ' MB');
  }
  console.log('Tamam: videos/videos(1).mp4, videos(2).mp4, videos(3).mp4');
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
