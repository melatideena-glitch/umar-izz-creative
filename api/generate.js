export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di server.' });
  }

  try {
    const {
      idea = '',
      ratio = '9:16',
      visualStyle = 'Motion Graphic Vektor Modern',
      sceneDuration = 4,
      sceneCount = 5
    } = req.body || {};

    if (!idea.trim()) {
      return res.status(400).json({ error: 'Ide cerita wajib diisi.' });
    }

    const safeDuration = Math.min(10, Math.max(2, Number(sceneDuration) || 4));
    const safeCount = Math.min(8, Math.max(3, Number(sceneCount) || 5));

    const prompt = `Kamu adalah perancang animasi motion graphic berbasis HTML5 Canvas.
Buat rencana animasi pendek yang menarik dan edukatif berdasarkan ide cerita berikut:
Ide cerita: "${idea.trim()}"
Rasio layar: ${ratio}
Gaya visual: ${visualStyle}
Jumlah adegan: ${safeCount}
Durasi tiap adegan: ${safeDuration} detik

Balas HANYA dengan JSON valid (tanpa markdown \`\`\`, tanpa teks pembuka/penutup) dengan struktur persis seperti ini:
{
  "title": "Judul Singkat Animasi",
  "scenes": [
    {
      "caption": "Kalimat narasi singkat maksimal 14 kata untuk tampil di layar",
      "durationSec": ${safeDuration},
      "bgTop": "#0f172a",
      "bgBottom": "#1e293b",
      "accent": "#38bdf8",
      "mood": "calm",
      "showMeteor": false,
      "showVolcano": false,
      "showDinosaurSilhouette": true
    }
  ]
}

Aturan:
- Buat tepat ${safeCount} adegan (scenes) berurutan yang membentuk alur awal, konflik/klimaks, dan akhir.
- Set "durationSec" ke ${safeDuration} untuk setiap adegan.
- "mood" pilih salah satu dari: "calm", "tense", "dramatic", "aftermath".
- Gunakan bahasa Indonesia yang jelas dan mudah dibaca di layar.`;

    const modelName = 'gemini-3.5-flash-lite';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json'
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gagal memanggil Gemini API'
      });
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
      return res.status(500).json({ error: 'Struktur adegan tidak valid.' });
    }

    parsed.scenes = parsed.scenes.map(s => ({
      ...s,
      durationSec: safeDuration
    }));

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan server.' });
  }
}
