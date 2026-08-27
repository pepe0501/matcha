const express = require("express");
const crypto = require("crypto");
const OpenAI = require("openai");

const app = express();
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET;
const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

// ตรวจสอบลายเซ็นจาก LINE
function verifySignature(req) {
  const signature = req.headers["x-line-signature"];

  const hash = crypto
    .createHmac("SHA256", CHANNEL_SECRET)
    .update(JSON.stringify(req.body))
    .digest("base64");

  return hash === signature;
}

// รับ Webhook จาก LINE
app.post("/webhook", async (req, res) => {
  try {
    if (!verifySignature(req)) {
      return res.status(401).send("Invalid signature");
    }

    res.status(200).send("OK");

    const events = req.body.events || [];

    for (const event of events) {
      if (event.type !== "message") continue;
      if (event.message.type !== "text") continue;

      const userMessage = event.message.text;

      // ส่งข้อความของลูกค้าไป OpenAI
      const response = await openai.responses.create({
        model: "gpt-5-mini",
        instructions: `
คุณคือแอดมินร้าน Tomodachai Matcha
ตอบลูกค้าเป็นภาษาไทยอย่างสุภาพ เป็นกันเอง และกระชับ

ข้อมูลร้าน:
- เพียวมัทฉะ 70 บาท
- มัทฉะลาเต้ 75 บาท
- เลือกนมโอ๊ตสำหรับมัทฉะลาเต้ เพิ่ม 10 บาท

ถ้าลูกค้าถามเรื่องที่ไม่มีข้อมูล ให้แจ้งว่า
"เดี๋ยวแอดมินขอตรวจสอบข้อมูลให้นะครับ"
        `,
        input: userMessage,
      });

      const replyText = response.output_text;

      // ส่งคำตอบกลับ LINE
      await fetch("https://api.line.me/v2/bot/message/reply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
        },
        body: JSON.stringify({
          replyToken: event.replyToken,
          messages: [
            {
              type: "text",
              text: replyText.substring(0, 5000),
            },
          ],
        }),
      });
    }
  } catch (error) {
    console.error("ERROR:", error);
  }
});

// หน้าเช็กว่า Server ทำงานอยู่
app.get("/", (req, res) => {
  res.send("LINE OA + OpenAI Webhook is running!");
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
