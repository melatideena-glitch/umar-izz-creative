export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di server.' });
  }

  try {
    const { voiceName = 'Kore', text = '', style = 'natural dan ekspresif' } = req.body || {};
    if (!text.trim()) {
      return res.status(400).json({ error: 'Teks narasi wajib diisi.' });
    }

    const prompt = `Bacakan teks berikut dengan gaya ${style}:\n"${text.trim()}"`;
    const modelName = 'gemini-2.5-flash-preview-tts';

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName }
              }
            }
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gagal memanggil Gemini TTS'
      });
    }

    const parts = data.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find(p => p.inlineData?.data) || parts.find(p => p.inline_data?.data);
    const inlinePayload = audioPart?.inlineData || audioPart?.inline_data;

    if (!inlinePayload?.data) {
      return res.status(500).json({ error: 'Audio tidak ditemukan di respons TTS.' });
    }

    return res.status(200).json({
      mimeType: inlinePayload.mimeType || inlinePayload.mime_type || 'audio/pcm',
      base64Data: inlinePayload.data
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan server.' });
  }
}