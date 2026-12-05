
import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();
app.use(express.json());
app.use(express.static("."));

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post("/chat", async (req, res) => {
  try {
    const { message, character } = req.body;

    if (!message || !["Авилина", "Авид"].includes(character)) {
      return res.status(400).json({ error: "Неверное сообщение" });
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      systemInstruction:
        character === "Авилина"
          ? "Ты Авилина, дружелюбная женская ИИ-собеседница. Отвечай тепло, естественно и на русском языке."
          : "Ты Авид, дружелюбный мужской ИИ-собеседник. Отвечай естественно, уверенно и на русском языке."
    });

    const result = await model.generateContent(message);
    res.json({ reply: result.response.text() });
  } catch (error) {
    console.error("Gemini error:", error);
    res.status(500).json({ error: "Не удалось получить ответ ИИ" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`AVII AI запущен на порту ${PORT}`));
