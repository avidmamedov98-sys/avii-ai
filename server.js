
import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static("."));

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.error("Не найден GEMINI_API_KEY");
}

const genAI = new GoogleGenerativeAI(apiKey || "");

app.post("/chat", async (req, res) => {
  try {
    const { message, character, history = [] } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      !["Авилина", "Авид"].includes(character)
    ) {
      return res.status(400).json({
        error: "Неверное сообщение"
      });
    }

    const systemInstruction =
      character === "Авилина"
        ? "Ты Авилина, дружелюбная женская ИИ-собеседница. Отвечай тепло, естественно и на русском языке. Учитывай предыдущие сообщения в истории разговора."
        : "Ты Авид, дружелюбный мужской ИИ-собеседник. Отвечай естественно, уверенно и на русском языке. Учитывай предыдущие сообщения в истории разговора.";

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            item =>
              item &&
              ["user", "model"].includes(item.role) &&
              typeof item.text === "string"
          )
          .slice(-20)
          .map(item => ({
            role: item.role,
            parts: [{ text: item.text }]
          }))
      : [];

    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      systemInstruction
    });

    const chat = model.startChat({
      history: safeHistory
    });

    const result = await chat.sendMessage(message);

    res.json({
      reply: result.response.text()
    });
  } catch (error) {
    console.error("Gemini error:", error);

    res.status(500).json({
      error: "Не удалось получить ответ ИИ"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`AVII AI запущен на порту ${PORT}`);
});
