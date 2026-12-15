module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    return res.status(500).json({
      error: "AI key is not configured on Vercel."
    });
  }

  try {
    const { message, image } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Please enter a question."
      });
    }

    const parts = [{ text: message }];

    if (image && typeof image === "string") {
      const match = image.match(
        /^data:image\/(jpeg|png|webp);base64,(.+)$/
      );

      if (!match || image.length > 5_000_000) {
        return res.status(400).json({
          error: "Invalid or oversized screenshot."
        });
      }

      parts.push({
        inline_data: {
          mime_type: "image/" + match[1],
          data: match[2]
        }
      });
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify({
          contents: [{ parts }],
          system_instruction: {
            parts: [{
              text: "You are Calculator Buddy AI. Be friendly, helpful, and explain what you see in screenshots. Help users understand their work."
            }]
          },
          generationConfig: {
            maxOutputTokens: 800
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "AI request failed."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("") || "I couldn't generate an answer.";

    return res.status(200).json({ reply });

  } catch (error) {
    return res.status(500).json({
      error: "Something went wrong connecting to AI."
    });
  }
};
