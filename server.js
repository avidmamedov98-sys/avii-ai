
import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleGenAI } from "@google/genai";

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static("."));

const PORT = process.env.PORT || 3000;
const apiKey = process.env.GEMINI_API_KEY;

const textAI = new GoogleGenerativeAI(apiKey || "");

const liveAI = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" }
    })
  : null;

// Текстовый чат Авида и Авилины
app.post("/chat", async (req, res) => {
  try {
    if (!apiKey) {
      return res.status(503).json({ error: "ИИ недоступен" });
    }

    const { message, character, history = [] } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      !["Авилина", "Авид"].includes(character)
    ) {
      return res.status(400).json({ error: "Неверное сообщение" });
    }

    const systemInstruction = character === "Авилина"
      ? "Ты Авилина, дружелюбная женская ИИ-собеседница. Отвечай тепло и естественно на языке пользователя."
      : "Ты Авид, дружелюбный мужской ИИ-собеседник. Отвечай уверенно и естественно на языке пользователя.";

    const safeHistory = Array.isArray(history)
      ? history
          .filter(item =>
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

    const model = textAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      systemInstruction
    });

    const chat = model.startChat({ history: safeHistory });
    const result = await chat.sendMessage(message);

    res.json({ reply: result.response.text() });

  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({ error: "Ошибка текстового чата" });
  }
});

// Временный токен для настоящего видеозвонка
app.post("/api/live-token", async (req, res) => {
  try {
    if (!liveAI) {
      return res.status(503).json({
        error: "Не настроен GEMINI_API_KEY"
      });
    }

    const now = Date.now();

    const token = await liveAI.authTokens.create({
      config: {
        uses: 1,

        expireTime:
          new Date(now + 30 * 60 * 1000).toISOString(),

        newSessionExpireTime:
          new Date(now + 60 * 1000).toISOString(),

        liveConnectConstraints: {
          model: "gemini-4-live",
          config: {
            responseModalities: ["AUDIO"],
            sessionResumption: {}
          }
        }
      }
    });

    res.set("Cache-Control", "no-store");

    res.json({
      token: token.name
    });

  } catch (error) {
    console.error("Live token error:", error);

    res.status(500).json({
      error: "Не удалось создать токен видеозвонка"
    });
  }
});

app.listen(PORT, () => {
  console.log(`AVII AI запущен на порту ${PORT}`);
});
