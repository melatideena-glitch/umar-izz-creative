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

    const systemPrompt = `Kamu adalah sutradara animasi cerita bergaya ilustrasi 2D bergaris hitam tebal yang ekspresif dan adaptif terhadap tema cerita.
PENTING: Jangan memaksakan tema kerajaan jika ide cerita bukan tentang kerajaan. Sesuaikan latar belakang, pakaian/peran karakter, papan ilustrasi, dan objek visual dengan konteks cerita pengguna.

Buat ${safeCount} adegan berurutan berdasarkan ide cerita pengguna.
Rasio layar: ${ratio}

Balas HANYA dengan JSON valid (tanpa markdown \`\`\`, tanpa teks pembuka/penutup) dengan struktur persis:
{
  "title": "Judul Singkat",
  "fullNarration": "Gabungan narasi utuh yang mengalir dari adegan 1 sampai akhir untuk dibacakan satu suara narator",
  "scenes": [
    {
      "narration": "Kalimat narasi singkat adegan ini",
      "setting": "city_modern",
      "characterRole": "explorer",
      "characterOutfit": "#2563eb",
      "showBoard": true,
      "boardTheme": "chart",
      "mood": "surprised",
      "visualItems": ["rocket", "star", "coin"]
    }
  ]
}

Pilihan "setting" (pilih yang benar-benar sesuai cerita):
- "city_modern": kota modern, gedung, jalanan, dan langit cerah/senja
- "space_cosmos": luar angkasa, bintang, planet, dan orbit gelap
- "nature_wild": gunung, pepohonan, padang rumput, dan langit alam
- "ocean_sea": lautan, ombak, pulau, dan cakrawala
- "lab_tech": ruang riset/eksperimen/teknologi modern
- "palace_hall": KHUSUS jika cerita memang bertema kerajaan/istana/sejarah kerajaan

Pilihan "characterRole" (sesuaikan dengan cerita, jangan pakai "royal" kalau bukan kerajaan):
- "explorer": penjelajah / petualang modern
- "scientist": peneliti / kreator / pakar
- "citizen": warga / tokoh cerita sehari-hari
- "royal": KHUSUS jika cerita memang bertema kerajaan/kaisar/raja

Pilihan "boardTheme":
- "chart": papan diagram/grafik/ilustrasi konsep
- "map": papan rute/peta perjalanan
- "none": tanpa papan, fokus latar, karakter, dan objek

Pilihan "mood": "surprised", "happy", atau "thinking".
Pilihan "visualItems" (1 sampai 3 item yang nyambung narasi):
"coin", "horse", "crown", "palace", "ship", "sword", "island", "rocket", "ufo", "star", "plant", "gear", "globe".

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
