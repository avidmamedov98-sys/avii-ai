
import express from "express";
import { GoogleGenAI } from "@google/genai";

const app = express();

app.use(express.json({ limit: "15mb" }));
app.use(express.static("."));

const PORT = process.env.PORT || 3000;
const apiKey = process.env.GEMINI_API_KEY;

const textAI = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" }
    })
  : null;

const liveAI = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" }
    })
  : null;

// Текстовый чат Авида и Авилины
app.post("/chat", async (req, res) => {
  try {
    if (!textAI) {
      return res.status(503).json({
        error: "Не настроен GEMINI_API_KEY"
      });
    }

    const {
      message,
      character,
      history = []
    } = req.body;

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

    const result = await textAI.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        ...safeHistory,
        {
          role: "user",
          parts: [{ text: message.trim() }]
        }
      ],
      config: {
        systemInstruction
      }
    });

    res.json({
      reply: result.text || "Не удалось получить ответ."
    });

  } catch (error) {
    console.error("Chat error:", error);

    res.status(500).json({
      error: "Ошибка текстового чата"
    });
  }
});

// Создание временного токена Gemini Live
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
          model: "gemini-3.8-live",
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


// ИИ-редактирование фотографий для Авилины и Авида
app.post("/api/edit-image", async (req, res) => {
  try {
    if (!textAI) {
      return res.status(503).json({
        error: "На сервере не настроен GEMINI_API_KEY. Добавь существующий ключ Gemini в настройки Render."
      });
    }

    const { imageBase64, mimeType, prompt, character } = req.body || {};
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (
      typeof imageBase64 !== "string" ||
      !imageBase64 ||
      imageBase64.length > 14 * 1024 * 1024 ||
      !allowedTypes.includes(mimeType) ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 2000 ||
      !["Авилина", "Авид"].includes(character)
    ) {
      return res.status(400).json({
        error: "Проверь фотографию и описание. Поддерживаются JPG, PNG и WebP до 10 МБ."
      });
    }

    const result = await textAI.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: [{
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64
            }
          },
          {
            text:
              (character === "Авилина"
                ? "Ты Авилина, ИИ-фотохудожница."
                : "Ты Авид, ИИ-фотохудожник.") +
              " Отредактируй приложенную фотографию по инструкции пользователя. " +
              "Сохраняй личность, узнаваемость и естественные черты людей, если пользователь явно не просит обратного. " +
              "Верни готовое изображение. Инструкция: " + prompt.trim()
          }
        ]
      }],
      config: {
        responseModalities: ["TEXT", "IMAGE"]
      }
    });

    const parts = result.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(part => part.inlineData?.data);
    const textPart = parts.find(part => part.text);

    if (!imagePart) {
      return res.status(502).json({
        error: textPart?.text || "Модель не вернула изображение. Попробуй другую инструкцию."
      });
    }

    res.json({
      imageBase64: imagePart.inlineData.data,
      mimeType: imagePart.inlineData.mimeType || "image/png",
      reply: textPart?.text || character + " обработал(а) фотографию!"
    });
  } catch (error) {
    console.error("Image editing error:", error);
    res.status(500).json({
      error: "Ошибка обработки изображения. Проверь доступность модели Gemini для текущего ключа и попробуй позже."
    });
  }
});

app.listen(PORT, () => {
  console.log(`AVII AI запущен на порту ${PORT}`);
});
