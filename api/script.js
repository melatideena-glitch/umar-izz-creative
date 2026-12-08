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
      sceneCount = 6,
      visualStyle = 'auto'
    } = req.body || {};

    if (!idea.trim()) {
      return res.status(400).json({ error: 'Ide cerita wajib diisi.' });
    }

    const safeCount = Math.min(10, Math.max(3, Number(sceneCount) || 6));

    const systemPrompt = `Kamu adalah sutradara animasi cerita bergaya ilustrasi 2D adaptif terhadap tema cerita dan gaya visual yang dipilih pengguna.
PENTING: Jangan memaksakan tema kerajaan jika ide cerita bukan tentang kerajaan. Sesuaikan latar belakang, peran karakter, papan ilustrasi, dan objek visual dengan konteks cerita pengguna.
Gaya visual pilihan pengguna: "${visualStyle}" (jika "auto", pilih gaya visual paling cocok per adegan).

Buat ${safeCount} adegan berurutan berdasarkan ide cerita pengguna.
Rasio layar: ${ratio}

Balas HANYA dengan JSON valid (tanpa markdown \`\`\`, tanpa teks pembuka/penutup) dengan struktur persis:
{
  "title": "Judul Singkat",
  "fullNarration": "Gabungan narasi utuh yang mengalir dari adegan 1 sampai akhir untuk dibacakan satu suara narator",
  "scenes": [
    {
      "narration": "Kalimat narasi singkat adegan ini",
      "visualStyle": "cartoon_bold",
      "setting": "city_modern",
      "characterRole": "explorer",
      "characterOutfit": "#2563eb",
      "showBoard": true,
      "boardTheme": "chart",
      "mood": "surprised",
      "visualItems": ["rocket", "star", "globe"]
    }
  ]
}

Pilihan "visualStyle": "cartoon_bold", "sketch_paper", "whiteboard_pen", "clay_3d", "map_data", "crt_terminal".
Pilihan "setting": "city_modern", "space_cosmos", "nature_wild", "ocean_sea", "lab_tech", "palace_hall" (palace_hall HANYA jika cerita memang bertema kerajaan).
Pilihan "characterRole": "explorer", "scientist", "citizen", "royal" (royal HANYA jika cerita memang bertema kerajaan).
Pilihan "boardTheme": "chart", "map", "none".
Pilihan "mood": "surprised", "happy", "thinking".
Pilihan "visualItems" (1 sampai 3 item): "coin", "horse", "crown", "palace", "ship", "sword", "island", "rocket", "ufo", "star", "plant", "gear", "globe".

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
