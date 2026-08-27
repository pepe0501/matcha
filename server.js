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

// ตรวจสอบว่า LINE ส่งมาจริงหรือไม่
function verifySignature(req) {
  const signature = req.headers["x-line-signature"];

  if (!signature) return false;

  const hash = crypto
    .createHmac("SHA256", CHANNEL_SECRET)
    .update(JSON.stringify(req.body))
    .digest("base64");

  return hash === signature;
}

// LINE Webhook
app.post("/webhook", (req, res) => {
  console.log("LINE Webhook received");

  // ตอบ LINE ทันที
  res.status(200).send("OK");

  // ค่อยประมวลผลทีหลัง
  processEvents(req.body.events || []);
});

// ประมวลผลข้อความ
async function processEvents(events) {
  for (const event of events) {
    try {
      if (event.type !== "message") continue;
      if (event.message.type !== "text") continue;

      const userMessage = event.message.text;

      console.log("ลูกค้าพิมพ์:", userMessage);

      const response = await openai.responses.create({
        model: "gpt-5-mini",
        instructions: `
คุณคือแอดมินร้าน Tomodachai Matcha
ตอบลูกค้าเป็นภาษาไทย สุภาพ เป็นกันเอง และกระชับ

ข้อมูลร้าน:
- เพียวมัทฉะ 70 บาท
- มัทฉะลาเต้ 75 บาท
- เลือกนมโอ๊ตสำหรับมัทฉะลาเต้ เพิ่ม 10 บาท

ถ้าลูกค้าถามเรื่องที่ไม่มีข้อมูล
ให้ตอบว่า "เดี๋ยวแอดมินขอตรวจสอบข้อมูลให้นะครับ"
        `,
        input: userMessage,
      });

      const replyText = response.output_text;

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

      console.log("ส่งคำตอบกลับ LINE แล้ว");

    } catch (error) {
      console.error("เกิดข้อผิดพลาด:", error);
    }
  }
}

// หน้าแรก
app.get("/", (req, res) => {
  res.status(200).send("LINE OA + OpenAI Webhook is running!");
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
