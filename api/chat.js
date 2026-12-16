module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    return res.status(500).json({
      error: "Missing GEMINI_API_KEY in Vercel."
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

    if (image) {
      const match = image.match(
        /^data:image\/(jpeg|png|webp);base64,(.+)$/
      );

      if (!match || image.length > 5000000) {
        return res.status(400).json({
          error: "Invalid screenshot."
        });
      }

      parts.push({
        inlineData: {
          mimeType: "image/" + match[1],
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
          systemInstruction: {
            parts: [{
              text: "You are Calculator Buddy AI. Be friendly and helpful. Explain screenshots clearly."
            }]
          },
          contents: [{
            role: "user",
            parts
          }],
          generationConfig: {
            maxOutputTokens: 800
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data);
      return res.status(502).json({
        error: data.error?.message || "Gemini request failed."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("");

    return res.status(200).json({
      reply: reply || "I couldn't generate an answer."
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Server error: " + error.message
    });
  }
};
