export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      provider = 'gemini',
      model = '',
      idea = '',
      ratio = '9:16',
      sceneCount = 6
    } = req.body || {};

    if (!idea.trim()) {
      return res.status(400).json({ error: 'Ide cerita wajib diisi.' });
    }

    const safeCount = Math.min(10, Math.max(3, Number(sceneCount) || 6));

    const systemPrompt = `Kamu adalah perancang storyboard animasi visual bergaya ilustrasi kartun bergaris hitam tebal yang dinamis dan bergerak.
Tugasmu: membuat ${safeCount} adegan berurutan berdasarkan ide cerita pengguna, lengkap dengan objek visual yang sesuai dengan narasi adegan tersebut.
Rasio layar: ${ratio}

Balas HANYA dengan JSON valid (tanpa markdown \`\`\`, tanpa teks pembuka/penutup) dengan struktur persis:
{
  "title": "Judul Singkat",
  "fullNarration": "Gabungan narasi utuh yang mengalir dari adegan 1 sampai akhir untuk dibacakan satu suara narator",
  "scenes": [
    {
      "narration": "Kalimat narasi singkat adegan ini",
      "bgTop": "#1e293b",
      "bgBottom": "#0f172a",
      "groundColor": "#334155",
      "accentColor": "#fbbf24",
      "visualItems": ["coin", "crown", "horse"],
      "motionStyle": "bounce"
    }
  ]
}

Daftar "visualItems" yang didukung (pilih 1 sampai 4 item yang paling sesuai dengan narasi adegan):
- "coin": koin emas berkilau
- "horse": kuda berlari
- "crown": mahkota kerajaan emas
- "palace": bangunan istana/gapura bertingkat
- "sword": pedang/keris
- "island": pulau & laut nusantara
- "rocket": roket meluncur
- "ufo": piring terbang ufo
- "star": bintang/cahaya
- "plant": tanaman/pohon
- "character": karakter kartun berekspresi

Daftar "motionStyle" (pilih salah satu):
- "bounce": memantul dan bergerak aktif
- "march": berderap/berjalan maju
- "float": melayang halus
- "burst": menyebar/berjatuhan meriah

Gunakan bahasa Indonesia yang natural dan hidup.`;

    const userPrompt = `Ide cerita: "${idea.trim()}"`;
    let rawText = '';

    if (provider === 'claude') {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: 'ANTHROPIC_API_KEY belum diatur di Vercel.' });
      }
      const selectedModel = model || 'claude-sonnet-4-5';
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: selectedModel,
          max_tokens: 3000,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }]
        })
      });
      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error?.message || 'Gagal memanggil Claude API' });
      }
      rawText = data.content?.map(b => b.text).filter(Boolean).join('\n') || '';
    } else if (provider === 'gpt') {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: 'OPENAI_API_KEY belum diatur di Vercel.' });
      }
      const selectedModel = model || 'gpt-4o-mini';
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: selectedModel,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error?.message || 'Gagal memanggil OpenAI API' });
      }
      rawText = data.choices?.[0]?.message?.content || '';
    } else if (provider === 'deepseek') {
      const apiKey = process.env.DEEPSEEK_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: 'DEEPSEEK_API_KEY belum diatur di Vercel.' });
      }
      const selectedModel = model || 'deepseek-chat';
      const response = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: selectedModel,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error?.message || 'Gagal memanggil DeepSeek API' });
      }
      rawText = data.choices?.[0]?.message?.content || '';
    } else {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel.' });
      }
      const selectedModel = model || 'gemini-3.8-flash';
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        }
      );
      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error?.message || 'Gagal memanggil Gemini API' });
      }
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
      return res.status(500).json({ error: 'Struktur adegan tidak valid.' });
    }

    if (!parsed.fullNarration) {
      parsed.fullNarration = parsed.scenes.map(s => s.narration).filter(Boolean).join(' ');
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan server.' });
  }
}
