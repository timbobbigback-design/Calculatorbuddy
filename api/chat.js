module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    return res.status(500).json({
      error: "AI key is missing from Vercel."
    });
  }

  try {
    const { message, image } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Please enter a question."
      });
    }

    const parts = [{ text: message.slice(0, 10000) }];

    if (image) {
      const match = image.match(
        /^data:image\/(jpeg|png|webp);base64,(.+)$/
      );

      if (!match || image.length > 5000000) {
        return res.status(400).json({
          error: "Invalid or oversized screenshot."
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
              text: "You are Calculator Buddy, a friendly AI study assistant. Give accurate, direct answers in 1 to 4 sentences. Explain screenshots clearly. Show short steps for math problems. Be helpful and easy to understand."
            }]
          },
          contents: [{
            role: "user",
            parts
          }],
          generationConfig: {
            maxOutputTokens: 250,
            temperature: 0.4,
            thinkingConfig: {
              thinkingLevel: "LOW"
            }
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data);
      return res.status(502).json({
        error: data.error?.message || "AI connection failed."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    return res.status(200).json({
      reply: reply || "I couldn't generate an answer."
    });

  } catch (error) {
    console.error("Server error:", error);

    return res.status(500).json({
      error: "Something went wrong connecting to Calculator Buddy."
    });
  }
};
