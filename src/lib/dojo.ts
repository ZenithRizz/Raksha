/**
 * Scam Dojo content. Levels 1 and 2 render as a realistic phone screen (an SMS
 * thread or an email in a mail app). After the person answers, every string
 * in `flags` is highlighted on the screen, so they can see exactly where the
 * warning signs were. Level 3 is the Deepfake Lab (see deepfakes.ts).
 *
 * Brands appear only inside these clearly labelled practice screens. Links
 * are never real or clickable.
 */
export type SmsMock = {
  /** What the phone shows as the sender: a +91 number or a business header. */
  sender: string;
  senderKind: "mobile" | "header";
  time: string;
  body: string;
};

export type EmailMock = {
  fromName: string;
  fromAddress: string;
  subject: string;
  time: string;
  body: string;
  /** A call-to-action button inside the email, if it has one. */
  button?: string;
  attachment?: { name: string; size: string };
};

export type DojoQuestion = {
  /** Plain-text version, used for screen readers. */
  content: string;
  scam: boolean;
  lesson: string;
  /** Exact substrings to highlight after answering. */
  flags?: string[];
  sms?: SmsMock;
  email?: EmailMock;
};

export type DojoLevel = {
  title: string;
  kind: string;
  questions: DojoQuestion[];
  /** Levels with their own interactive format instead of scam/safe questions. */
  lab?: "deepfake";
};

const sms = (q: Omit<DojoQuestion, "content"> & { sms: SmsMock }): DojoQuestion => ({
  ...q,
  content: `Text message from ${q.sms.sender}: ${q.sms.body}`,
});

const email = (q: Omit<DojoQuestion, "content"> & { email: EmailMock }): DojoQuestion => ({
  ...q,
  content: `Email from ${q.email.fromName} <${q.email.fromAddress}>. Subject: ${q.email.subject}. ${q.email.body}${
    q.email.attachment ? ` Attachment: ${q.email.attachment.name}.` : ""
  }`,
});

