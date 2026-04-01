import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import rateLimit from "express-rate-limit";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST"],
  })
);

app.use(express.json());

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Bạn gửi quá nhiều lần. Vui lòng thử lại sau.",
  },
});

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

function isValidEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str = "") {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Portfolio backend is running",
  });
});

app.post("/api/contact", contactLimiter, async (req, res) => {
  try {
    const {
      name = "",
      email = "",
      message = "",
      company = "",
    } = req.body;

    if (company) {
      return res.status(400).json({
        success: false,
        message: "Spam detected",
      });
    }

    const trimmedName = String(name).trim();
    const trimmedEmail = String(email).trim();
    const trimmedMessage = String(message).trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ thông tin.",
      });
    }

    if (!isValidEmail(trimmedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Email không hợp lệ.",
      });
    }

    const safeName = escapeHtml(trimmedName);
    const safeEmail = escapeHtml(trimmedEmail);
    const safeMessage = escapeHtml(trimmedMessage).replace(/\n/g, "<br>");
    const submittedAt = new Date().toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour12: false,
    });

    await transporter.sendMail({
      from: `"Portfolio Contact" <${process.env.SMTP_USER}>`,
      to: process.env.CONTACT_TO,
      replyTo: trimmedEmail,
      subject: `Portfolio Contact - ${trimmedName}`,
      text: `
NEW CONTACT FROM PORTFOLIO

Tên: ${trimmedName}
Email: ${trimmedEmail}
Thời gian: ${submittedAt}

Nội dung:
${trimmedMessage}
      `,
      html: `
        <div style="margin:0;padding:24px;background:#050b12;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;color:#e7eef7;line-height:1.65;">
          <div style="max-width:700px;margin:0 auto;border:1px solid #163241;border-radius:18px;background:linear-gradient(180deg,#07131d 0%,#040b12 100%);overflow:hidden;box-shadow:0 20px 45px rgba(0,0,0,0.35);">
            <div style="padding:22px 26px;border-bottom:1px solid #133142;background:linear-gradient(120deg,#061726 0%,#04111b 70%);">
              <div style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#20dafd;font-weight:700;">Contact</div>
              <h1 style="margin:10px 0 0;font-size:30px;line-height:1.2;color:#f2f7fc;">New Message From Portfolio</h1>
              <p style="margin:8px 0 0;color:#8ea4b8;font-size:14px;">Someone has submitted your contact form on hoangdev</p>
            </div>

            <div style="padding:26px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-collapse:separate;border-spacing:0 12px;">
                <tr>
                  <td style="width:120px;color:#8ea4b8;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;vertical-align:top;padding-top:10px;">Name</td>
                  <td style="background:#071521;border:1px solid #163648;border-radius:10px;padding:10px 14px;color:#e7eef7;font-size:16px;font-weight:600;">${safeName}</td>
                </tr>
                <tr>
                  <td style="width:120px;color:#8ea4b8;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;vertical-align:top;padding-top:10px;">Email</td>
                  <td style="background:#071521;border:1px solid #163648;border-radius:10px;padding:10px 14px;font-size:16px;font-weight:600;">
                    <a href="mailto:${safeEmail}" style="color:#20dafd;text-decoration:none;">${safeEmail}</a>
                  </td>
                </tr>
                <tr>
                  <td style="width:120px;color:#8ea4b8;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;vertical-align:top;padding-top:10px;">Submitted</td>
                  <td style="background:#071521;border:1px solid #163648;border-radius:10px;padding:10px 14px;color:#b5c7d8;font-size:14px;">${submittedAt}</td>
                </tr>
              </table>

              <div style="margin-top:14px;">
                <div style="color:#8ea4b8;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">Message</div>
                <div style="background:#071521;border:1px solid #163648;border-radius:12px;padding:16px;color:#e7eef7;font-size:15px;word-break:break-word;">
                  ${safeMessage}
                </div>
              </div>
            </div>

            <div style="border-top:1px solid #133142;padding:14px 26px;background:#050f17;color:#6f8599;font-size:12px;">
              Portfolio Contact API • https://hoangdev.online/
            </div>
          </div>
        </div>
      `,
    });

    return res.status(200).json({
      success: true,
      message: "Gửi email thành công.",
    });
  } catch (error) {
    console.error("Send mail error:", error);
    return res.status(500).json({
      success: false,
      message: "Không gửi được email. Vui lòng thử lại sau.",
    });
  }
});

app.listen(PORT, async () => {
  console.log(`Server running at http://localhost:${PORT}`);

  try {
    await transporter.verify();
    console.log("SMTP connected successfully");
  } catch (error) {
    console.error("SMTP connection failed:", error.message);
  }
});