export const DOJO_LEVELS: DojoLevel[] = [
  {
    title: "Spot the scam message",
    kind: "LEVEL 1 · SMS",
    questions: [
      sms({
        scam: true,
        sms: {
          sender: "+91 98123 45678",
          senderKind: "mobile",
          time: "9:12 AM",
          body: "Dear Customer, your SBI YONO account will be BLOCKED today. Update your PAN immediately to continue: sbi-yono-kyc.top",
        },
        flags: ["+91 98123 45678", "BLOCKED today", "immediately", "sbi-yono-kyc.top"],
        lesson:
          "Three warning signs. It comes from an ordinary mobile number: banks send alerts from a business header that ends in a letter like -S or -T. It uses fear ('BLOCKED today') to rush you. And the link isn't the bank's website. Never update KYC or PAN from an SMS link. Open your bank's own app instead.",
      }),
      sms({
        scam: false,
        sms: {
          sender: "VM-SBIUPI-T",
          senderKind: "header",
          time: "1:47 PM",
          body: "Dear UPI user A/C X4521 debited by Rs.250.00 on 26Dec26 trf to SWIGGY Refno 612398745501. If not done by you, report it in the YONO app or call the number on your card.",
        },
        flags: ["VM-SBIUPI-T"],
        lesson:
          "This looks like a genuine alert. It comes from a business header ending in -T (transactional), it only gives information, it has no link, and it tells you to use the official app or the number on your card. A proper header is a good sign but not proof, so still never share an OTP or PIN because of an SMS.",
      }),
      sms({
        scam: true,
        sms: {
          sender: "+91 70123 98765",
          senderKind: "mobile",
          time: "Yesterday",
          body: "IndiaPost: Your package is held at our warehouse due to incomplete address. Update within 12 hours or it will be returned. Pay Rs.25 redelivery fee: bit.ly/ip-redeliver",
        },
        flags: ["+91 70123 98765", "within 12 hours", "Pay Rs.25", "bit.ly/ip-redeliver"],
        lesson:
          "A tiny fee makes it feel harmless, but the payment page steals your card or UPI details. Other signs: a mobile-number sender, a deadline, and a shortened bit.ly link that hides where it really goes. Track parcels only in the courier's official app or website.",
      }),
      sms({
        scam: false,
        sms: {
          sender: "JK-CITYHC-S",
          senderKind: "header",
          time: "6:30 PM",
          body: "Reminder: Your appointment with Dr. Mehta at City Health Clinic is on Tue, 30 Dec at 11:30 AM. Reply C to confirm or call the clinic to reschedule.",
        },
        flags: ["JK-CITYHC-S"],
        lesson:
          "This looks safe. It comes from a business header ending in -S (service), it gives information you'd expect, and it has no link, no pressure and no request for money or codes. If you didn't book anything, call the clinic on a number you already have before replying.",
      }),
      sms({
        scam: true,
        sms: {
          sender: "+91 98321 45670",
          senderKind: "mobile",
          time: "8:05 PM",
          body: "Dear Consumer, your electricity power will be disconnected tonight at 9.30 PM because previous month bill was not updated. Please immediately contact our electricity officer 9832145670. Thank you",
        },
        flags: ["+91 98321 45670", "disconnected tonight", "immediately", "electricity officer 9832145670"],
        lesson:
          "A classic bill-payment scam. Real electricity boards don't send disconnection threats from a personal number or ask you to call an 'officer'. The 'officer' often asks you to install a screen-sharing app and then empties your account. Check your bill only in your electricity board's official app or website.",
      }),
    ],
  },
  {
    title: "Read the phishing email",
    kind: "LEVEL 2 · EMAIL",
    questions: [
      email({
        scam: true,
        email: {
          fromName: "PayPal",
          fromAddress: "accounts@paypaI-security.com",
          subject: "Unusual sign-in activity on your account",
          time: "10:24 AM",
          body: "We noticed a new sign-in to your account from an unrecognised device in Moscow, Russia.\n\nIf this wasn't you, confirm your password within 24 hours or your account will be permanently suspended.",
          button: "Confirm password",
        },
        flags: ["paypaI-security.com", "within 24 hours", "permanently suspended", "Confirm password"],
        lesson:
          "The name says 'PayPal', but tap the sender to see the real address: paypaI-security.com, with a capital I in place of the l. A scary location, a deadline and a 'confirm password' button are the classic pattern. Never type a password after clicking an email link. Open the real app or type the website address yourself.",
      }),
      email({
        scam: false,
        email: {
          fromName: "City Library",
          fromAddress: "newsletter@citylibrary.org",
          subject: "New books this month",
          time: "Mon",
          body: "Hello reader,\n\nOur December collection is here, with new arrivals in fiction, history and children's books. Browse the catalogue at your usual library website or drop in at the front desk.\n\nHappy reading!",
        },
        lesson:
          "This looks safe. The sender's address matches the organisation, it's general news, and it tells you to use the website you already know. There's no password request, payment, OTP or deadline. If an email like this is unexpected, still check the sender address before clicking anything.",
      }),
      email({
        scam: true,
        email: {
          fromName: "HR Team",
          fromAddress: "hr@company-payroll.net",
          subject: "ACTION REQUIRED: Salary record update",
          time: "11:02 AM",
          body: "Hi,\n\nAs part of the annual payroll review, your salary record needs to be verified today. Open the attached file and sign in with your work email to view your revised salary.\n\nRegards,\nHR Team",
          attachment: { name: "Salary_Revision_2027.htm", size: "14 KB" },
        },
        flags: ["company-payroll.net", "verified today", "sign in with your work email", "Salary_Revision_2027.htm"],
        lesson:
          "Your real HR team writes from your company's own domain, not 'company-payroll.net'. The attachment is an .htm file: a web page that opens a fake sign-in screen to steal your work password. Salary news, urgency and an attachment together are a favourite trick. Ask HR directly, using a contact you already have.",
      }),
      email({
        scam: false,
        email: {
          fromName: "Amazon.in",
          fromAddress: "shipment-tracking@amazon.in",
          subject: "Your Amazon.in order has shipped",
          time: "Tue",
          body: "Hello,\n\nYour package with Wireless Earbuds is on its way and will arrive on Thursday.\n\nYou can track it any time in Your Orders on the Amazon app.",
        },
        lesson:
          "This looks safe. The address ends in the company's real domain (amazon.in), it's about something you'd expect, and it doesn't ask for payment, a password or any urgent action. Even so, tracking in the app you already use is always safer than clicking.",
      }),
      email({
        scam: true,
        email: {
          fromName: "Income Tax Department",
          fromAddress: "refunds@incometax-refund.info",
          subject: "Refund of Rs.15,490 approved: verify bank details",
          time: "4:18 PM",
          body: "Dear Taxpayer,\n\nYou are eligible for an income tax refund of Rs.15,490. To receive the amount, verify your bank account and debit card details within 48 hours. Unclaimed refunds will be cancelled.",
          button: "Claim refund",
        },
        flags: ["incometax-refund.info", "debit card details", "within 48 hours", "Claim refund"],
        lesson:
          "The real Income Tax Department website ends in .gov.in, and this address doesn't. Refunds are paid into the pre-validated bank account linked to your tax return, so no one needs your debit card details to pay one. Check refund status only by logging in to the official income tax website yourself.",
      }),
    ],
  },
  {
    // Real, documented deepfakes. Content lives in deepfakes.ts.
    title: "Can you spot AI deception?",
    kind: "LEVEL 3 · DEEPFAKE LAB",
    questions: [],
    lab: "deepfake",
  },
];
